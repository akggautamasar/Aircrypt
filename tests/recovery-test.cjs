'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {createVault,resizeVault,openVault,CHUNK}=require('../native/aircrypt.cjs');
const password='disposable recovery test';
if(process.argv[2]==='interrupt'){
  const write=fs.writeSync;
  fs.writeSync=(...args)=>{write(...args);process.exit(73)};
  resizeVault(process.argv[3],process.argv[4],password,null,0);
  throw Error('expected interruption');
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ac-rescue-')),src=path.join(dir,'src');
const original=path.join(dir,'original'),dest=path.join(dir,'output');
function inject(method,replacement,run){
  const real=fs[method];fs[method]=replacement;
  try{run()}finally{fs[method]=real}
}
try{
  fs.mkdirSync(src);fs.writeFileSync(path.join(src,'sample'),'recovery');
  createVault(src,original,password,null,CHUNK);
  const before=fs.readFileSync(original);
  const rewrite=()=>resizeVault(original,dest,password,null,0);
  for(const [method,code] of [['writeSync','ENOSPC'],['fsyncSync','EIO'],['openSync','EACCES']]){
    const real=fs[method];
    inject(method,(...args)=>{
      if(method==='openSync'&&args[1]!=='wx')return real(...args);
      throw Object.assign(Error(code),{code});
    },()=>assert.throws(rewrite,{code}));
    assert(!fs.existsSync(dest));assert.deepEqual(fs.readFileSync(original),before);
  }
  const link=fs.linkSync;
  inject('linkSync',(stage,target)=>{
    fs.writeFileSync(target,'competing save',{flag:'wx'});link(stage,target);
  },()=>assert.throws(rewrite,{code:'EEXIST'}));
  assert.equal(fs.readFileSync(dest,'utf8'),'competing save');fs.unlinkSync(dest);
  const killed=spawnSync(process.execPath,[__filename,'interrupt',original,dest]);
  assert.equal(killed.status,73);assert(!fs.existsSync(dest));
  const left=fs.readdirSync(dir).filter(n=>n.endsWith('.partial'));
  assert.equal(left.length,1);
  assert.throws(()=>openVault(path.join(dir,left[0]),password));
  inject('linkSync',()=>{throw Object.assign(Error('unsupported'),{code:'ENOTSUP'})},rewrite);
  assert.deepEqual(fs.readFileSync(original),before);
  for(const file of [original,dest]){
    const v=openVault(file,password);
    try{assert.equal(v.verify(),8);assert.equal(v.range('sample',0,8).toString(),'recovery')}finally{v.close()}
  }
  const rotated=path.join(dir,'rotated'),key=path.join(dir,'key');
  fs.writeFileSync(key,'test key');
  const newPassword='second test password';
  resizeVault(original,rotated,password,null,undefined,undefined,{password:newPassword,keyfile:key});
  assert.throws(()=>openVault(rotated,password,key));
  assert.throws(()=>openVault(rotated,newPassword));
  const copy=openVault(rotated,newPassword,key);
  try{assert.equal(copy.verify(),8);assert.equal(copy.capacity,CHUNK)}finally{copy.close()}
  assert.deepEqual(fs.readFileSync(original),before);
  console.log('PASS: rekey, short-lived process interruption, ENOSPC, EIO, permission denial, competing save and no-link fallback');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
