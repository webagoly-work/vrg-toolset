// node SandPet/test/run.js : the modules' own tests, plain node, no dependencies. Exit 1 on a failure.
import assert from 'node:assert/strict';
import {sm,clamp} from '../src/modules/util.js';
import {FORMS,NAMES,SPEED,bodyPt} from '../src/modules/forms.js';
import {LIMB,NP,LC,LF,LA,tP,limbTarget,stepLimbs,limbPt,USES} from '../src/modules/limbs.js';
import {MAXLV,FORM_AT,USE_AT,levelOf,tierOf,growthOf,newSwarms,stepSwarms,swarmPt} from '../src/modules/growth.js';
import {NEEDS,newNeeds,driftNeeds,care,moodOf,growthRate,MOOD,CARE} from '../src/modules/needs.js';
import {FORMAT,VERSION,FADE_DAYS,DAY,newLife,fadeOf,stageOf,dumpLife,readLife,awayText,note} from '../src/modules/life.js';
import {build,MODULES} from '../build.js';
import fs from 'node:fs';
let n=0,bad=0;const test=(name,fn)=>{n++;try{fn();console.log('ok   '+name)}catch(e){bad++;console.log('FAIL '+name+'\n     '+String(e.message).split('\n')[0])}};
const fin=a=>a.every(Number.isFinite),T0=1.8e12;

test('util: smoothstep and clamp',()=>{assert.equal(sm(0,1,-1),0);assert.equal(sm(0,1,2),1);assert.equal(sm(0,1,.5),.5);assert.equal(clamp(5,0,1),1)});

test('forms: every form has a name, a speed and a finite, bounded body',()=>{const Q=[0,0,0];
 for(const f of FORMS){assert.ok(NAMES[f]&&SPEED[f]>0,f);for(let i=0;i<400;i++){const a=i*2.4,y=1-2*((i+.5)/400),r=Math.sqrt(1-y*y);bodyPt(f,r*Math.cos(a),y,r*Math.sin(a),(i%10)/9,(i%7)/7,i*.37,(i%5)/4,Q);assert.ok(fin(Q),f);assert.ok(Math.hypot(...Q)<.8,f+' body too big')}}});

test('limbs: ten uses, each with eighteen finite numbers and a name',()=>{assert.equal(LIMB.length,10);for(const m of LIMB){assert.equal(m[2].length,NP);assert.ok(fin(m[2])&&m[0]&&m[1])}assert.equal(USE_AT.length,LIMB.length)});
test('limbs: every form gives every limb a target, for 3 to 9 limbs',()=>{const c={hang:0,strand:.3,walk:1,limbMode:3};
 for(const f of FORMS)for(let L=3;L<=9;L++)for(let j=0;j<L;j++){limbTarget(f,j,L,c);assert.ok(fin(tP)&&tP.length===NP,f+' '+j);assert.ok(tP[0]>0,f+' limb has no length')}
 for(const f of FORMS)if(f!=='ideoform')assert.ok(USES[f],f+' has no limb use name')});
test('limbs: a limb eases to its target without a jump, one limb after another',()=>{const c={hang:0,strand:.3,walk:0,limbMode:0};
 for(let i=0;i<400;i++)stepLimbs(.016,5,'ideoform',c,9);const before=LC[0][0];assert.ok(Math.abs(before-LIMB[0][2][0])<1e-3);
 c.limbMode=6;stepLimbs(.016,5,'ideoform',c,0);assert.ok(Math.abs(LC[0][0]-before)<.03,'first step is small');assert.equal(LC[4][0],before,'the last limb has not started yet');
 for(let i=0;i<400;i++)stepLimbs(.016,5,'ideoform',c,9);assert.ok(Math.abs(LC[4][0]-LIMB[6][2][0])<1e-3,'it arrives')});
test('limbs: frames are unit and square; points are finite; the root is where the form put it',()=>{const c={hang:0,strand:.3,walk:1,limbMode:0},Q=[0,0,0];
 for(const f of FORMS){for(let i=0;i<300;i++)stepLimbs(.016,7,f,c,9);
  for(let j=0;j<7;j++){const o=j*9,d=[LF[o],LF[o+1],LF[o+2]],u=[LF[o+3],LF[o+4],LF[o+5]],v=[LF[o+6],LF[o+7],LF[o+8]];
   assert.ok(Math.abs(Math.hypot(...d)-1)<1e-3&&Math.abs(Math.hypot(...u)-1)<1e-3&&Math.abs(Math.hypot(...v)-1)<1e-3,f);assert.ok(Math.abs(d[0]*u[0]+d[1]*u[1]+d[2]*u[2])<1e-3,f);
   limbPt(j,0,0,0,0,.5,1.3,Q);assert.ok(Math.hypot(Q[0]-LA[j*3],Q[1]-LA[j*3+1],Q[2]-LA[j*3+2])<1e-6,f+' root');limbPt(j,1,.3,.3,.3,.9,2.1,Q);assert.ok(fin(Q)&&Math.hypot(...Q)<2,f+' tip')}}});
test('limbs: the hanging spider turns one limb into a web strand of the asked length',()=>{const c={hang:1,strand:.5,walk:0,limbMode:0};limbTarget('spider',0,6,c);assert.equal(tP[0],.5);assert.ok(tP[1]<.005)});

test('growth: levels, tiers and the unlock tables',()=>{assert.equal(levelOf(0),1);assert.equal(levelOf(-3),1);assert.equal(levelOf(7.9),8);assert.equal(levelOf(99),MAXLV);
 assert.equal(tierOf(1),'Seed');assert.equal(tierOf(3),'Sigil');assert.equal(tierOf(8),'Servitor');assert.equal(tierOf(19),'Egregore');
 for(const f of FORMS)assert.ok(FORM_AT[f]>=1&&FORM_AT[f]<=MAXLV,f);assert.equal(FORM_AT.ideoform,1);assert.equal(USE_AT[0],1,'hair is there from the start')});
test('growth: every step only adds (grains, size, limbs, swarms), within limits',()=>{let p=growthOf(1,8192);assert.equal(p.limbs,3);assert.equal(p.K,1);
 for(let l=2;l<=MAXLV;l++){const g=growthOf(l,8192);for(const k of['active','scale','limbs','K','org','mem'])assert.ok(g[k]>=p[k],k+' shrinks at step '+l);p=g}
 assert.equal(p.active,8192);assert.equal(p.limbs,9);assert.equal(p.K,9);assert.ok(p.scale<=1&&p.org<1&&p.mem<=.3)});
test('swarms: they fire, pass it on, and stay silent when it sleeps',()=>{const W=Object.assign(newSwarms(),growthOf(20,8192));let fired=0;for(let i=0;i<3000;i++)fired+=stepSwarms(W,.016,i*.016,0,true);assert.ok(fired>10,'fired '+fired);
 assert.ok(fin([...W.cc])&&[...W.fire].every(x=>x>=0&&x<=1));const Z=Object.assign(newSwarms(),growthOf(20,8192));let z=0;for(let i=0;i<3000;i++)z+=stepSwarms(Z,.016,i*.016,1,false);assert.equal(z,0)});
test('swarms: a grain stays inside the body; a seed is left alone',()=>{const U=[0,0,0,0],W=Object.assign(newSwarms(),growthOf(25,8192));stepSwarms(W,.016,3,0,true);
 for(let i=0;i<500;i++){swarmPt(W,i%W.K,(i%10)/10,(i%7)/7,.6,.0,.8,(i%9)/8,i*.1,U);assert.ok(fin(U)&&U[3]<=1+1e-9);assert.ok(Math.abs(Math.hypot(U[0],U[1],U[2])-1)<1e-6)}
 const S=Object.assign(newSwarms(),growthOf(1,8192));swarmPt(S,0,.5,.5,0,1,0,.4,0,U);assert.deepEqual(U,[0,1,0,.4])});

test('needs: they stay in 0..1 and drift the right way',()=>{const a=newNeeds();driftNeeds(a,1000,'active');for(const k of NEEDS)assert.equal(a[k],0);
 const b=newNeeds();b.rest=0;driftNeeds(b,1,'resting');assert.equal(b.rest,1);const c={attention:1,rest:.2,curiosity:1};driftNeeds(c,.5,'away');assert.ok(c.rest>.2&&c.attention<1&&c.curiosity<1)});
test('needs: care fills, never past full; an unknown act does nothing',()=>{const n={attention:.9,rest:.5,curiosity:.1};assert.ok(care(n,'stroke'));assert.equal(n.attention,1);care(n,'play');assert.ok(n.curiosity>.5&&n.rest<.5);
 const m={...n};assert.equal(care(n,'kick'),null);assert.deepEqual(n,m);for(const k in CARE)assert.ok(CARE[k].xp>0&&CARE[k].xp<.1,k)});
test('needs: mood order, and tired holds until rested',()=>{assert.equal(moodOf({attention:1,rest:1,curiosity:1},0),'content');assert.equal(moodOf({attention:1,rest:1,curiosity:1},1),'joyful');
 assert.equal(moodOf({attention:.1,rest:1,curiosity:.1},1),'lonely');assert.equal(moodOf({attention:1,rest:1,curiosity:.1},0),'bored');assert.equal(moodOf({attention:0,rest:.1,curiosity:0},1),'tired');
 assert.equal(moodOf({attention:1,rest:.5,curiosity:1},0,'tired'),'tired');assert.equal(moodOf({attention:1,rest:.9,curiosity:1},0,'tired'),'content');
 for(const m of['tired','lonely','bored','joyful','content'])assert.ok(MOOD[m]);assert.equal(growthRate({attention:0,rest:0,curiosity:0}),.5);assert.equal(growthRate({attention:1,rest:1,curiosity:1}),1)});

test('life: the fade clock and its stages',()=>{const l=newLife(T0);assert.equal(fadeOf(l,T0),0);assert.equal(fadeOf(l,T0+7*DAY),.5);assert.equal(fadeOf(l,T0+99*DAY),1);l.skip=FADE_DAYS;assert.equal(fadeOf(l,T0),1);
 assert.equal(stageOf(0),'Corporeal');assert.equal(stageOf(.3),'Irrational');assert.equal(stageOf(.5),'Incorporeal');assert.equal(stageOf(.9),'Falling apart')});
test('life: the saved record opens with format and version and round-trips',()=>{const l=newLife(T0);l.xp=11.5;l.needs.rest=.25;note(l,T0,'feed');const o=JSON.parse(JSON.stringify(dumpLife(l,T0)));
 assert.deepEqual(Object.keys(o).slice(0,2),['format','version']);assert.equal(o.format,FORMAT);assert.equal(o.version,VERSION);
 const r=readLife(o,T0);assert.equal(r.xp,11.5);assert.equal(r.needs.rest,.25);assert.equal(r.diary.length,1);assert.equal(r.away,null);assert.equal(r.skip,0,'the preview slider is never saved')});
test('life: an unknown format or version is refused; version 1 is still read',()=>{assert.equal(readLife(null,T0),null);assert.equal(readLife({format:'other',version:2,born:1},T0),null);assert.equal(readLife({format:FORMAT,version:3,born:1},T0),null);
 const r=readLife({format:FORMAT,version:1,born:T0,attended:T0,alive:true,xp:4,seen:T0},T0);assert.equal(r.xp,4);assert.deepEqual(r.needs,newNeeds())});
test('life: bad numbers in a record are clamped, not trusted',()=>{const r=readLife({format:FORMAT,version:2,born:T0,attended:T0,xp:1e9,needs:{attention:7,rest:-2,curiosity:'x'},diary:'no'},T0);
 assert.ok(r.xp<MAXLV);assert.equal(r.needs.attention,1);assert.equal(r.needs.rest,0);assert.equal(r.needs.curiosity,newNeeds().curiosity);assert.deepEqual(r.diary,[])});
test('life: a day away grows it about a step, rests it, and says so without blame',()=>{const l=newLife(T0);l.xp=5.5;l.needs.rest=.1;const r=readLife(dumpLife(l,T0),T0+DAY);
 assert.ok(r.xp>6.1&&r.xp<6.5,'xp '+r.xp);assert.equal(r.needs.rest,1);assert.ok(r.needs.attention<.8);assert.equal(r.away.before.level,6);assert.equal(r.away.after.level,7);const t=awayText(r.away);assert.match(t,/24 hours/);assert.match(t,/grew to step 7/);assert.doesNotMatch(t,/neglect|sorry|fault|forgot/i)});
test('life: growth stops once it starts to fade; a long absence dissolves it but keeps its level',()=>{const l=newLife(T0);l.xp=5;const a=readLife(dumpLife(l,T0),T0+7*DAY),b=readLife(dumpLife(l,T0),T0+10*DAY);
 assert.ok(a.xp<=5+2.81&&Math.abs(a.xp-b.xp)<1e-9);assert.ok(a.alive);assert.match(awayText(a.away),/vapour/);
 const c=readLife(dumpLife(l,T0),T0+15*DAY);assert.equal(c.alive,false);assert.ok(c.xp>=5);assert.match(awayText(c.away),/wake/);
 const d=readLife(dumpLife(c,T0+15*DAY),T0+40*DAY);assert.equal(d.alive,false);assert.match(awayText(d.away),/slept/)});
test('life: the diary keeps the last twenty notes',()=>{const l=newLife(T0);for(let i=0;i<50;i++)note(l,T0+i,'stroke');assert.equal(l.diary.length,20);assert.equal(l.diary[19].t,T0+49)});

test('build: every module is in the page once, with no import or export left, and the page is current',()=>{const html=build(),js=html.slice(html.indexOf('<script>')+8,html.indexOf('</script>'));
 for(const m of MODULES)assert.equal(js.split('// ==== module '+m+'\n').length,2,m);assert.doesNotMatch(js,/^\s*(import|export)\s/m);assert.ok(!html.includes('/*SCRIPT*/'));
 assert.doesNotMatch(html,/https?:\/\/(?!www\.w3\.org)/,'the page must reach for nothing outside itself');
 assert.equal(fs.readFileSync(new URL('../sand-pet.html',import.meta.url),'utf8'),html,'sand-pet.html is stale: run node SandPet/build.js')});

console.log('\n'+(n-bad)+'/'+n+' passed');process.exit(bad?1:0);
