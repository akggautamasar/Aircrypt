#!/usr/bin/env node
'use strict';
const {openVault,createVault,exportFile,resizeVault}=require('./aircrypt.cjs');
const {startDav}=require('./dav.cjs');
const {selfTest}=require('./selftest.cjs');
const readline=require('node:readline'),{Writable}=require('node:stream');
const usage='AirCrypt native CLI (preview)\nUsage:\n  node native/cli.cjs self-test\n  node native/cli.cjs create SOURCE_DIRECTORY OUTPUT.aircrypt [--keyfile FILE] [--capacity-mib N] [--kdf pbkdf2|argon2id]\n  node native/cli.cjs resize SOURCE.aircrypt NEW_OUTPUT.aircrypt --capacity-mib N [--keyfile FILE] [--kdf pbkdf2|argon2id]\n  node native/cli.cjs migrate SOURCE.aircrypt NEW_OUTPUT.aircrypt --kdf pbkdf2|argon2id [--keyfile FILE]\n  node native/cli.cjs backup|restore SOURCE NEW_OUTPUT [--keyfile FILE]\n  node native/cli.cjs rekey SOURCE NEW_OUTPUT [--keyfile FILE] [--new-keyfile FILE | --remove-keyfile]\n  node native/cli.cjs serve VAULT [--keyfile FILE]\n  node native/cli.cjs list VAULT [--keyfile FILE]\n  node native/cli.cjs verify VAULT [--keyfile FILE]\n  node native/cli.cjs export VAULT ARCHIVE_PATH NEW_OUTPUT --allow-plaintext [--keyfile FILE]';
async function secret(label){if(!process.stdin.isTTY||!process.stderr.isTTY)throw Error('Interactive terminal required for hidden password entry');
  process.stderr.write(label);const silent=new Writable({write(c,e,cb){cb()}});silent.isTTY=true;silent.columns=80;
  const r=readline.createInterface({input:process.stdin,output:silent,terminal:true});try{return await new Promise((resolve,reject)=>{r.on('SIGINT',()=>reject(Error('Cancelled')));r.on('close',()=>reject(Error('Input closed')));r.question('',resolve)})}finally{r.close();process.stderr.write('\n')}}
async function main(){const args=process.argv.slice(2),cmd=args.shift();if(!cmd||cmd==='--help'){console.log(process.argv[0]===process.argv[1]||require('node:sea').isSea()?usage.replaceAll('node native/cli.cjs','aircrypt'):usage);return}if(cmd==='self-test'){if(args.length)throw Error('self-test takes no arguments');await selfTest();return}let newKeyfile,removeKeyfile=false,keyfile,allow=false,position=[],capacity=0,capacitySet=false,kdf;
  while(args.length){const a=args.shift();if(a==='--new-keyfile'||a==='--remove-keyfile'){
    if(cmd!=='rekey'||newKeyfile||removeKeyfile)throw Error('Choose one rekey option');
    if(a==='--remove-keyfile')removeKeyfile=true;
    else {newKeyfile=args.shift();if(!newKeyfile||newKeyfile.startsWith('--'))throw Error('Specify a new keyfile')}
  }else if(a==='--keyfile'){if(!args.length||keyfile)throw Error('Specify one keyfile');keyfile=args.shift()}else if(a==='--capacity-mib'){const n=Number(args.shift());if(!['create','resize'].includes(cmd)||capacitySet||!Number.isInteger(n)||n<0||n>65536)throw Error('Capacity must be 0–65536 MiB (0 is dynamic) for create or resize');capacity=n*1024*1024;capacitySet=true}else if(a==='--kdf'){if(kdf||!['create','resize','migrate'].includes(cmd))throw Error('Unexpected --kdf');kdf=args.shift();if(!['pbkdf2','argon2id'].includes(kdf))throw Error('Choose pbkdf2 or argon2id')}else if(a==='--allow-plaintext')allow=true;else if(a.startsWith('--'))throw Error('Unknown flag '+a);else position.push(a)}
  const n={backup:2,restore:2,rekey:2,create:2,resize:2,migrate:2,serve:1,list:1,verify:1,export:3}[cmd];if(!n||position.length!==n)throw Error(usage);
  if(cmd==='migrate'&&!kdf)throw Error('Migration requires explicit --kdf');
  if(cmd==='resize'&&!capacitySet)throw Error('Resize requires --capacity-mib N (0 for dynamic)');
  if(cmd==='export'&&!allow)throw Error('Export writes plaintext to disk; pass --allow-plaintext to confirm');
  const p=await secret('Vault password: ');
  if(cmd==='create'){if(p!==await secret('Confirm password: '))throw Error('Passwords do not match');createVault(position[0],position[1],p,keyfile,capacity,kdf);console.log('Created and verified new encrypted vault. Keep a separate backup.');return}
  if(['backup','restore','rekey'].includes(cmd)){
    let rotation;
    if(cmd==='rekey'){
      const password=await secret('New password: ');
      if(password!==await secret('Confirm new password: '))throw Error('Passwords do not match');
      rotation={password,keyfile:removeKeyfile?undefined:newKeyfile||keyfile};
    }
    resizeVault(position[0],position[1],p,keyfile,undefined,undefined,rotation);
    console.log('New encrypted copy verified. Earlier copies retain their original credentials.');return
  }
  if(cmd==='resize'){resizeVault(position[0],position[1],p,keyfile,capacity,kdf);console.log('New vault created and fully verified. Original preserved.');return}
  if(cmd==='migrate'){resizeVault(position[0],position[1],p,keyfile,undefined,kdf);console.log('New vault created and fully verified with '+kdf+'. Original preserved.');return}
  const v=openVault(position[0],p,keyfile);
  if(cmd==='serve'){
    let session;
    try{
      session=await startDav(v);
      console.log('Read-only local WebDAV preview. Connect using a compatible WebDAV client.');
      console.log('URL: '+session.url+'\nUsername: '+session.username+'\nSession password: '+session.password);
      console.log('Do not share these credentials. Ctrl+C locks; automatic lock after 5 minutes without authenticated activity.');
      const stop=()=>session.stop();
      process.once('SIGINT',stop);process.once('SIGTERM',stop);
      try{await session.closed}finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop)}
      console.log('Vault locked. Local session ended.');
    }finally{if(session)session.stop();v.close()}
    return
  }
  try{if(cmd==='list'){for(const e of v.entries)console.log(JSON.stringify({path:e.path,directory:e.dir,size:e.size}))}else if(cmd==='verify')console.log('Authenticated '+v.verify()+' plaintext bytes across all file chunks.');else{exportFile(v,position[1],position[2]);console.log('Plaintext file exported to new path.')}}finally{v.close()}
}
main().catch(e=>{console.error('AirCrypt: '+e.message);process.exitCode=1});
