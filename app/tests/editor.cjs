'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const {openVault}=require('../../native/aircrypt.cjs');
const app=path.resolve(__dirname,'..');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ac-editor-'));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  execFileSync(process.execPath,[path.join(app,'scripts/prepare.cjs')],{env:{...process.env,AIRCRYPT_APP_TARGET:'android-editor'}});
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.route(/^https?:/,r=>r.abort());
  const saved=[];
  await p.exposeFunction('receive',(cmd,{encoded,digest})=>{
    assert.equal(cmd,'publish_copy');
    const copy=Buffer.from(encoded,'base64');
    assert.equal(require('node:crypto').createHash('sha256').update(copy).digest('base64'),digest);
    const name='AirCrypt-'+saved.length+'.aircrypt',file=path.join(dir,name);
    fs.writeFileSync(file,copy,{flag:'wx'});saved.push(file);
    return name;
  });
  await p.addInitScript(()=>{
    window.__TAURI__={core:{invoke:async(...args)=>{
      if(args[1].folder){
        window.hide(true);window.hide(false);
        if(window.result)return window.result;
      }
      if(window.fail)throw Error('storage unavailable');
      return window.receive(...args);
    }}};
    window.hide=value=>{
      Object.defineProperty(document,'hidden',{value,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  await p.goto(pathToFileURL(path.join(app,'dist/index.html')).href);
  const status=text=>p.locator('#status').filter({hasText:text}).waitFor({timeout:12000});
  const pass='android editor disposable';
  await p.fill('#password',pass);await p.fill('#confirmPassword',pass);
  await p.click('#create');await status('New vault');
  const chooser=p.waitForEvent('filechooser');await p.click('#add');
  await p.evaluate(()=>{window.hide(true);window.hide(false)});
  const content=Buffer.alloc(1024*1024+5,71);
  await (await chooser).setFiles({name:'file.txt',mimeType:'text/plain',buffer:content});
  await p.locator('#list').getByText(/file.txt/).waitFor({timeout:6000});
  assert.equal(await p.getByRole('button',{name:'Export',exact:true}).count(),0);
  await p.evaluate(()=>window.fail=true);await p.click('#save');await status('Save unconfirmed');
  assert.match(await p.textContent('#summary'),/Unsaved/);assert.equal(saved.length,0);
  await p.evaluate(()=>window.fail=false);await p.click('#save');await status('AirCrypt-0.aircrypt');
  assert.doesNotMatch(await p.textContent('#summary'),/Unsaved/);
  const original=fs.readFileSync(saved[0]);
  p.once('dialog',d=>d.accept('2'));await p.click('#resize');await status('Capacity updated');
  await p.click('#backup');await status('AirCrypt-1.aircrypt');
  assert.match(await p.textContent('#summary'),/Unsaved/);
  for(const [result,message] of [['cancelled','Folder selection cancelled'],['unsupported','Cloud and third-party']]){
    await p.evaluate(value=>window.result=value,result);
    await p.click('#folderSave');await status(message);
    assert.match(await p.textContent('#summary'),/Unsaved/);assert.equal(saved.length,2);
  }
  await p.evaluate(()=>{window.result=null;window.fail=true});
  await p.click('#folderSave');await status('partial copy');
  assert.match(await p.textContent('#summary'),/Unsaved/);assert.equal(saved.length,2);
  await p.evaluate(()=>window.fail=false);
  await p.click('#folderSave');await status('selected folder • AirCrypt-2.aircrypt');
  assert.doesNotMatch(await p.textContent('#summary'),/Unsaved/);
  assert.deepEqual(fs.readFileSync(saved[0]),original);
  for(const [i,file] of saved.entries()){
   const v=openVault(file,pass);
   try{assert.equal(v.capacity,i?2*1024*1024:0);assert.equal(v.verify(),content.length);assert.deepEqual(v.range('file.txt',0,content.length),content)}finally{v.close()}
  }
  await p.click('#lock');await p.setInputFiles('#source',saved[2]);await p.fill('#password',pass);
  await p.click('#open');await status('Unlocked');await p.click('#verify');await status('All current');
  await p.evaluate(()=>{window.hide(true);window.hide(false)});
  await p.locator('#gate').waitFor();assert.equal(await p.textContent('#list'),'');
  assert.deepEqual(errors,[]);
  console.log('PASS: editor picker return, multi-chunk creation, failed write retention, backup, resize, folder cancellation, provider refusal, disconnected write, native readback, reopen and background lock (mocked Android bridge)');
 }finally{await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
