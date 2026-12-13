'use strict';
// Inventory of the portable HTML. The user's system browser and Node runtime
// are external, and the Tauri application needs a separate native inventory.
const fs=require('node:fs'),crypto=require('node:crypto');
const html=fs.readFileSync('Open-AirCrypt.html','utf8');
const worker=html.split('<script type="text/plain" id="argon-worker">')[1];
const start=worker.indexOf('/*!'),end=worker.indexOf('\nself.onmessage=');
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const hash=digest(worker.slice(start,end));
if(hash!=='dcec617a2e1b700fa132d1583a186cb70611113395e869f2dd6cc82b415d3094')throw Error('Review embedded dependency change');
const hashes=content=>[{alg:'SHA-256',content}];
const sbom={bomFormat:'CycloneDX',specVersion:'1.5',version:1,
 metadata:{component:{type:'application',name:'AirCrypt portable HTML',version:'0.7.0-preview',hashes:hashes(digest(html))}},
 components:[{type:'library',name:'hash-wasm',version:'4.12.0',purl:'pkg:npm/hash-wasm@4.12.0',licenses:[{license:{id:'MIT'}}],hashes:hashes(hash)}]};
fs.writeFileSync('browser.cdx.json',JSON.stringify(sbom,null,2)+'\n');
