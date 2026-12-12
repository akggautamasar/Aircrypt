'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),http=require('node:http');
const {createVault,openVault,CHUNK}=require('../native/aircrypt.cjs'),{startDav,requestPath,byteRange}=require('../native/dav.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aircrypt-dav-'));let session,v;
 try{
  const source=path.join(dir,'source');fs.mkdirSync(source);fs.mkdirSync(path.join(source,'folder'));fs.mkdirSync(path.join(source,'empty'));
  const data=Buffer.alloc(CHUNK+23,42);data[CHUNK]=7;
  fs.writeFileSync(path.join(source,'folder','a & b.txt'),data);fs.writeFileSync(path.join(source,'zero'),Buffer.alloc(0));
  const file=path.join(dir,'vault.aircrypt'),password='long test passphrase';createVault(source,file,password);
  const before=fs.readFileSync(file);v=openVault(file,password);session=await startDav(v);
  const auth='Basic '+Buffer.from(session.username+':'+session.password).toString('base64');
  const get=(method,p,headers={},authenticated=true)=>new Promise((resolve,reject)=>{
    const req=http.request(session.url,{method,path:p,headers:{...(authenticated?{Authorization:auth}:{}),...headers}},res=>{
      const parts=[];res.on('data',b=>parts.push(b));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(parts)}));res.on('error',reject)
    });req.on('error',reject);req.end();
  });
  assert.equal((await get('GET','/zero',{},false)).status,401);
  assert.equal((await get('GET','/zero',{Authorization:'Basic invalid'})).status,401);
  assert.equal((await get('GET','/zero',{Host:'example.com'})).status,403);
  assert.equal((await get('GET','/zero',{Origin:'https://example.com'})).status,403);
  assert.equal((await get('PUT','/zero')).status,405);
  assert.equal((await get('OPTIONS','/')).headers.dav,'1');
  const root=await get('PROPFIND','/',{Depth:'1'});assert.equal(root.status,207);assert.match(root.body.toString(),/\/empty\//);
  const folder=await get('PROPFIND','/folder/',{Depth:'1'});assert.match(folder.body.toString(),/a &amp; b.txt/);assert.match(folder.body.toString(),/a%20%26%20b.txt/);
  assert.equal((await get('PROPFIND','/',{Depth:'infinity'})).status,403);
  const p='/folder/a%20%26%20b.txt';
  const head=await get('HEAD',p);assert.equal(head.headers['content-length'],String(data.length));assert.equal(head.body.length,0);
  const full=await get('GET',p);assert.equal(full.status,200);assert.deepEqual(full.body,data);assert.equal(full.headers['cache-control'],'no-store');
  const partial=await get('GET',p,{Range:'bytes='+(CHUNK-2)+'-'+(CHUNK+2)});assert.equal(partial.status,206);assert.deepEqual(partial.body,data.subarray(CHUNK-2,CHUNK+3));
  assert.deepEqual((await get('GET',p,{Range:'bytes=-3'})).body,data.subarray(-3));
  assert.equal((await get('GET',p,{Range:'bytes=999999999-'})).status,416);
  assert.equal((await get('GET','/zero')).body.length,0);
  assert.equal((await get('GET','/folder/%2e%2e/zero')).status,404);
  assert.equal(requestPath('/folder%2fzero'),null);assert.equal(byteRange('bytes=0-1,2-3',3),null);
  assert.deepEqual(fs.readFileSync(file),before);
  session.stop();await session.closed;assert.throws(()=>v.range('zero',0,1));session=null;v=null;
  v=openVault(file,password);session=await startDav(v,{idleMs:100});await session.closed;assert.throws(()=>v.range('zero',0,1));
  session=null;v=null;
  const changed=path.join(dir,'changed.aircrypt');fs.copyFileSync(file,changed);
  v=openVault(changed,password);session=await startDav(v,{idleMs:10000});
  fs.utimesSync(changed,new Date(),new Date(Date.now()-86400000));
  let timer;try{await Promise.race([session.closed,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Source monitor did not close session')),4000)})])}finally{clearTimeout(timer)}
  assert.throws(()=>v.range('zero',0,1),/Vault locked/);
  console.log('PASS: local WebDAV authentication, read-only access, path handling, range reads, original preservation, source-change and inactivity lock');
 }finally{if(session)session.stop();if(v)v.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
