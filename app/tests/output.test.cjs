'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {nativeOutput}=require('../scripts/native-output.cjs');
test('exclusive creation and partial write handling',async()=>{
  let written=[],closed=0;
  const api={dialog:{save:async()=>'/selected/new.aircrypt'},fs:{open:async(p,opts)=>{
    assert.equal(p,'/selected/new.aircrypt');assert.deepEqual(opts,{write:true,createNew:true,mode:0o600});
    return {write:async b=>{written.push(b[0]);return 1},close:async()=>{closed++}};
  }}};
  assert.equal(await nativeOutput(api,'test.aircrypt',sink=>sink(Uint8Array.of(1,2,3))),null);
  assert.deepEqual(written,[1,2,3]);assert.equal(closed,1);
});
test('cancel and existing path do not invoke producer',async()=>{
  let produced=false;const producer=async()=>{produced=true};
  await assert.rejects(nativeOutput({dialog:{save:async()=>null},fs:{open:async()=>{throw Error('unexpected')}}},'x',producer),/cancelled/);
  await assert.rejects(nativeOutput({dialog:{save:async()=>'/existing'},fs:{open:async()=>{throw Error('exists')}}},'x',producer),/exists/);
  assert.equal(produced,false);
});
test('failed write closes handle and warns about partial file',async()=>{
  let closed=0;const api={dialog:{save:async()=>'/new'},fs:{open:async()=>({write:async()=>0,close:async()=>{closed++}})}};
  await assert.rejects(nativeOutput(api,'x',sink=>sink(Uint8Array.of(1))),/Output may be incomplete/);
  assert.equal(closed,1);
});
