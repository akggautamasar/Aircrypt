'use strict';
const fs=require('node:fs'),path=require('node:path');
const {nativeOutput}=require('./native-output.cjs');
const root=path.resolve(__dirname,'../..'),dist=path.join(root,'app','dist');
const {editorSave,installEditorLifecycle}=require('./editor-ui.cjs');
const editor=process.env.AIRCRYPT_APP_TARGET==='android-editor';
const mobile=editor||process.env.AIRCRYPT_APP_TARGET==='android'||process.env.TAURI_ENV_PLATFORM==='android';
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
function replace(from,to){
  if(html.split(from).length!==2) throw Error('Upstream UI changed: review application integration: '+from.slice(0,80));
  html=html.replace(from,()=>to);
}
replace('connect-src \'none\'','connect-src ipc: http://ipc.localhost https://ipc.localhost');
replace('OFFLINE • PREVIEW 0.7',editor?'ANDROID • EDITOR PREVIEW':mobile?'ANDROID • READ-ONLY PREVIEW':'DESKTOP • APP PREVIEW');
replace('<section id="gate">','<section id="gate"><p class="muted" role="note">'+(editor?'Android 10+ editor • Test files only. Save to Downloads or choose a local USB subfolder. Maximum 8 MiB per copy. Locking discards unsaved edits. Complete file imports within 60 seconds.':mobile?'Android preview: unlock and inspect test vaults only. Saving, exporting and editing are disabled until safe Android document-provider support is verified.':'Desktop preview: native Save As creates a new file only; reopen and verify it manually. No filesystem mounting.')+'</p>');
replace('</style>','\n@media(max-width:600px){main{padding:12px}section{padding:14px}header{flex-wrap:wrap}input[type=file]{max-width:100%}.actions button{flex:1 1 140px}li span{flex-basis:100%}button{min-height:44px}}\n'+(editor?'#pickSource{display:none!important}':mobile?'#newKdf,#create,#add,#adddir,#mkdir,#save,#backup,#change,#resize,#capacity,#customCapacity,#confirmPassword,#pickSource{display:none!important}':'')+'\n</style>');
const signature='async function output(name,producer,estimate,protectSource=false){';
const start=html.indexOf(signature),end=html.indexOf('\nasync function save(',start);
if(start<0||end<0)throw Error('Cannot locate upstream output implementation');
const replacement=mobile?'async function output(){throw Error("Saving and plaintext export are disabled in Android preview.")}':nativeOutput.toString()+'\nasync function output(name,producer,estimate,protectSource=false){return nativeOutput(window.__TAURI__,name,producer)}';
if(editor){
  const after=html.indexOf("$('resize').onclick=",end);
  if(after<0)throw Error('Review save integration');
  html=html.slice(0,start)+editorSave.toString().replace('function editorSave(', 'function save(')+'\n'+html.slice(after);
  replace('<button id="backup">','<button id="folderSave">Save to USB or folder</button><button id="backup">');
  replace("function touch(){last=Date.now()}", "let appLockPending=false,folderUntil=0;"+installEditorLifecycle.toString()+"\ninstallEditorLifecycle();function touch(){last=Date.now()}");
  const exportStart=html.indexOf('async function exportFile('),previewStart=html.indexOf('async function preview(',exportStart);
  if(exportStart<0||previewStart<0)throw Error('Review Android export restrictions');
  html=html.slice(0,exportStart)+html.slice(previewStart);
  const begin=html.indexOf('<select id="capacity">'),finish=html.indexOf('</select>',begin);
  if(begin<0||finish<0)throw Error('Review capacity options');
  html=html.slice(0,begin)+'<select id="capacity"><option value="0">Dynamic (up to 8 MiB encrypted)</option><option value="1">1 MiB</option><option value="4">4 MiB</option><option value="8">8 MiB</option>'+html.slice(finish);
  replace('1–65536','1–8');
  replace("n<=65536,'Capacity must be 0–65536 MiB'", "n<=8,'Capacity must be 0–8 MiB'");
}else{
html=html.slice(0,start)+replacement+html.slice(end);
replace('Encrypted copy prepared for download. Reopen the downloaded file and verify it before removing the previous copy.','Encrypted copy written. Lock and reopen the new file, then verify it before removing the previous copy. The current working session still has unverified changes.');
replace('Plaintext export prepared.','Plaintext export written to selected location.');
}
if(mobile){
  // Remove per-file write controls from generated UI, rather than merely hiding the toolbar.
  replace("button('Preview',()=>run(()=>preview(e))),button('Export',()=>run(()=>exportFile(e)))","button('Preview',()=>run(()=>preview(e)))");
  if(!editor){
  const actionsStart=html.indexOf("li.append(button('Rename',");
  const actionsEnd=html.indexOf("list.append(li)",actionsStart);
  if(actionsStart<0||actionsEnd<0)throw Error('Cannot locate per-file mutation controls');
  html=html.slice(0,actionsStart)+html.slice(actionsEnd);
  }
  replace("busy=false;document.querySelectorAll('button')","busy=false;if(appLockPending){appLockPending=false;lock();if(!document.hidden)document.body.style.visibility=''}document.querySelectorAll('button')");
  if(!editor)replace("function touch(){last=Date.now()}","let appLockPending=false;document.addEventListener('visibilitychange',()=>{if(document.hidden){if(busy)appLockPending=true;else if(base)lock()}});function touch(){last=Date.now()}");
}
fs.mkdirSync(dist,{recursive:true});fs.writeFileSync(path.join(dist,'index.html'),html);
console.log('Prepared AirCrypt '+(editor?'Android editor':mobile?'Android read-only':'desktop')+' UI from the shared vault engine.');
