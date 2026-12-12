'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
test('shared core is unchanged; generated app scripts parse',()=>{
 const root=path.resolve(__dirname,'../..'),original=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const core=s=>s.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
 for(const target of ['android','desktop']){
   execFileSync(process.execPath,[path.join(root,'app/scripts/prepare.cjs')],{env:{...process.env,AIRCRYPT_APP_TARGET:target}});
   const html=fs.readFileSync(path.join(root,'app/dist/index.html'),'utf8');
   assert.equal(core(html),core(original));
   for(const m of html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
   assert.match(html,target==='android'?/Saving and plaintext export are disabled/:/createNew:true/);
   if(target==='android')assert.doesNotMatch(html,/button\('(Rename|Delete|Export)'/);
 }
});
