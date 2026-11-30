// The relay's state files (tools/relay-state.js and its users): a corrupt board.json or
// relay-paired.json is set aside, never silently overwritten; writes go through .tmp + rename;
// an unwritable board folder answers an upload with 500 instead of throwing.
// No relay is started: the modules are used directly, in a throwaway temp folder.
const fs=require('fs'),os=require('os'),path=require('path');
const TOOLS=path.join(__dirname,'..','tools');
const S=require(path.join(TOOLS,'relay-state.js'));
const B=require(path.join(TOOLS,'relay-board.js'));
const P=require(path.join(TOOLS,'relay-pair.js'));
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'vrg-relay-state-'));
let pass=0,fail=0;
const t=(n,c)=>{if(c)pass++;else{fail++;console.log('FAIL  '+n);}};
const quiet=()=>{};
const aside=(dir,base)=>fs.readdirSync(dir).filter(n=>n.startsWith(base+'.corrupt-'));

(async()=>{
try{
  // readState / writeState
  const f=path.join(TMP,'a','s.json');
  t('missing file reads as null', S.readState(f,quiet)===null);
  S.writeState(f,{x:1});
  t('writeState creates the folder and the file', JSON.parse(fs.readFileSync(f,'utf8')).x===1);
  t('no .tmp left behind', !fs.existsSync(f+'.tmp'));
  fs.writeFileSync(f,'﻿{"y":2}');
  t('a BOM is tolerated', S.readState(f,quiet).y===2);
  fs.writeFileSync(f,'{"half":');
  let logged='';
  t('a corrupt file reads as null', S.readState(f,m=>{logged=m;})===null);
  t('and is set aside, not left to be overwritten', !fs.existsSync(f)&&aside(path.dirname(f),'s.json').length===1);
  t('the log line names the copy and is ASCII', /felreteve: s\.json\.corrupt-\d{8}-\d{6}/.test(logged)&&/^[\x20-\x7e]*$/.test(logged));
  fs.writeFileSync(f,'5');
  t('valid JSON that is not an object counts as corrupt', S.readState(f,quiet)===null&&aside(path.dirname(f),'s.json').length===2);

  // the board
  const bdir=path.join(TMP,'board');fs.mkdirSync(bdir);
  fs.writeFileSync(path.join(bdir,'board.json'),'{"v":1,"entries":[{"id":');
  const log0=console.log;console.log=quiet;
  let bd;try{bd=B.createBoard({dir:bdir});t('a corrupt board.json starts an empty board', bd.list().length===0);}finally{console.log=log0;}
  t('the corrupt board.json is kept beside it', aside(bdir,'board.json').length===1);

  // an unwritable board folder: the upload is refused with 500, nothing throws
  const blocked=path.join(TMP,'blocked');fs.writeFileSync(blocked,'a file where the board folder should be');
  const bb=B.createBoard({dir:blocked});
  let r;
  try{ r=await bb.receive({on(){},pipe(){}},{name:'x.txt',sha256:'0'.repeat(64),length:1}); }
  catch(e){ r={threw:e.message}; }
  t('an upload into an unwritable board answers 500, does not throw', r&&r.ok===false&&r.status===500);

  // the pairings
  const pf=path.join(TMP,'relay-paired.json');
  fs.writeFileSync(pf,'not json');
  console.log=quiet;
  let pp;try{pp=P.createPairing({file:pf});}finally{console.log=log0;}
  t('a corrupt relay-paired.json is set aside', aside(TMP,'relay-paired.json').length===1);
  t('and a fresh one is written', !!pp.pc().id&&JSON.parse(fs.readFileSync(pf,'utf8')).pc.id===pp.pc().id);
  fs.writeFileSync(pf,'null');
  console.log=quiet;
  try{P.createPairing({file:pf});t('a relay-paired.json holding null no longer crashes the relay', true);}
  catch(e){t('a relay-paired.json holding null no longer crashes the relay: '+e.message,false);}
  finally{console.log=log0;}
}catch(e){fail++;console.log('EXCEPTION '+(e&&e.stack||e));}
finally{ try{fs.rmSync(TMP,{recursive:true,force:true});}catch(_){} }
console.log(fail?fail+' FAILED':'ALL PASS ('+pass+')');
process.exitCode=fail?1:0;
})();
