'use strict';
// Browser harness for the generated app UI. Mocks only the Tauri save bridge;
// real WebView/IPC and Android document providers still require device testing.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
const {openVault}=require('../../native/aircrypt.cjs');
const app=path.resolve(__dirname,'..'),url=pathToFileURL(path.join(app,'dist/index.html')).href;
const password='app preview test password',content='AirCrypt graphical app roundtrip';
const prepare=target=>execFileSync(process.execPath,[path.join(app,'scripts/prepare.cjs')],{env:{...process.env,AIRCRYPT_APP_TARGET:target}});
(async()=>{
 let browser;const temp=fs.mkdtempSync(path.join(os.tmpdir(),'aircrypt-app-ui-'));
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
  const ctx=await browser.newContext();
  await ctx.route(/^https?:/,r=>r.abort());
  await ctx.addInitScript(()=>{
   const chunks=[];window.__testOutput=chunks;window.__testOpens=[];
   window.__TAURI__={dialog:{save:async()=>'/selected/new.aircrypt'},fs:{open:async(p,opts)=>{
    window.__testOpens.push({p,opts});return {write:async b=>{chunks.push(Array.from(b));return b.length},close:async()=>{}};
   }}};
  });
  prepare('desktop');const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const status=(p,pattern)=>p.locator('#status').filter({hasText:new RegExp(pattern)}).waitFor({timeout:20000});
  await page.goto(url);await page.locator('#password').fill(password);await page.locator('#confirmPassword').fill(password);
  await page.locator('#create').click();await status(page,'New vault');
  await page.locator('#files').setInputFiles({name:'sample.txt',mimeType:'text/plain',buffer:Buffer.from(content)});
  await page.locator('#list').getByText('sample.txt',{exact:false}).waitFor();
  await page.locator('#save').click();await status(page,'Encrypted copy written');
  const saved=await page.evaluate(()=>({chunks:window.__testOutput,opens:window.__testOpens}));
  assert.deepEqual(saved.opens,[{p:'/selected/new.aircrypt',opts:{write:true,createNew:true,mode:384}}]);
  const vault=path.join(temp,'saved.aircrypt');fs.writeFileSync(vault,Buffer.concat(saved.chunks.map(b=>Buffer.from(b))));
  const native=openVault(vault,password);try{assert.equal(native.verify(),Buffer.byteLength(content));assert.equal(native.range('sample.txt',0,Buffer.byteLength(content)).toString(),content)}finally{native.close()}
  // Native save intentionally retains dirty state until a new copy is reopened.
  // Check that cancel keeps the current session, then explicitly confirm discard.
  let cancelPrompt='',acceptPrompt='';
  page.once('dialog',async d=>{cancelPrompt=d.message();await d.dismiss()});
  await page.locator('#lock').click();assert.match(cancelPrompt,/Discard unsaved changes/);
  assert.equal(await page.locator('#vault').isVisible(),true);
  page.once('dialog',async d=>{acceptPrompt=d.message();await d.accept()});
  await page.locator('#lock').click();await page.locator('#gate').waitFor();
  assert.match(acceptPrompt,/Discard unsaved changes/);
  await page.locator('#source').setInputFiles(vault);await page.locator('#password').fill(password);await page.locator('#open').click();await status(page,'Unlocked');
  await page.locator('#verify').click();await status(page,'All current file chunks');assert.deepEqual(errors,[]);
  await page.close();await ctx.close();
  prepare('android');const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await mobile.route(/^https?:/,r=>r.abort());
  const p=await mobile.newPage(),mobileErrors=[];p.on('pageerror',e=>mobileErrors.push(e.message));await p.goto(url);
  assert.equal(await p.locator('#create').isVisible(),false);await p.locator('#source').setInputFiles(vault);await p.locator('#password').fill('wrong password');
  await p.locator('#open').click();await status(p,'Authentication failed');
  await p.locator('#password').fill(password);await p.locator('#open').click();await status(p,'Unlocked');
  for(const id of ['add','adddir','mkdir','save','backup','change','resize'])assert.equal(await p.locator('#'+id).isVisible(),false,id);
  for(const name of ['Rename','Delete','Export'])assert.equal(await p.getByRole('button',{name,exact:true}).count(),0,name);
  await p.getByRole('button',{name:'Preview',exact:true}).click();await p.locator('#preview pre').waitFor();assert.equal(await p.locator('#preview pre').textContent(),content);
  await p.locator('#verify').click();await status(p,'All current file chunks');
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});
  await p.locator('#gate').waitFor();assert.equal(await p.locator('#list').textContent(),'');assert.equal(await p.locator('#preview').textContent(),'');assert.deepEqual(mobileErrors,[]);
  console.log('PASS: app desktop mocked exclusive save and native verification, Android read-only UI and background lock');
 }finally{if(browser)await browser.close();fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
