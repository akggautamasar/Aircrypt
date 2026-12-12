'use strict';
// Experimental read-only local WebDAV adapter; no remote binding or plaintext staging.
const http=require('node:http'),crypto=require('node:crypto'),{once}=require('node:events');
const {CHUNK}=require('./aircrypt.cjs');
const METHODS='OPTIONS, PROPFIND, GET, HEAD';
const xml=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function tree(entries){
  const nodes=new Map([['',{path:'',dir:true,size:0,children:[]}]]);
  let pathBytes=0;
  function add(path,dir,size){
    if(nodes.has(path))return;
    pathBytes+=Buffer.byteLength(path);
    if(nodes.size>=100001||pathBytes>32*1024*1024)throw Error('Vault directory index exceeds adapter limits');
    // XML 1.0 and URI encoding cannot represent these names losslessly.
    if(/[\uFFFE\uFFFF]/u.test(path)||!path.isWellFormed())throw Error('Unsupported WebDAV filename');
    const i=path.lastIndexOf('/'),parent=path.slice(0,Math.max(0,i));
    if(parent&&!nodes.has(parent))add(parent,true,0);
    const node={path,dir,size,children:[]};nodes.set(path,node);nodes.get(parent).children.push(node);
  }
  for(const e of entries)add(e.path,e.dir,e.size);
  return nodes;
}
function requestPath(raw){
  if(typeof raw!=='string'||!raw.startsWith('/')||raw.includes('?')||raw.includes('#'))return null;
  if(raw==='/')return '';
  const segments=raw.slice(1).replace(/\/$/,'').split('/');
  try{
    const decoded=segments.map(decodeURIComponent);
    if(decoded.some(s=>!s||s==='.'||s==='..'||/[/\\\x00-\x1f\x7f]/.test(s)))return null;
    return decoded.join('/');
  }catch{return null}
}
function href(n){return '/'+n.path.split('/').map(encodeURIComponent).join('/')+(n.dir&&n.path?'/':'')}
function property(n){
  return '<D:response><D:href>'+xml(href(n))+'</D:href><D:propstat><D:prop><D:displayname>'+xml(n.path.split('/').pop()||'AirCrypt')+'</D:displayname><D:resourcetype>'+(n.dir?'<D:collection/>':'')+'</D:resourcetype>'+(n.dir?'':'<D:getcontentlength>'+n.size+'</D:getcontentlength><D:getcontenttype>application/octet-stream</D:getcontenttype>')+'</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>';
}
function byteRange(value,size){
  if(value===undefined)return {start:0,end:size,partial:false};
  const m=/^bytes=(\d*)-(\d*)$/.exec(value);
  if(!m||(!m[1]&&!m[2])||size===0)return null;
  let start,end;
  if(!m[1]){const suffix=Number(m[2]);if(!Number.isSafeInteger(suffix)||suffix<=0)return null;start=Math.max(0,size-suffix);end=size}
  else{start=Number(m[1]);const last=m[2]?Number(m[2]):size-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(last)||start>=size||last<start)return null;end=Math.min(size-1,last)+1}
  return {start,end,partial:true};
}
async function startDav(vault,{idleMs=5*60*1000}={}){
  const nodes=tree(vault.entries),password=crypto.randomBytes(32).toString('hex');
  const auth=Buffer.from('Basic '+Buffer.from('aircrypt:'+password).toString('base64'));
  let last=Date.now(),stopped=false,timer,expectedHost;
  const sockets=new Set();
  const server=http.createServer({maxHeaderSize:16384,requestTimeout:15000,headersTimeout:10000},(req,res)=>{
    serve(req,res).catch(()=>{
      if(!res.headersSent){res.writeHead(500);res.end()}else res.destroy();
      // Fail closed if authenticated reads or streaming fail unexpectedly.
      stop();
    });
  });
  server.on('connection',s=>{sockets.add(s);s.on('close',()=>sockets.delete(s))});
  function stop(){
    if(stopped)return;stopped=true;clearInterval(timer);auth.fill(0);
    for(const s of sockets)s.destroy();
    server.close();vault.close();nodes.clear();
  }
  async function serve(req,res){
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
    const fail=(code,headers={})=>{res.writeHead(code,headers);res.end()};
    if(stopped||req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!==expectedHost||req.headers.origin||req.headers['sec-fetch-site']==='cross-site')return fail(403);
    const provided=Buffer.from(req.headers.authorization||'');
    const authorized=provided.length===auth.length&&crypto.timingSafeEqual(provided,auth);provided.fill(0);
    if(!authorized)return fail(401,{'WWW-Authenticate':'Basic realm="AirCrypt local session", charset="UTF-8"'});
    vault.assertAvailable();last=Date.now();
    const p=requestPath(req.url),n=p===null?null:nodes.get(p);
    if(!n)return fail(404);
    if(!METHODS.split(', ').includes(req.method))return fail(405,{Allow:METHODS});
    if(req.method==='OPTIONS')return fail(200,{Allow:METHODS,DAV:'1','Content-Length':'0'});
    if(req.method==='PROPFIND'){
      const depth=req.headers.depth;
      if(depth!=='0'&&depth!=='1')return fail(403);
      // Only allprop-style discovery is supported; do not parse untrusted XML.
      req.resume();
      const members=depth==='1'&&n.dir?[n,...n.children]:[n];
      res.writeHead(207,{'Content-Type':'application/xml; charset=utf-8',DAV:'1'});
      const parts=['<?xml version="1.0" encoding="utf-8"?><D:multistatus xmlns:D="DAV:">'];
      for(const m of members)parts.push(property(m));
      parts.push('</D:multistatus>');res.end(parts.join(''));return;
    }
    if(n.dir)return fail(405,{Allow:'OPTIONS, PROPFIND'});
    const range=byteRange(req.headers.range,n.size);
    if(!range)return fail(416,{'Content-Range':'bytes */'+n.size});
    const {start,end,partial}=range,headers={'Content-Type':'application/octet-stream','Content-Disposition':'attachment','Accept-Ranges':'bytes','Content-Length':String(end-start)};
    if(partial)headers['Content-Range']='bytes '+start+'-'+(end-1)+'/'+n.size;
    res.writeHead(partial?206:200,headers);
    if(req.method==='HEAD'){res.end();return}
    for(let pos=start;pos<end&&!res.destroyed&&!stopped;){
      const b=vault.range(n.path,pos,Math.min(CHUNK,end-pos));pos+=b.length;
      // Await write completion before wiping the buffer.
      try{await new Promise((resolve,reject)=>{
        const onClose=()=>{cleanup();resolve()};
        const cleanup=()=>res.off('close',onClose);
        res.once('close',onClose);
        res.write(b,e=>{cleanup();e&&!res.destroyed?reject(e):resolve()});
      })}finally{b.fill(0)}
      last=Date.now();
    }
    if(!res.destroyed)res.end();
  }
  server.listen(0,'127.0.0.1');
  try{await once(server,'listening')}catch(e){stop();throw e}
  expectedHost='127.0.0.1:'+server.address().port;
  timer=setInterval(()=>{try{vault.assertAvailable();if(Date.now()-last>=idleMs)stop()}catch{stop()}},Math.min(idleMs,1000));
  server.on('error',stop);
  return {url:'http://'+expectedHost+'/',username:'aircrypt',password,stop,closed:once(server,'close')};
}
module.exports={startDav,byteRange,requestPath};
