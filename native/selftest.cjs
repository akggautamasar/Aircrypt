'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {createVault,openVault,resizeVault,exportFile,CHUNK}=require('./aircrypt.cjs');
async function selfTest(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'aircrypt-selftest-'));
  let v;
  try{
    const input=path.join(root,'input');fs.mkdirSync(input);
    const data=Buffer.alloc(CHUNK+19,42);data[CHUNK]=91;
    fs.writeFileSync(path.join(input,'sample.bin'),data);
    const first=path.join(root,'first.aircrypt'),second=path.join(root,'second.aircrypt');
    const password='AirCrypt disposable self-test password';
    createVault(input,first,password,undefined,2*CHUNK);
    assert.throws(()=>openVault(first,'invalid password'));
    resizeVault(first,second,password,undefined,0);
    v=openVault(second,password);
    assert.equal(v.verify(),data.length);
    assert.deepEqual(v.range('sample.bin',CHUNK-3,9),data.subarray(CHUNK-3,CHUNK+6));
    const output=path.join(root,'output.bin');exportFile(v,'sample.bin',output);
    assert.deepEqual(fs.readFileSync(output),data);v.close();v=null;
    if(typeof require('node:crypto').argon2Sync==='function'){
      const strong=path.join(root,'strong.aircrypt');
      resizeVault(first,strong,password,undefined,undefined,'argon2id');
      v=openVault(strong,password);assert.equal(v.kdf,'argon2id');assert.equal(v.verify(),data.length);v.close();v=null;
      console.log('PASS: embedded Argon2id migration');
    }
    const bytes=fs.readFileSync(second);bytes[bytes.length-1]^=1;fs.writeFileSync(second,bytes);
    v=openVault(second,password);assert.throws(()=>v.verify());assert.throws(()=>v.range('sample.bin',0,1),/locked/i);
    console.log('PASS: standalone core creation, resize, wrong password, range, export and tamper rejection');
  }finally{if(v)v.close();fs.rmSync(root,{recursive:true,force:true})}
}
module.exports={selfTest};
