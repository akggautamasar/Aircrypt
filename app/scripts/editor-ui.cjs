'use strict';
// These functions are embedded in the generated editor only.
async function editorSave(backup=false,folder=false){
  const limit=8*CHUNK,plan=fit(entries);
  check(plan.total<=limit,'Android preview saves up to 8 MiB including encryption overhead. Use a smaller dynamic vault.');
  check(window.__TAURI__?.core?.invoke,'Android writer unavailable');
  status('Checking original and encrypting new copy…');
  if(old)await verifyStored(old,progress);
  const parts=[];
  let size=0;
  await writeVault(entries,base,old,async part=>{
    size+=part.length;
    check(size<=limit,'Vault exceeds Android limit');
    parts.push(part.slice());
  },progress,capacity);
  check(size===plan.total,'Incomplete encrypted copy');
  const file=new File(parts,'verified.aircrypt',{type:'application/octet-stream'});
  parts.length=0;
  const verified=await readVault(file,base);
  await verifyStored(verified,progress);
  const bytesOut=new Uint8Array(await file.arrayBuffer());
  const encode=bytes=>{
    const chunks=[];
    for(let i=0;i<bytes.length;i+=24576)chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
    return chunks.join('');
  };
  const digest=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',bytesOut)));
  check(!document.hidden&&!appLockPending&&!cancelled,'Save stopped before publication.');
  status(folder?'Choose a local or USB subfolder within 60 seconds. Keep the drive connected until verified.':'Writing a new copy and checking saved bytes…');
  let name;
  try{
    if(folder)folderUntil=Date.now()+60000;
    name=await window.__TAURI__.core.invoke('publish_copy',{encoded:encode(bytesOut),digest,folder});
    if(folder&&name==='cancelled'){status('Folder selection cancelled or timed out. No new copy requested.');return}
    if(folder&&name==='unsupported'){status('Choose a folder on local storage or a mounted USB drive. Cloud and third-party providers are disabled.');return}
    check(typeof name==='string'&&name.startsWith('AirCrypt-')&&!name.includes('/'));
  }catch{
    throw Error(folder?'Save unconfirmed. Keep your original. Check the selected folder for a partial copy and retry with the drive connected.':'Save unconfirmed. Keep the original. Check space and Downloads/AirCrypt before retrying.');
  }finally{
    if(folder){
      if(Date.now()>=folderUntil)appLockPending=true;
      folderUntil=0;
    }
    bytesOut.fill(0);
  }
  if(!backup){
    sessionId++;old=verified;entries=verified.meta;sourceHandle=null;dirty=false;render();
  }
  status((folder?'Verified new copy in the selected folder • ':'Verified new copy in Downloads/AirCrypt/')+name+'. Reopen it before removing older copies.');
}
function installEditorLifecycle(){
  $('folderSave').onclick=()=>run(()=>save(false,true));
  let until=0,timer,received=false;
  const reset=()=>{until=0;received=false;clearTimeout(timer)};
  const expire=()=>{
    reset();
    if(busy){appLockPending=true;cancelled=true}
    else if(base)lock();
  };
  // Android's document picker temporarily hides the activity. Bound this
  // exception to a user-initiated import and conceal the explorer throughout.
  for(const id of ['files','directory']){
    const input=$(id);
    input.addEventListener('click',()=>{
      if(base&&!busy&&navigator.userActivation?.isActive){
        reset();until=Date.now()+60000;
        timer=setTimeout(()=>{if(document.hidden)expire();else reset()},60000);
      }
    });
    input.addEventListener('cancel',reset);
    input.addEventListener('change',event=>{
      if(!base||!until||Date.now()>=until){
        event.stopImmediatePropagation();input.value='';expire();
      }else if(!document.hidden)reset();else received=true;
    },true);
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      document.body.style.visibility='hidden';
      if(Date.now()>=folderUntil&&(!until||Date.now()>=until))expire();
    }else{
      if(folderUntil&&Date.now()>=folderUntil)expire();
      if(until&&Date.now()>=until)expire();else if(received)reset();
      if(!appLockPending)document.body.style.visibility='';
    }
  });
  window.addEventListener('pagehide',expire);
}
module.exports={editorSave,installEditorLifecycle};
