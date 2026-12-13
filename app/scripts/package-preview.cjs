'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const app=path.resolve(__dirname,'..');
function walk(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
  const p=path.join(dir,e.name);return e.isDirectory()?walk(p):e.isFile()?[p]:[];
 });
}
function stage({files,out,target,commit,readme,security}){
 if(!files.length)throw Error('No application packages found');
 if(fs.existsSync(out))throw Error('Output already exists: '+out);
 const names=new Set(['README.md','SECURITY.md','BUILD.txt','SHA256SUMS.txt']);
 for(const f of files){const name=path.basename(f);if(names.has(name))throw Error('Duplicate package name: '+name);names.add(name)}
 fs.mkdirSync(out,{recursive:true});
 for(const f of files)fs.copyFileSync(f,path.join(out,path.basename(f)));
 fs.copyFileSync(readme,path.join(out,'README.md'));fs.copyFileSync(security,path.join(out,'SECURITY.md'));
 fs.writeFileSync(path.join(out,'BUILD.txt'),'AirCrypt experimental preview\nTarget: '+target+'\nCommit: '+commit+'\nNot production signed or independently audited. Use test data only.\n');
 const entries=fs.readdirSync(out).sort().map(name=>crypto.createHash('sha256').update(fs.readFileSync(path.join(out,name))).digest('hex')+'  '+name);
 fs.writeFileSync(path.join(out,'SHA256SUMS.txt'),entries.join('\n')+'\n');
}
if(require.main===module){
 const [kind,target]=process.argv.slice(2);let files;
 const release=path.join(app,'src-tauri/target/release');
 if(kind==='desktop'){
  const exts={'windows-x64':'.exe','linux-x64':'.deb','macos-arm64':'.dmg'};
  if(!exts[target])throw Error('Unsupported desktop target');
  files=walk(path.join(release,'bundle')).filter(f=>f.endsWith(exts[target]));
  if(!files.length)throw Error('Installer missing');
  if(target==='windows-x64'){
   const binary=path.join(release,'aircrypt-app.exe');
   if(!fs.statSync(binary).isFile())throw Error('Portable executable missing');
   files.push(binary);
  }
 }else if(kind==='android'&&target==='android-arm64'){
  files=walk(path.join(app,'src-tauri/gen/android/app/build/outputs/apk')).filter(f=>f.endsWith('.apk'));
 }else throw Error('Unknown package target');
 files.push(path.join(app,'../LICENSE'),path.join(app,'../docs/HASH-WASM-LICENSE.txt'),path.join(app,'../docs/RECOVERY.md'));
 stage({files,out:path.join(app,'preview-package'),target,commit:process.env.GITHUB_SHA||'local-build',readme:path.join(app,'README.md'),security:path.join(app,'../SECURITY.md')});
}
module.exports={stage};
