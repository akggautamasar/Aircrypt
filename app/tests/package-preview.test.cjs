'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {stage}=require('../scripts/package-preview.cjs');
test('preview packaging checksums, provenance and overwrite refusal',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aircrypt-package-'));
 try{
  const write=(n,s)=>{const p=path.join(tmp,n);fs.writeFileSync(p,s);return p};
  const exe=write('aircrypt-app.exe','disposable executable bytes'),readme=write('readme','preview'),security=write('security','test only');
  const args={files:[exe],out:path.join(tmp,'out'),target:'windows-x64',commit:'abc123',readme,security};
  stage(args);
  const manifest=fs.readFileSync(path.join(args.out,'SHA256SUMS.txt'),'utf8').trim().split('\n');
  assert.equal(manifest.length,4);
  for(const line of manifest){const [hash,name]=line.split('  ');assert.equal(hash,crypto.createHash('sha256').update(fs.readFileSync(path.join(args.out,name))).digest('hex'))}
  assert.match(fs.readFileSync(path.join(args.out,'BUILD.txt'),'utf8'),/abc123/);
  assert.throws(()=>stage(args),/already exists/);
  assert.throws(()=>stage({...args,out:path.join(tmp,'empty'),files:[]}),/No application/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
