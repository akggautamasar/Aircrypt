'use strict';
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
 try{
  const page=await browser.newPage({viewport:{width:980,height:740},colorScheme:'dark'});
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  for(const id of ['password','confirmPassword'])await page.fill('#'+id,'disposable demo');
  await page.click('#create');
  await page.locator('#files').setInputFiles(['Field notes.txt','Itinerary.txt','Packing list.txt'].map(name=>({name,mimeType:'text/plain',buffer:Buffer.from('Sample')})));
  await page.getByText('Field notes.txt',{exact:false}).waitFor();
  await page.locator('main').screenshot({path:path.resolve(__dirname,'../site/explorer.png')});
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
