'use strict';
// This function is also embedded in the offline desktop UI. No path is accepted
// from archive content. The dialog grants scope to the user-selected path.
async function nativeOutput(api, name, producer) {
  if (!api?.dialog?.save || !api?.fs?.open) throw Error('Native save unavailable in this app build.');
  const path = await api.dialog.save({defaultPath:name});
  if (!path) throw Error('Save cancelled');
  // Atomic exclusive create: never truncate an existing file, symlink or source.
  const file = await api.fs.open(path,{write:true,createNew:true,mode:0o600});
  try {
    await producer(async bytes=>{
      let offset=0;
      while(offset<bytes.length) {
        const n=await file.write(bytes.subarray(offset));
        if(!Number.isSafeInteger(n)||n<=0||n>bytes.length-offset) throw Error('Incomplete write');
        offset+=n;
      }
    });
    await file.close();
  } catch(e) {
    try { await file.close(); } catch {}
    throw Error('Output may be incomplete. Keep the original vault; inspect or remove the new partial file. '+(e.message||String(e)));
  }
  return null; // UI requires reopening and verifying, never claims verified.
}
module.exports={nativeOutput};
