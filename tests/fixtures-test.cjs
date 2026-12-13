'use strict';
// Frozen Python AESGCM fixture prefixes. Regenerate zero padding and check the
// entire wire image against the independent digest before passing it to AirCrypt.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {openVault}=require('../native/aircrypt.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ac-vector-'));
try{
 for(const f of require('./fixtures.json')){
  const prefix=Buffer.from(f.prefix,'hex'),file=path.join(root,String(f.version));
  let bytes=prefix;
  if(f.version%2===0){
   const iv=Buffer.alloc(12);iv[11]=2;
   const c=crypto.createCipheriv('aes-256-gcm',Buffer.from(f.key,'hex'),iv);
   c.setAAD(Buffer.concat([prefix.subarray(0,29),iv]));
   bytes=Buffer.concat([prefix,c.update(Buffer.alloc(1048576-prefix.length-16)),c.final(),c.getAuthTag()]);
  }
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),f.sha256);
  fs.writeFileSync(file,bytes);
  if(f.version>2&&!crypto.argon2Sync){
   assert.throws(()=>openVault(file,'fixture only ☃'),/Argon2id requires/);
   continue;
  }
  const v=openVault(file,'fixture only ☃');
  try{assert.equal(v.verify(),3);assert.equal(v.range('sample',0,3).toString(),'abc')}finally{v.close()}
 }
 console.log('PASS: independent AIRCRYPT1–4 wire digests and runtime-compatible readers');
}finally{fs.rmSync(root,{recursive:true,force:true})}
