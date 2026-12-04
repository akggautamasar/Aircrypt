const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const core=html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const ui=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
new vm.Script(ui); // syntax validation only
const ctx=vm.createContext({crypto:webcrypto,TextEncoder,TextDecoder,Blob,Uint8Array,DataView,BigInt,console});
vm.runInContext(core,ctx);
(async()=>{
  console.log(await vm.runInContext('selfTest()',ctx));
  const result=await vm.runInContext(`(async()=>{
    const k=await credential('long passphrase',new Blob(['keyfile']));
    const parts=[];
    await writeVault([{path:'empty.txt',dir:false,size:0,blob:new Blob([])},{path:'folder',dir:true,size:0}],k,null,async b=>parts.push(b));
    const v=new Blob(parts);
    const opened=await readVault(v,k);
    check(opened.meta.length===2);
    for (const wrong of [await credential('long passphrase',null),await credential('long passphrase',new Blob(['different']))]) {
      let rejected=false;try{await readVault(v,wrong)}catch{rejected=true}check(rejected);
    }
    let truncated=false;try{await readVault(v.slice(0,-1),k)}catch{truncated=true}check(truncated);
    const fixedParts=[];await writeVault([{path:'a',dir:false,size:3,blob:new Blob(['abc'])}],k,null,async b=>fixedParts.push(b),2*CHUNK);const fixed=new Blob(fixedParts);check(fixed.size===2*CHUNK);const fv=await readVault(fixed,k);check(fv.capacity===2*CHUNK);await verifyStored(fv);const bad=new Uint8Array(await fixed.slice(-1).arrayBuffer());bad[0]^=1;const fvBad=await readVault(new Blob([fixed.slice(0,-1),bad]),k);let paddingRejected=false;try{await verifyStored(fvBad)}catch{paddingRejected=true}check(paddingRejected);check([...paddingRecords(CHUNK+17)].reduce((a,b)=>a+b,0)===CHUNK+17);check(!validPath('../bad')&&!validPath('x/../bad')&&!validPath('/absolute'));
    return true;
  })()`,ctx);
  assert.equal(result,true);console.log('PASS: keyfile, empty file, truncation and path checks');
})().catch(e=>{console.error(e);process.exitCode=1});
