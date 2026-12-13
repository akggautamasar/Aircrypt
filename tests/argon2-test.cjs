'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {createVault,openVault,resizeVault,CHUNK}=require('../native/aircrypt.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'aircrypt-argon2-'));
try{
 const password='AirCrypt vector password',salt=Buffer.from(Array.from({length:16},(_,i)=>i));
 // Independent Argon2id v1.3 reference vector (argon2-cffi, 64 MiB, t=3, p=4).
 const expected=Buffer.from('758f5d4bfba2b06af8bb704a66044cdbfc6de40b6c2e20b09602b789511f057e','hex');
 const raw=Buffer.from('[]'),m=Buffer.alloc(4);m.writeUInt32BE(raw.length+16);
 const h=Buffer.concat([Buffer.from('AIRCRYPT3'),salt,m]),iv=Buffer.alloc(12);
 const cipher=crypto.createCipheriv('aes-256-gcm',expected,iv);cipher.setAAD(Buffer.concat([h,iv]));
 const vector=path.join(root,'vector.aircrypt');fs.writeFileSync(vector,Buffer.concat([h,cipher.update(raw),cipher.final(),cipher.getAuthTag()]));
 if(typeof crypto.argon2Sync!=='function'){
   assert.throws(()=>openVault(vector,password),/Argon2id requires/);
   console.log('PASS: legacy runtime rejects Argon2id explicitly'); 
 }else{
   let v=openVault(vector,password);try{assert.equal(v.kdf,'argon2id');assert.equal(v.verify(),0)}finally{v.close()}
   const src=path.join(root,'src');fs.mkdirSync(src);fs.writeFileSync(path.join(src,'sample'),Buffer.alloc(CHUNK+3,31));const kf=path.join(root,'key');fs.writeFileSync(kf,'sample keyfile');
   const old=path.join(root,'old.aircrypt'),fixed=path.join(root,'fixed.aircrypt'),dynamic=path.join(root,'dynamic.aircrypt'),compat=path.join(root,'compat.aircrypt'),created=path.join(root,'created.aircrypt');
   createVault(src,old,password,kf,3*CHUNK);
   const before=fs.readFileSync(old);
   resizeVault(old,fixed,password,kf,undefined,'argon2id');
   assert.equal(fs.readFileSync(fixed).subarray(0,9).toString(),'AIRCRYPT4');
   assert.equal(fs.statSync(fixed).size,3*CHUNK);assert.deepEqual(fs.readFileSync(old),before);
   assert.throws(()=>openVault(fixed,password));assert.throws(()=>openVault(fixed,'wrong',kf));
   resizeVault(fixed,dynamic,password,kf,0);
   assert.equal(fs.readFileSync(dynamic).subarray(0,9).toString(),'AIRCRYPT3');
   v=openVault(dynamic,password,kf);try{assert.equal(v.kdf,'argon2id');assert.equal(v.verify(),CHUNK+3);assert.deepEqual(v.range('sample',CHUNK-2,5),Buffer.alloc(5,31))}finally{v.close()}
   resizeVault(dynamic,compat,password,kf,undefined,'pbkdf2');
   v=openVault(compat,password,kf);try{assert.equal(v.kdf,'pbkdf2');assert.equal(v.verify(),CHUNK+3)}finally{v.close()}
   createVault(src,created,password,kf,0,'argon2id');
   v=openVault(created,password,kf);try{assert.equal(v.verify(),CHUNK+3)}finally{v.close()}
   const tampered=fs.readFileSync(fixed);tampered[tampered.length-1]^=1;fs.writeFileSync(fixed,tampered);
   const rejected=path.join(root,'rejected.aircrypt');assert.throws(()=>resizeVault(fixed,rejected,password,kf,0));assert.ok(!fs.existsSync(rejected));
   console.log('PASS: independent Argon2id vector, fixed/dynamic migration, keyfile, wrong password, resize preservation, downgrade and tamper rejection');
 }
}finally{fs.rmSync(root,{recursive:true,force:true})}
