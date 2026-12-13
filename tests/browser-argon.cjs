'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {createVault,openVault,CHUNK}=require('../native/aircrypt.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aircrypt-wasm-'));
 const password='offline test password',key=path.join(dir,'key'),src=path.join(dir,'src');
 let browser;
 try{
  fs.mkdirSync(src);fs.writeFileSync(key,'keyfile');fs.writeFileSync(path.join(src,'data'),'test content');
  const fixed=path.join(dir,'fixed.aircrypt'),dynamic=path.join(dir,'dynamic.aircrypt');
  createVault(src,fixed,password,key,CHUNK,'argon2id');
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
  const page=await browser.newPage({acceptDownloads:true});
  await page.route(/^https?:/,r=>r.abort());
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  await page.locator('#source').setInputFiles(fixed);await page.locator('#keyfile').setInputFiles(key);
  await page.fill('#password',password);await page.click('#open');
  await page.locator('#status').filter({hasText:'Unlocked'}).waitFor();
  assert.match(await page.textContent('#status'),/Unlocked/);
  await page.evaluate(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>({
    name:'another.aircrypt',getFile:async()=>({size:42}),createWritable:async()=>{throw Error('unexpected write')}
  })}));
  await page.click('#save');await page.locator('#status').filter({hasText:'Existing data'}).waitFor();
  assert.match(await page.textContent('#status'),/Existing data/);
  await page.evaluate(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined}));
  page.once('dialog',d=>d.accept('0'));await page.click('#resize');
  const download=page.waitForEvent('download');await page.click('#save');await (await download).saveAs(dynamic);
  const v=openVault(dynamic,password,key);
  try{assert.equal(v.kdf,'argon2id');assert.equal(v.capacity,0);assert.equal(v.verify(),12);assert.equal(v.range('data',0,12).toString(),'test content')}finally{v.close()}
  console.log('PASS: native AIRCRYPT4 to offline browser to native AIRCRYPT3 with keyfile and existing destination refusal');
 }finally{if(browser)await browser.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
