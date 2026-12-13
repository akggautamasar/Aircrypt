'use strict';
// Run only in the isolated Android editor build checkout.
const fs=require('node:fs'),path=require('node:path');
if(process.env.AIRCRYPT_APP_TARGET!=='android-editor')throw Error('Editor build only');
const root=path.resolve(__dirname,'../src-tauri'),config=path.join(root,'tauri.conf.json');
if(process.argv[2]==='configure'){
 const c=JSON.parse(fs.readFileSync(config,'utf8'));
 c.identifier='com.aircrypt.editor';
 c.productName='AirCrypt Editor';
 c.bundle.android.minSdkVersion=29;
 fs.writeFileSync(config,JSON.stringify(c,null,2));
}else if(process.argv[2]==='install'){
 const dir=path.join(root,'gen/android/app/src/main/java/com/aircrypt/editor');
 if(!fs.existsSync(path.join(root,'gen/android/app/src/main/AndroidManifest.xml')))throw Error('Initialize Android first');
 fs.mkdirSync(dir,{recursive:true});
 fs.copyFileSync(path.resolve(__dirname,'../android/CopyPlugin.kt'),path.join(dir,'CopyPlugin.kt'));
}else throw Error('Expected configure or install');
