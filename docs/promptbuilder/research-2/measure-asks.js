// PromptBuilder Research 2: measure prompt habits from the Stack S layer (aggregate counts only).
// Usage: node measure-asks.js <repo root with Stack/out/asks-data.js and Prefilter/rules.json>
const path=require('path');const repo=process.argv[2];
global.window={};require(path.join(repo,'Stack/out/asks-data.js'));const A=window.ASKS;
const R=require(path.join(repo,'Prefilter/rules.json'));
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const rx=w=>new RegExp('(^|[^a-z0-9])'+w.replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'[a-z]*')+'(?=$|[^a-z0-9])');
const intents=R.intents.map(i=>({id:i.id,rs:i.words.map(w=>rx(fold(w)))}));
const kinds={},intentC={},byMonth={},lang={hu:0,en:0,mix:0},pill={};
const feats={
 worktree:['worktree','work tree','munkafa'],commit:['commit'],push:['push','feltolt*'],merge:['merge','osszefesul*'],
 night:['night','ejszak*','ejjel','overnight'],tower:['tower','torony','devline','dev night'],
 session:['session','munkamenet','fork','side session'],agent:['agent*','ugynok*','subagent','workflow','ultracode','parallel','parhuzam*'],
 research:['research','kutat*','search the web','web'],review:['review','atnez*','nezd at','audit','red team'],
 plan:['plan','terv*'],html:['html','artifact','page','oldal*'],test:['test*','teszt*','check','ellenoriz*'],
 ask_first:['ask me','kerdezz','confirm','jovahagy*','engedely*'],
 stop:['stop','allj','alljon'],dont:['ne ','dont','do not','never','soha'],
 opera:['opera','browser','bongesz*'],archive:['archive','archival*'],
 model:['opus','sonnet','haiku','fable','effort','model'],
 go:['go [a-z]+'],continue:['folyta*','continue','tovabb'],
 memory:['remember','memory','emlekez*','jegyezd'],
 short:['short','rovid*','tomor*','concise'],
};
const fr=Object.fromEntries(Object.entries(feats).map(([k,ws])=>[k,ws.map(w=>w.includes('[')?new RegExp(w):rx(w))]));
const fc={};let n=0;const lens=[];
for(const a of A.asks){const kind=a[1],date=a[2],text=a[4]||'',pills=a[6]||[];kinds[kind]=(kinds[kind]||0)+1;
 if(kind!=='ask')continue;n++;const t=fold(text);lens.push(text.length);
 let best='other',bh=0;for(const i of intents){const h=i.rs.filter(r=>r.test(t)).length;if(h>bh){bh=h;best=i.id}}intentC[best]=(intentC[best]||0)+1;
 const m=date.slice(0,7);byMonth[m]=byMonth[m]||{};byMonth[m][best]=(byMonth[m][best]||0)+1;
 const acc=/[áéíóöőúüű]/i.test(text);const enw=/\b(the|and|please|with|what|this)\b/i.test(text);lang[acc&&enw?'mix':acc?'hu':'en']++;
 for(const[k,rs]of Object.entries(fr))if(rs.some(r=>r.test(t)))fc[k]=(fc[k]||0)+1;
 for(const p of pills)pill[p]=(pill[p]||0)+1;}
const pct=x=>(100*x/n).toFixed(1)+'%';
console.log(JSON.stringify({total:A.asks.length,kinds,asks:n,generated:A.generated,
 intent:Object.fromEntries(Object.entries(intentC).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,v+' ('+pct(v)+')'])),
 byMonth,lang,features:Object.fromEntries(Object.entries(fc).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,v+' ('+pct(v)+')'])),
 topPillars:Object.entries(pill).sort((a,b)=>b[1]-a[1]).slice(0,12),
 clusters:A.counts.clusters},null,1));
// slash commands
const sl={};for(const a of A.asks)if(a[1]!=='ask'){const c=(a[4]||'').split(/\s/)[0];sl[c]=(sl[c]||0)+1}
console.log('slash',JSON.stringify(Object.entries(sl).sort((a,b)=>b[1]-a[1]).slice(0,25)));
