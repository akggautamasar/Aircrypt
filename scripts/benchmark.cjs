'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {createVault,openVault,exportFile,resizeVault,CHUNK}=require('../native/aircrypt.cjs');
const size=Number(process.argv[2]||8),kdf=process.argv[3]||'pbkdf2';
if(!Number.isInteger(size)||size<1||size>1024||!['pbkdf2','argon2id'].includes(kdf))throw Error('Expected 1–1024 MiB and pbkdf2 or argon2id');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ac-bench-')),src=path.join(dir,'src'),file=path.join(dir,'test'),pass=crypto.randomBytes(24).toString('hex');
const report={cpu:os.cpus()[0].model,os:os.type(),release:os.release(),arch:os.arch(),node:process.version,fsType:fs.statfsSync(dir).type.toString(16),sizeMiB:size,kdf};
function time(label,fn){const start=performance.now();const result=fn();report[label+'Ms']=Math.round(performance.now()-start);return result}
try{
 fs.mkdirSync(src);
 for(let i=0;i<size;i++)fs.appendFileSync(path.join(src,'sample'),crypto.randomBytes(CHUNK));
 time('createAndVerify',()=>createVault(src,file,pass,null,0,kdf));
 report.archiveBytes=fs.statSync(file).size;
 const v=time('open',()=>openVault(file,pass));
 try{
  if(time('verify',()=>v.verify())!==size*CHUNK)throw Error('size mismatch');
  time('export',()=>exportFile(v,'sample',path.join(dir,'export')));
 }finally{v.close()}
 time('resizeAndVerify',()=>resizeVault(file,path.join(dir,'larger'),pass,null,(size+1)*CHUNK));
 report.peakRSSKiB=process.resourceUsage().maxRSS;
 console.log(JSON.stringify(report));
}finally{fs.rmSync(dir,{recursive:true,force:true})}
