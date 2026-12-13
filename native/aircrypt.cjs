'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const MAGIC=Buffer.from('AIRCRYPT1'), MAGIC2=Buffer.from('AIRCRYPT2'), MAGIC3=Buffer.from('AIRCRYPT3'), MAGIC4=Buffer.from('AIRCRYPT4'), MAX_CAP=64*1024*1024*1024, CHUNK=1024*1024, MAX_META=16*1024*1024, ITER=600000;
function check(ok,message='Invalid or damaged vault'){if(!ok)throw Error(message)}
function u32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function keyFor(password,keyfile,salt,kdf='pbkdf2'){
  const p=Buffer.from(password,'utf8');let h=Buffer.alloc(0);
  if(keyfile){const st=fs.statSync(keyfile);check(st.isFile()&&st.size<=MAX_META,'Invalid keyfile (max 16 MiB)');h=crypto.createHash('sha256').update(fs.readFileSync(keyfile)).digest()}
  const raw=Buffer.concat([u32(p.length),p,u32(h.length),h]);
  try{if(kdf==='argon2id'){check(typeof crypto.argon2Sync==='function','Argon2id requires Node.js 26 or a current AirCrypt executable');return crypto.argon2Sync('argon2id',{message:raw,nonce:salt,memory:65536,passes:3,parallelism:4,tagLength:32})}check(kdf==='pbkdf2','Unsupported KDF');return crypto.pbkdf2Sync(raw,salt,ITER,32,'sha256')}finally{p.fill(0);raw.fill(0);h.fill(0)}
}
function magicFor(capacity,kdf){check(kdf==='pbkdf2'||kdf==='argon2id','Unsupported KDF');return kdf==='argon2id'?(capacity?MAGIC4:MAGIC3):(capacity?MAGIC2:MAGIC)}
function nonce(n){const b=Buffer.alloc(12);b.writeBigUInt64BE(BigInt(n),4);return b}
function seal(key,n,header,b){const iv=nonce(n),c=crypto.createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.concat([header,iv]));return Buffer.concat([c.update(b),c.final(),c.getAuthTag()])}
function unseal(key,n,header,b){check(b.length>=16);const iv=nonce(n),d=crypto.createDecipheriv('aes-256-gcm',key,iv);d.setAAD(Buffer.concat([header,iv]));d.setAuthTag(b.subarray(-16));return Buffer.concat([d.update(b.subarray(0,-16)),d.final()])}
function validPath(p){return typeof p==='string'&&p.length>0&&p.length<=4096&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[\\\x00-\x1f\x7f]/.test(s))}
function layout(meta){check(Array.isArray(meta)&&meta.length<=100000);let offset=0,seq=1;const seen=new Map(),result=[];
  for(const e of meta){check(e&&validPath(e.path)&&!seen.has(e.path)&&typeof e.dir==='boolean'&&Number.isSafeInteger(e.size)&&e.size>=0&&(!e.dir||e.size===0));
    const count=Math.ceil(e.size/CHUNK);seen.set(e.path,e.dir);result.push({path:e.path,dir:e.dir,size:e.size,offset,seq,count});offset+=e.size+16*count;seq+=count;check(Number.isSafeInteger(offset)&&Number.isSafeInteger(seq))}
  for(const e of result){let p=e.path;while(p.includes('/')){p=p.slice(0,p.lastIndexOf('/'));check(!seen.has(p)||seen.get(p),'Invalid folder structure')}}
  return {entries:result,total:offset}
}
function* paddingRecords(n){check(Number.isSafeInteger(n)&&n>=0&&(n===0||n>=16),'Vault too full for authenticated padding');while(n){let size=Math.min(CHUNK+16,n),tail=n-size;if(tail>0&&tail<16)size-=16-tail;yield size;n-=size}}
function readExact(fd,len,offset){const b=Buffer.alloc(len);let n=0;while(n<len){const r=fs.readSync(fd,b,n,len-n,offset+n);check(r>0,'Unexpected end of file');n+=r}return b}
function writeAll(fd,b){let n=0;while(n<b.length){const r=fs.writeSync(fd,b,n,b.length-n);check(r>0,'Write failed');n+=r}}
function openVault(file,password,keyfile){
  const sourcePath=path.resolve(file),fd=fs.openSync(sourcePath,'r');let key;
  try{
    const st=fs.fstatSync(fd);check(st.isFile()&&st.size>=45);const h=readExact(fd,29,0);const magic=h.subarray(0,9),fixed=magic.equals(MAGIC2)||magic.equals(MAGIC4),kdf=magic.equals(MAGIC3)||magic.equals(MAGIC4)?'argon2id':'pbkdf2';check(fixed||magic.equals(MAGIC)||magic.equals(MAGIC3),'Not a supported AirCrypt vault');
    const m=h.readUInt32BE(25);check(m>=16&&m<=MAX_META+16&&29+m<=st.size);key=keyFor(password,keyfile,h.subarray(9,25),kdf);
    const raw=unseal(key,0,h,readExact(fd,m,29));let meta;try{meta=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))}finally{raw.fill(0)}
    let capacity=0;if(fixed){check(meta&&Number.isSafeInteger(meta.capacity)&&meta.capacity>=CHUNK&&meta.capacity<=MAX_CAP&&meta.capacity===st.size,'Invalid fixed capacity');capacity=meta.capacity;meta=meta.entries}const {entries,total}=layout(meta);const padding=st.size-29-m-total;check(fixed?(padding===0||padding>=16):padding===0,'Truncated or extra data');let closed=false;
    const map=new Map(entries.map(e=>[e.path,e]));
    function close(){if(!closed){closed=true;key.fill(0);map.clear();fs.closeSync(fd)}}
    // Check the open file and its original path. An open descriptor alone can survive an unlink on POSIX.
    function assertAvailable(){
      check(!closed,'Vault locked');
      try{
        const same=s=>s.isFile()&&s.dev===st.dev&&s.ino===st.ino&&s.size===st.size&&s.mtimeMs===st.mtimeMs&&s.ctimeMs===st.ctimeMs;
        check(same(fs.fstatSync(fd))&&same(fs.statSync(sourcePath))&&readExact(fd,29,0).equals(h),'Vault source changed');
      }catch(e){try{close()}catch{};throw Error('Vault locked: source unavailable or changed',{cause:e})}
    }
    assertAvailable();
    function range(name,offset,length){
      assertAvailable();const e=map.get(name);check(e&&!e.dir,'File not found');check(Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(length)&&length>=0&&length<=8*CHUNK,'Invalid read range');
      const end=Math.min(e.size,offset+length);if(offset>=end)return Buffer.alloc(0);
      const result=Buffer.alloc(end-offset);
      try{for(let i=Math.floor(offset/CHUNK);i<=Math.floor((end-1)/CHUNK);i++){
        const pos=i*CHUNK, size=Math.min(CHUNK,e.size-pos);
        const plain=unseal(key,e.seq+i,h,readExact(fd,size+16,29+m+e.offset+i*(CHUNK+16)));
        try{const a=Math.max(offset,pos),b=Math.min(end,pos+size);plain.copy(result,a-offset,a-pos,b-pos)}finally{plain.fill(0)}
      }return result}catch(e){result.fill(0);try{close()}catch{};throw e}
    }
    return {entries,range,capacity,kdf,matchesHeader:expected=>h.equals(expected),assertAvailable,verify(){assertAvailable();let count=0;for(const e of entries)if(!e.dir)for(let p=0;p<e.size;p+=CHUNK){const b=range(e.path,p,CHUNK);count+=b.length;b.fill(0)}let pos=29+m+total,seq=1+entries.reduce((n,e)=>n+e.count,0);try{for(let size of paddingRecords(padding)){const b=unseal(key,seq++,h,readExact(fd,size,pos));b.fill(0);pos+=size}assertAvailable();return count}catch(e){try{close()}catch{};throw e}},close};
  }catch(e){if(key)key.fill(0);try{fs.closeSync(fd)}catch{};throw e}
}
function sameFile(st,file){
  try{const current=fs.lstatSync(file);return current.isFile()&&current.dev===st.dev&&current.ino===st.ino}
  catch{return false}
}
function exclusiveOutput(target,producer){
  let fd=fs.openSync(target,'wx',0o600),identity;
  try{
    identity=fs.fstatSync(fd);
    producer(fd);
    fs.fsyncSync(fd);
    check(sameFile(identity,target),'Output path changed');
    return identity;
  }catch(e){
    if(identity&&sameFile(identity,target))try{fs.unlinkSync(target)}catch{}
    throw e;
  }finally{fs.closeSync(fd)}
}
// Authenticate the staged bytes and bind the result to this specific rewrite.
function publishVault(target,header,password,keyfile,producer,checkSource=()=>{}){
  const dir=path.dirname(path.resolve(target));
  const stage=path.join(dir,'.aircrypt-'+crypto.randomUUID()+'.partial');
  function verify(file){
    const copy=openVault(file,password,keyfile);
    try{check(copy.matchesHeader(header),'Unexpected output vault');copy.verify()}finally{copy.close()}
  }
  const identity=exclusiveOutput(stage,producer);
  try{
    verify(stage);
    checkSource();
    check(sameFile(identity,stage),'Staging path changed');
    try{fs.linkSync(stage,target)}
    catch(e){
      // FAT/exFAT may lack hard links. Never use a replacing rename.
      if(!['EPERM','EACCES','ENOTSUP','EOPNOTSUPP','ENOSYS','EINVAL','UNKNOWN'].includes(e.code))throw e;
      const created=exclusiveOutput(target,fd=>{
        const src=fs.openSync(stage,'r');
        try{
          const size=fs.fstatSync(src).size;
          for(let pos=0;pos<size;pos+=CHUNK)writeAll(fd,readExact(src,Math.min(CHUNK,size-pos),pos));
        }finally{fs.closeSync(src)}
      });
      try{verify(target);checkSource()}catch(error){
        if(sameFile(created,target))try{fs.unlinkSync(target)}catch{}
        throw error
      }
    }
    if(process.platform!=='win32'){
      const fd=fs.openSync(dir,'r');
      try{fs.fsyncSync(fd)}catch(e){if(!['EINVAL','ENOTSUP'].includes(e.code))throw e}finally{fs.closeSync(fd)}
    }
  }finally{if(sameFile(identity,stage))fs.unlinkSync(stage)}
}
function collect(root){const entries=[];function visit(abs,rel){
  const s=fs.lstatSync(abs);check(!s.isSymbolicLink()&&(s.isDirectory()||s.isFile()),'Symlinks and special files are not supported: '+rel);
  if(rel){check(entries.length<100000,"Too many entries");check(validPath(rel),'Invalid archive path: '+rel);entries.push({path:rel,dir:s.isDirectory(),size:s.isDirectory()?0:s.size,abs,stat:s})}
  if(s.isDirectory())for(const name of fs.readdirSync(abs).sort())visit(path.join(abs,name),rel?rel+'/'+name:name)
}const s=fs.lstatSync(root);check(s.isDirectory()&&!s.isSymbolicLink(),'Source must be a real directory');visit(root,'');return entries}
function createVault(root,target,password,keyfile,capacity=0,kdf='pbkdf2'){
  check(password.length>=12,'Use a password of at least 12 characters');root=fs.realpathSync(root);
  const out=path.join(fs.realpathSync(path.dirname(path.resolve(target))),path.basename(target));const relative=path.relative(root,out);
  check(relative.startsWith('..'+path.sep)||relative==='..'||path.isAbsolute(relative),'Output must be outside source directory');
  const entries=collect(root),meta=entries.map(({path,dir,size})=>({path,dir,size}));const {total}=layout(meta);check(Number.isSafeInteger(capacity)&&capacity>=0&&capacity<=MAX_CAP&&(capacity===0||capacity>=CHUNK),'Invalid fixed capacity');const raw=Buffer.from(JSON.stringify(capacity?{capacity,entries:meta}:meta));check(raw.length<=MAX_META,'Manifest too large');const padding=capacity?capacity-29-16-raw.length-total:0;check(!capacity||padding===0||padding>=16,'Files do not fit in the fixed-size vault');
  const h=Buffer.concat([magicFor(capacity,kdf),crypto.randomBytes(16),u32(raw.length+16)]);let key;try{key=keyFor(password,keyfile,h.subarray(9,25),kdf);
    publishVault(out,h,password,keyfile,fd=>{writeAll(fd,h);writeAll(fd,seal(key,0,h,raw));let seq=1;
      for(const e of entries){if(e.dir)continue;const src=fs.openSync(e.abs,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));try{
        const before=fs.fstatSync(src);check(before.isFile()&&before.size===e.size&&before.dev===e.stat.dev&&before.ino===e.stat.ino&&before.ctimeMs===e.stat.ctimeMs&&before.mtimeMs===e.stat.mtimeMs,'Source changed; retry');
        for(let pos=0;pos<e.size;pos+=CHUNK){const b=readExact(src,Math.min(CHUNK,e.size-pos),pos);try{writeAll(fd,seal(key,seq++,h,b))}finally{b.fill(0)}}
        const after=fs.fstatSync(src);check(before.size===after.size&&before.mtimeMs===after.mtimeMs&&before.ctimeMs===after.ctimeMs&&sameFile(before,e.abs),'Source changed during encryption; retry')
      }finally{fs.closeSync(src)}}for(let size of paddingRecords(padding))writeAll(fd,seal(key,seq++,h,Buffer.alloc(size-16)))})
  }finally{if(key)key.fill(0);raw.fill(0)}
}
function exportFile(v,name,target){const e=v.entries.find(e=>e.path===name&&!e.dir);check(e,'File not found');exclusiveOutput(target,fd=>{for(let p=0;p<e.size;p+=CHUNK){const b=v.range(name,p,CHUNK);try{writeAll(fd,b)}finally{b.fill(0)}}})}
// Rewrite directly from authenticated chunks, without a plaintext staging directory.
function resizeVault(source,target,password,keyfile,capacity,kdf,rotation){
  const nextPassword=rotation?rotation.password:password;
  const nextKeyfile=rotation?rotation.keyfile:keyfile;
  if(rotation)check(typeof nextPassword==='string'&&nextPassword.length>=12,'Use at least 12 characters');
  const v=openVault(source,password,keyfile);
  try{
    capacity=capacity??v.capacity;
    check(Number.isSafeInteger(capacity)&&capacity>=0&&capacity<=MAX_CAP&&(capacity===0||capacity>=CHUNK),'Invalid fixed capacity');
    kdf=kdf??v.kdf;
    const meta=v.entries.map(({path,dir,size})=>({path,dir,size})),{total}=layout(meta);
    const raw=Buffer.from(JSON.stringify(capacity?{capacity,entries:meta}:meta));
    let key;
    try{
      check(raw.length<=MAX_META,'Manifest too large');
      const padding=capacity?capacity-29-16-raw.length-total:0;
      check(!capacity||padding===0||padding>=16,'Files do not fit in the fixed-size vault');
      // Authenticate the source in full, including any old padding.
      v.verify();
      const h=Buffer.concat([magicFor(capacity,kdf),crypto.randomBytes(16),u32(raw.length+16)]);
      key=keyFor(nextPassword,nextKeyfile,h.subarray(9,25),kdf);
      publishVault(target,h,nextPassword,nextKeyfile,fd=>{
        writeAll(fd,h);writeAll(fd,seal(key,0,h,raw));let seq=1;
        for(const e of meta)if(!e.dir)for(let p=0;p<e.size;p+=CHUNK){
          const b=v.range(e.path,p,CHUNK);
          try{writeAll(fd,seal(key,seq++,h,b))}finally{b.fill(0)}
        }
        for(const size of paddingRecords(padding))writeAll(fd,seal(key,seq++,h,Buffer.alloc(size-16)));
      },v.assertAvailable);
    }finally{raw.fill(0);if(key)key.fill(0)}
  }finally{v.close()}
}
module.exports={openVault,createVault,exportFile,resizeVault,CHUNK};
