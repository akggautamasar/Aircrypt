'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {openVault,createVault,exportFile,resizeVault,CHUNK}=require('../native/aircrypt.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aircrypt-'));const p='test passphrase 12345',kf=path.join(dir,'key');fs.writeFileSync(kf,'test key');
const source=path.join(dir,'source');fs.mkdirSync(source);fs.mkdirSync(path.join(source,'empty'));const data=Buffer.alloc(CHUNK+123,42);fs.writeFileSync(path.join(source,'é.txt'),data);fs.writeFileSync(path.join(source,'zero'),Buffer.alloc(0));
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),core=html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const ctx=vm.createContext({crypto:webcrypto,TextEncoder,TextDecoder,Blob,Uint8Array,DataView,BigInt,console});vm.runInContext(core,ctx);
(async()=>{try{
 const native=path.join(dir,'native.aircrypt');createVault(source,native,p,kf,3*CHUNK);assert.equal(fs.statSync(native).size,3*CHUNK);
 assert.throws(()=>createVault(source,native,p,kf));assert.throws(()=>createVault(source,path.join(source,'recursive.aircrypt'),p,kf));assert.throws(()=>openVault(native,'incorrect',kf));assert.throws(()=>openVault(native,p));
 let v=openVault(native,p,kf);try{assert.equal(v.verify(),data.length);assert.deepEqual(v.range('é.txt',CHUNK-2,8),data.subarray(CHUNK-2,CHUNK+6));const dest=path.join(dir,'export');exportFile(v,'é.txt',dest);assert.deepEqual(fs.readFileSync(dest),data);assert.throws(()=>exportFile(v,'é.txt',dest))}finally{v.close()}
 ctx.nativeBlob=new Blob([fs.readFileSync(native)]);ctx.keyBlob=new Blob(['test key']);ctx.password=p;
 await vm.runInContext("(async()=>{const k=await credential(password,keyBlob),v=await readVault(nativeBlob,k);check(v.capacity===3*CHUNK);await verifyStored(v);check(v.meta.some(e=>e.path==='empty'&&e.dir));let total=0;for await(const b of chunks(v.meta.find(e=>e.path==='é.txt'),v)){check(b.every(x=>x===42));total+=b.length}check(total===CHUNK+123)})()",ctx);
 const browser=await vm.runInContext("(async()=>{const k=await credential(password,keyBlob),out=[];await writeVault([{path:'browser.txt',dir:false,size:3,blob:new Blob(['abc'])},{path:'big',dir:false,size:CHUNK+9,blob:new Blob([new Uint8Array(CHUNK+9).fill(7)])}],k,null,async b=>out.push(b),undefined,3*CHUNK);return new Blob(out)})()",ctx);
 const browserPath=path.join(dir,'browser.aircrypt');fs.writeFileSync(browserPath,Buffer.from(await browser.arrayBuffer()));
 v=openVault(browserPath,p,kf);try{assert.equal(v.capacity,3*CHUNK);assert.equal(v.range('browser.txt',0,3).toString(),'abc');assert.equal(v.verify(),CHUNK+12)}finally{v.close()}
 const resized=path.join(dir,'resized.aircrypt'),dynamic=path.join(dir,'dynamic.aircrypt');
 const original=fs.readFileSync(browserPath);
 resizeVault(browserPath,resized,p,kf,2*CHUNK);assert.equal(fs.statSync(resized).size,2*CHUNK);
 resizeVault(resized,dynamic,p,kf,0);assert.ok(fs.statSync(dynamic).size<2*CHUNK);
 v=openVault(dynamic,p,kf);try{assert.equal(v.capacity,0);assert.equal(v.verify(),CHUNK+12);assert.equal(v.range('browser.txt',0,3).toString(),'abc')}finally{v.close()}
 assert.deepEqual(fs.readFileSync(browserPath),original);
 assert.throws(()=>resizeVault(browserPath,browserPath,p,kf,0));assert.deepEqual(fs.readFileSync(browserPath),original);
 assert.throws(()=>resizeVault(browserPath,path.join(dir,'too-small.aircrypt'),p,kf,CHUNK));assert.ok(!fs.existsSync(path.join(dir,'too-small.aircrypt')));
 const corrupt=fs.readFileSync(browserPath);corrupt[corrupt.length-1]^=1;fs.writeFileSync(browserPath,corrupt);
 v=openVault(browserPath,p,kf);try{assert.throws(()=>v.verify());assert.throws(()=>v.range('browser.txt',0,3),/Vault locked/);}finally{v.close()}
 assert.throws(()=>resizeVault(browserPath,path.join(dir,'corrupt-output.aircrypt'),p,kf,0));assert.ok(!fs.existsSync(path.join(dir,'corrupt-output.aircrypt')));
 assert.throws(()=>createVault(source,path.join(dir,'small.aircrypt'),p,kf,CHUNK));
 // Simulate a changed removable vault without relying on actual USB hardware.
 const changed=path.join(dir,'changed.aircrypt');fs.copyFileSync(native,changed);
 v=openVault(changed,p,kf);try{
   fs.utimesSync(changed,new Date(),new Date(Date.now()-86400000));
   assert.throws(()=>v.assertAvailable(),/source unavailable or changed/);
   assert.throws(()=>v.range('é.txt',0,3),/Vault locked/);
 }finally{v.close()}
 // POSIX retains open descriptors after unlink: the original pathname must also be checked.
 if(process.platform!=='win32'){
   const removed=path.join(dir,'removed.aircrypt');fs.copyFileSync(native,removed);
   v=openVault(removed,p,kf);try{fs.unlinkSync(removed);assert.throws(()=>v.assertAvailable(),/source unavailable or changed/)}finally{v.close()}
 }
 console.log('PASS: fixed-size browser/native bidirectional interoperability, range reads, resize, source-change locking, tampering, overwrite protection, failed-export cleanup and keyfile authentication');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
