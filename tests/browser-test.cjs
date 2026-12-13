'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aircrypt-ui-'));let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});const context=await browser.newContext({acceptDownloads:true});
  await context.route(/^https?:/,route=>route.abort());
  await context.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));let promptValue='';page.on('dialog',d=>d.accept(d.type()==='prompt'?promptValue:undefined));
  const url=pathToFileURL(path.join(__dirname,'..','index.html')).href;
  const status=pattern=>page.locator('#status').filter({hasText:new RegExp(pattern)}).waitFor({timeout:15000});
  const pass='browser integration password';
  await page.goto(url);
  await page.locator('#password').fill(pass);await page.locator('#confirmPassword').fill(pass);
  await page.locator('#capacity').selectOption('custom');await page.locator('#customCapacity').fill('2');await page.locator('#create').click();await status('New vault');
  await page.locator('#files').setInputFiles({name:'test.txt',mimeType:'text/plain',buffer:Buffer.from('AirCrypt offline integration')});
  await page.locator('#list').getByText('test.txt',{exact:false}).waitFor();
  const download=page.waitForEvent('download');await page.locator('#save').click();const d=await download;const vault=path.join(dir,'test.aircrypt');await d.saveAs(vault);assert.equal(fs.statSync(vault).size,2*1024*1024);await status('Encrypted copy prepared');
  await page.locator('#lock').click();await page.locator('#gate').waitFor();
  await page.locator('#source').setInputFiles(vault);await page.locator('#password').fill('wrong password');
  await page.locator('#open').click();await status('Authentication failed');
  await page.locator('#password').fill(pass);await page.locator('#open').click();await status('Unlocked');
  await page.getByRole('button',{name:'Preview',exact:true}).click();await page.locator('#preview pre').waitFor();assert.equal(await page.locator('#preview pre').textContent(),'AirCrypt offline integration');
  await page.locator('#verify').click();await status('All current file chunks');
  const exported=page.waitForEvent('download');await page.getByRole('button',{name:'Export',exact:true}).click();await (await exported).saveAs(path.join(dir,'export.txt'));
  assert.equal(fs.readFileSync(path.join(dir,'export.txt'),'utf8'),'AirCrypt offline integration');
  promptValue='1';await page.locator('#resize').click();await status('Capacity updated');assert.match(await page.locator('#capacityInfo').textContent(),/Fixed 1\.00 MiB/);
  const resizeDownload=page.waitForEvent('download');await page.locator('#save').click();const resized=path.join(dir,'resized.aircrypt');await (await resizeDownload).saveAs(resized);await status('Encrypted copy prepared');assert.equal(fs.statSync(resized).size,1024*1024);assert.equal(fs.statSync(vault).size,2*1024*1024);
  await page.locator('#lock').click();await page.locator('#gate').waitFor();
  await page.locator('#source').setInputFiles(resized);await page.locator('#password').fill(pass);await page.locator('#open').click();await status('Unlocked');await page.locator('#verify').click();await status('All current file chunks');
  await page.getByRole('button',{name:'Preview',exact:true}).click();await page.locator('#preview pre').waitFor();assert.equal(await page.locator('#preview pre').textContent(),'AirCrypt offline integration');
  await page.locator('#lock').click();await page.locator('#gate').waitFor();assert.equal(await page.locator('#list').textContent(),'');assert.deepEqual(errors,[]);
  console.log('PASS: real Chromium local-file UI, creation, import, download, wrong-password rejection, reopen, preview, verify, export, resize, original preservation and lock; network blocked');
 }finally{if(browser)await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
