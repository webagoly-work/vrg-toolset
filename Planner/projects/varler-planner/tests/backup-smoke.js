// minimal stubs so the module can be loaded outside a browser
const store = new Map();
global.localStorage = {
  get length(){return store.size;},
  key:i=>[...store.keys()][i],
  getItem:k=>store.has(k)?store.get(k):null,
  setItem:(k,v)=>store.set(k,String(v)),
  removeItem:k=>store.delete(k)
};
global.location = {href:'file:///E:/x.html', reload(){}};
global.navigator = {userAgent:'node'};
const noop=()=>({style:{},appendChild(){},addEventListener(){},remove(){},setAttribute(){},classList:{add(){}}});
global.document = {readyState:'complete', head:noop(), body:noop(),
  getElementById:()=>null, createElement:noop, addEventListener(){}, removeEventListener(){}};
global.window = {};
global.setTimeout = (f)=>0;   // suppress boot retries
global.Blob=function(){}; global.URL={createObjectURL:()=>'',revokeObjectURL(){}};
global.VERSION='1.0.0';

const src = require('fs').readFileSync(require('path').join(__dirname,'..','src','11b-backup.js'),'utf8');
eval(src);
const VBACKUP = global.window.VBACKUP;

// --- seed a library ---
localStorage.setItem('villanyterv_projects_v1', JSON.stringify([
  {id:'pelda', name:'Példa ház', saved:'2026-08-01T10:00:00Z', data:{x:1}},
  {id:'mintafalu', name:'Mintafalu', saved:'2026-08-20T18:30:00Z', data:{x:2}}
]));
localStorage.setItem('villanyterv_lock','1');
localStorage.setItem('unrelated_key','nope');

const A=[]; const t=(n,c)=>A.push((c?'PASS':'FAIL')+'  '+n);

const b = VBACKUP.build();
t('format+version', b.format==='varler-planner-bundle'&&b.bundleVersion===1);
t('app version stamped', b.app==='1.0.0');
t('2 projects indexed', b.counts.projects===2);
t('unrelated key excluded', !('unrelated_key' in b.store));
t('lock key included', 'villanyterv_lock' in b.store);
t('index names', b.index.map(p=>p.name).join('|')==='Példa ház|Mintafalu');

const round = VBACKUP.parse(JSON.stringify(b));
t('parse roundtrip', round.__projects.length===2);
t('checksum ok', round.__checksumOk===true);

const tampered = JSON.parse(JSON.stringify(b));
tampered.store['villanyterv_lock']='0';
t('checksum catches tampering', VBACKUP.parse(JSON.stringify(tampered)).__checksumOk===false);

let threw=0; try{VBACKUP.parse('{"format":"other"}');}catch(e){threw=1;}
t('rejects foreign file', threw===1);
threw=0; try{VBACKUP.parse('not json');}catch(e){threw=1;}
t('rejects broken json', threw===1);
threw=0; try{const f=JSON.parse(JSON.stringify(b));f.bundleVersion=99;VBACKUP.parse(JSON.stringify(f));}catch(e){threw=1;}
t('rejects newer format', threw===1);

// --- merge into a DIFFERENT (fresh-profile) store ---
store.clear();
localStorage.setItem('villanyterv_projects_v1', JSON.stringify([{id:'mintafalu',name:'Mintafalu RÉGI',saved:'2026-01-01'}]));
let r = VBACKUP.apply(round,'merge',['pelda','mintafalu']);
t('merge adds 1 skips 1', r.added===1&&r.skipped===1&&r.replaced===0);
t('merge kept local copy', VBACKUP.projects().find(p=>p.id==='mintafalu').name==='Mintafalu RÉGI');
t('merge brought other keys', localStorage.getItem('villanyterv_lock')==='1');

store.clear();
localStorage.setItem('villanyterv_projects_v1', JSON.stringify([{id:'mintafalu',name:'Mintafalu RÉGI'}]));
r = VBACKUP.apply(round,'overwrite',['pelda','mintafalu']);
t('overwrite replaces 1 adds 1', r.added===1&&r.replaced===1);
t('overwrite took bundle copy', VBACKUP.projects().find(p=>p.id==='mintafalu').name==='Mintafalu');

store.clear();
localStorage.setItem('villanyterv_projects_v1', JSON.stringify([{id:'ghost',name:'Kísértet'}]));
r = VBACKUP.apply(round,'replace',null);
t('replace wipes old', !VBACKUP.projects().some(p=>p.id==='ghost'));
t('replace restores all', VBACKUP.projects().length===2);

store.clear();
localStorage.setItem('villanyterv_projects_v1', JSON.stringify([{id:'ghost',name:'Kísértet'}]));
VBACKUP.apply(round,'replace',['pelda']);
t('selective replace keeps only picked', VBACKUP.projects().length===1&&VBACKUP.projects()[0].id==='pelda');

// the library the Planner really writes: an id→{name,ts,data} map (12-boot.js). Every import writes it back as a map,
// keyed by the same ids — an array made the panel list "0", "1", … and lose every later save.
const LIB='villanyterv_projects_v1', isMap=()=>{const v=JSON.parse(localStorage.getItem(LIB));return !!v&&!Array.isArray(v);};
store.clear();
localStorage.setItem(LIB, JSON.stringify({pa1:{name:'Régi',ts:1,data:{x:0}}}));
r = VBACKUP.apply(round,'merge',null);
t('merge writes a map', isMap() && Object.keys(JSON.parse(localStorage.getItem(LIB))).join()==='pa1,pelda,mintafalu');
t('merge keeps the map ids', VBACKUP.projects().find(p=>p.id==='pa1').name==='Régi');
store.clear();
localStorage.setItem(LIB, JSON.stringify({pa1:{name:'Régi',ts:1}}));
VBACKUP.apply(round,'overwrite',['pelda']);
t('overwrite writes a map', isMap() && VBACKUP.projects().length===2);
store.clear();
VBACKUP.apply(round,'replace',['mintafalu']);
t('selective replace writes a map', isMap() && VBACKUP.projects()[0].id==='mintafalu');
store.clear();
VBACKUP.apply(round,'replace',null);
t('replace turns an array-shaped bundle library into a map', isMap() && VBACKUP.projects().length===2);
const mapBundle=JSON.parse(JSON.stringify(round));mapBundle.store[LIB]=JSON.stringify({pq:{name:'Q',ts:2}});
store.clear();
VBACKUP.apply(mapBundle,'replace',null);
t('replace restores a map library verbatim', localStorage.getItem(LIB)===mapBundle.store[LIB]);
// a write that fails half-way (the quota) leaves the store as it was
store.clear();
localStorage.setItem(LIB, JSON.stringify({keep:{name:'Megmarad',ts:1}}));
localStorage.setItem('villanyterv_lock','old');
const realSet=localStorage.setItem;let n=0;
localStorage.setItem=(k,v)=>{if(++n===2)throw new Error('QuotaExceededError');return realSet(k,v);};
threw=0; try{VBACKUP.apply(round,'replace',null);}catch(e){threw=1;}
localStorage.setItem=realSet;
t('failed replace throws', threw===1);
t('failed replace restores the old store', VBACKUP.projects().length===1 && VBACKUP.projects()[0].id==='keep' && localStorage.getItem('villanyterv_lock')==='old');

// object-map shaped library (defensive path)
store.clear();
localStorage.setItem('villanyterv_projects_v1', JSON.stringify({a:{name:'A'},b:{name:'B'}}));
t('handles id->project map', VBACKUP.projects().length===2);
// missing/empty library
store.clear();
t('empty store safe', VBACKUP.projects().length===0 && VBACKUP.build().counts.projects===0);

// one project as a .vplan.json: the Projektek panel's envelope, which the Inventory's plannerimport.js accepts
store.clear();
localStorage.setItem('villanyterv_projects_v1', JSON.stringify([{id:'p1', name:'Teszt terv', ts:Date.UTC(2026,10,25), data:{building:{name:'Teszt'}, data:{devices:[]}}}]));
const pf = VBACKUP.planFile(VBACKUP.projects()[0]);
t('planFile: format key', pf.format==='varler-planner' && pf.version===1);
t('planFile: name, saved, project', pf.name==='Teszt terv' && pf.saved==='2026-11-25T00:00:00.000Z' && pf.project.building.name==='Teszt');
t('planFile: an odd entry is kept whole', VBACKUP.planFile({name:'X', raw:{building:{}}}).project.building!==undefined);
const inv = require('path').join(__dirname,'..','..','..','..','Inventory','src','core','plannerimport.js');
const done = import(require('url').pathToFileURL(inv).href).then(m => {
  let ok = true; try { m.parsePlan(pf); } catch (e) { ok = false; }
  t('planFile: the Inventory accepts it', ok);
  let refused = false; try { m.parsePlan(VBACKUP.projects()[0].raw); } catch (e) { refused = true; }
  t('a bare library entry (the old file) is refused', refused);
});

done.then(() => {
console.log(A.join('\n'));
console.log('\n'+A.filter(x=>x[0]==='P').length+'/'+A.length+' passed');
});
