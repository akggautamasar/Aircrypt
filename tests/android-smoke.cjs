'use strict';
// CI-only harness for a disposable emulator checkout. Never ship this build.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
async function probe(){
  try{
    const password='Disposable emulator fixture';
    $('password').value=$('confirmPassword').value=password;
    $('create').click();
    while(busy)await new Promise(r=>setTimeout(r,100));
    if(!base)throw Error('creation failed');
    addEntries([new File([new Uint8Array(CHUNK+37).fill(83)],'sample.bin')],false);
    await save();
    if(dirty)throw Error('save did not clear edits');
    capacity=2*CHUNK;
    await save(true);
    $('folderSave').click();
    while(busy)await new Promise(r=>setTimeout(r,100));
    if(!$('status').textContent.includes('Verified new copy in the selected folder'))throw Error('folder publication failed: '+$('status').textContent);
    lock();
    console.log('AC_EMULATOR_COMPLETE');
  }catch(e){console.error('AC_EMULATOR_FAILURE '+String(e));}
}
if(process.argv[2]==='prepare'){
  const script=path.join(__dirname,'../app/scripts/prepare.cjs');
  assert.equal(process.env.AIRCRYPT_APP_TARGET,'android-editor');
  assert.equal(process.env.GITHUB_ACTIONS,'true');
  const harness='<script>('+probe.toString()+')()</script>';
  fs.appendFileSync(script,'\nfs.writeFileSync(path.join(dist,"index.html"),html.replace("</body>",()=>'+JSON.stringify(harness)+'+"</body>"));\n');
}else if(process.argv[2]==='verify'){
  const {openVault,CHUNK}=require('../native/aircrypt.cjs');
  const dir=process.argv[3],files=fs.readdirSync(dir).filter(n=>n.startsWith('AirCrypt-'));
  assert.equal(files.length,3);
  const capacities=[];
  for(const file of files){
    const v=openVault(path.join(dir,file),'Disposable emulator fixture');
    try{
      capacities.push(v.capacity);
      assert.equal(v.verify(),CHUNK+37);
      assert.deepEqual(v.range('sample.bin',0,CHUNK+37),Buffer.alloc(CHUNK+37,83));
    }finally{v.close()}
  }
  assert.deepEqual(capacities.sort((a,b)=>a-b),[0,2*CHUNK,2*CHUNK]);
  console.log('PASS: Android WebView, Rust IPC MediaStore and the system folder picker produced three independently authenticated copies');
}else throw Error('Expected prepare or verify');
