'use strict';
// Build a single executable with Node's built-in SEA generator (Node 26+).
// The fixed module list is bundled at build time; no runtime eval or external dependencies.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist-native'),work=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'aircrypt-sea-'));
const name=process.platform==='win32'?'aircrypt.exe':'aircrypt';
const modules=['aircrypt.cjs','dav.cjs','selftest.cjs','cli.cjs'];
const run=(bin,args,opts={})=>execFileSync(bin,args,{stdio:'inherit',...opts});
try{
  if(Number(process.versions.node.split('.')[0])<26)throw Error('Build requires Node.js 26 or later');
  fs.mkdirSync(out,{recursive:true});
  let source="'use strict';\nconst embedded=Object.create(null),cache=Object.create(null);\n";
  for(const file of modules){
    const body=fs.readFileSync(path.join(root,'native',file),'utf8').replace(/^#![^\n]*\n/,'');
    source+="embedded["+JSON.stringify('./'+file)+"]=function(module,exports,require){\n"+body+"\n};\n";
  }
  source+="function load(id){if(id.startsWith('node:'))return require(id);if(!Object.hasOwn(embedded,id))throw Error('Unknown embedded module: '+id);if(!Object.hasOwn(cache,id)){const m={exports:{}};cache[id]=m;embedded[id](m,m.exports,load)}return cache[id].exports;}\nload('./cli.cjs');\n";
  const main=path.join(work,'main.cjs'),config=path.join(work,'sea.json'),binary=path.join(out,name);
  fs.writeFileSync(main,source);
  fs.writeFileSync(config,JSON.stringify({main,output:binary,mainFormat:'commonjs',disableExperimentalSEAWarning:true,useCodeCache:false,useSnapshot:false,execArgvExtension:'none'}));
  run(process.execPath,['--build-sea',config]);
  if(process.platform!=='win32')fs.chmodSync(binary,0o755);
  if(process.platform==='darwin')run('codesign',['--force','--sign','-',binary]);
  // Run without the source checkout as working directory and without inherited NODE_OPTIONS.
  const env={...process.env};delete env.NODE_OPTIONS;delete env.NODE_PATH;
  run(binary,['--help'],{cwd:work,env});
  run(binary,['self-test'],{cwd:work,env});
  const license=[path.join(path.dirname(process.execPath),'LICENSE'),path.join(path.dirname(process.execPath),'..','LICENSE'),path.join(path.dirname(process.execPath),'..','share','doc','node','LICENSE')].find(p=>fs.existsSync(p));
  if(!license)throw Error('Node runtime license not found; use an official Node distribution');
  fs.copyFileSync(license,path.join(out,'NODE-LICENSE.txt'));
  for(const file of ['README.md','SECURITY.md','LICENSE','docs/RECOVERY.md'])fs.copyFileSync(path.join(root,file),path.join(out,path.basename(file)));
  fs.writeFileSync(path.join(out,'BUILD.txt'),['AirCrypt 0.7 experimental preview',process.env.GITHUB_SHA||'local build',process.platform,process.arch,process.version].join('\n'));
  const files=[name,'BUILD.txt','LICENSE','RECOVERY.md','NODE-LICENSE.txt','README.md','SECURITY.md'];
  fs.writeFileSync(path.join(out,'SHA256SUMS.txt'),files.map(f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(out,f))).digest('hex')+'  '+f).join('\n')+'\n');
  console.log('Standalone package ready: '+out+' ('+process.platform+' '+process.arch+', Node '+process.version+')');
}finally{fs.rmSync(work,{recursive:true,force:true})}
