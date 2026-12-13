'use strict';
const fs=require('node:fs'),{execFileSync}=require('node:child_process');
const dir='preview-package';
const files=fs.readdirSync(dir).filter(n=>n.endsWith('.apk'));
if(!files.length)throw Error('No APK to check');
const editor=process.env.AIRCRYPT_APP_TARGET==='android-editor';
for(const file of files){
 const apk=dir+'/'+file;
 const list=execFileSync('unzip',['-Z1',apk],{encoding:'utf8'}).split('\n');
 const read=name=>execFileSync('unzip',['-p',apk,name],{maxBuffer:512*1024*1024});
 const libs=list.filter(n=>/^lib\/arm64-v8a\/.*\.so$/.test(n));
 const dex=list.filter(n=>/^classes\d*\.dex$/.test(n));
 if(!libs.length||!dex.length)throw Error('Missing ARM64 native library or DEX');
 const native=libs.some(n=>read(n).includes('publish_copy'));
 const plugin=dex.some(n=>read(n).includes('Lcom/aircrypt/editor/CopyPlugin;'));
 const ui=fs.readFileSync('dist/index.html','utf8').includes('ANDROID • EDITOR PREVIEW');
 if([native,plugin,ui].some(enabled=>enabled!==editor))throw Error('Android writer variant mismatch: '+JSON.stringify({native,plugin,ui,editor}));
 console.log('Verified Android build variant',file,{native,plugin,ui});
}
