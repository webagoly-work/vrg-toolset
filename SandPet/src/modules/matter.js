// matter: what the bed in the cube is made of. One record of qualities, each 0..1, and derive() turns it into the numbers
// the bed engine and the grain shader use. The qualities act on each other: moisture makes grains cling (most at half wet,
// where water bridges hold them; soaked, it lubricates instead), a crust holds until it is broken and then gives way,
// thick fluid drags. A new consistency is a new record, never new engine code. docs/sand-pet/MATTER.md maps the whole field.
export const FIELDS=[
 // key, name, group, default, what it does
 ['grain','Grain size','grain',.5,'from powder to pebbles'],
 ['spread','Mixed sizes','grain',.25,'all grains alike, or fine and coarse together'],
 ['friction','Friction','grain',.4,'how steep a slope it holds: glass beads to sharp gravel'],
 ['cohesion','Cling','grain',0,'grains hold to each other: it stands in walls and breaks in lumps'],
 ['clump','Clumps','grain',0,'grains gather into clods'],
 ['crust','Crust','grain',0,'a dry skin that holds until it is broken, then gives way at once'],
 ['wet','Moisture','between',0,'dry, damp (it clings most), soaked (it slides)'],
 ['loosen','Loosens when shaken','between',.5,'how readily shaking or stirring turns it to fluid'],
 ['settle','Stays loose','between',.7,'how long it goes on flowing after it was disturbed'],
 ['dust','Dust','between',0,'moving grains are thrown up and hang'],
 ['viscosity','Thickness','fluid',0,'water to honey'],
 ['slosh','Slosh','fluid',.5,'how long a wave goes on'],
 ['gravity','Weight','world',.5,'none to twice the usual'],
 ['alive','Restless','world',0,'it never quite lies still'],
 ['terrace','Terraces','world',0,'heights come in steps, as layers or blocks']];
export const KEYS=FIELDS.map(f=>f[0]);
export const GROUPS={grain:'The grains',between:'Between grain and fluid',fluid:'The fluid',world:'The world'};
const BASE=Object.fromEntries(FIELDS.map(f=>[f[0],f[3]]));
const M=(name,o,tint,tintF)=>({name,...BASE,...o,tint:tint||[.80,.84,.92],tintF:tintF||[.5,.78,.95]});
export const PRESETS={
 sand:M('Fine sand',{}),
 dust:M('Dust',{grain:.08,spread:.1,friction:.3,cohesion:.12,dust:.9,settle:.9,gravity:.4},[.78,.74,.68]),
 ash:M('Ash',{grain:.12,friction:.55,cohesion:.2,dust:.6,settle:.85,gravity:.3},[.52,.52,.55]),
 gravel:M('Gravel',{grain:1,spread:.8,friction:.75,loosen:.25,settle:.3},[.60,.62,.66]),
 beads:M('Glass beads',{grain:.6,spread:0,friction:.05,loosen:.7,settle:.9},[.75,.92,.98]),
 dirt:M('Rough dirt',{grain:.65,spread:1,friction:.6,cohesion:.45,clump:.8,wet:.25,loosen:.3},[.50,.38,.28]),
 damp:M('Damp sand',{friction:.5,cohesion:.6,wet:.45,clump:.3,loosen:.3,settle:.4},[.66,.58,.44]),
 mud:M('Wet mud',{grain:.3,friction:.3,cohesion:.5,wet:.8,clump:.25,viscosity:.75,slosh:.1,loosen:.8,settle:.85},[.40,.30,.22],[.42,.34,.26]),
 clay:M('Clay',{grain:.15,friction:.5,cohesion:1,wet:.5,loosen:.1,settle:.2,viscosity:.9},[.72,.48,.36],[.62,.44,.34]),
 dried:M('Overdried land',{grain:.35,friction:.6,cohesion:.5,crust:1,clump:.9,loosen:.15,settle:.25,dust:.5,terrace:.35},[.74,.62,.46]),
 quick:M('Quicksand',{grain:.3,friction:.35,wet:.95,loosen:1,settle:1,viscosity:.5,slosh:.2},[.70,.62,.48],[.62,.56,.44]),
 snow:M('Snow',{grain:.35,spread:.5,friction:.7,cohesion:.7,wet:.4,clump:.4,gravity:.35,dust:.4,settle:.3},[.94,.96,1],[.7,.86,.98]),
 honey:M('Honey',{grain:.4,friction:.3,viscosity:1,slosh:0,loosen:.7,settle:.9},[.86,.66,.28],[.92,.66,.16]),
 oil:M('Oil',{friction:.2,viscosity:.45,slosh:.35,loosen:.7},[.34,.32,.30],[.24,.22,.20]),
 // consistencies no real matter has
 voxel:M('Block sand',{grain:.9,spread:0,friction:.9,cohesion:.3,terrace:1,loosen:.3,settle:.3},[.62,.86,.70]),
 moon:M('Moon dust',{grain:.1,friction:.7,cohesion:.3,gravity:.12,dust:1,settle:1,slosh:.95},[.80,.80,.84]),
 living:M('Living sand',{friction:.3,alive:1,loosen:.8,settle:.9,slosh:.8,dust:.2},[.72,.90,.84],[.4,.9,.8]),
 jelly:M('Jelly',{grain:.5,spread:0,friction:.2,cohesion:.8,wet:.5,viscosity:.6,slosh:1,loosen:.9,settle:.6,alive:.15},[.92,.56,.74],[.94,.5,.72])};
export const newMatter=(id)=>({...PRESETS[id||'sand'],tint:[...PRESETS[id||'sand'].tint],tintF:[...PRESETS[id||'sand'].tintF]});
const c01=x=>x<0?0:x>1?1:+x||0,ss=(a,b,x)=>{x=c01((x-a)/(b-a));return x*x*(3-2*x)};
// the engine's numbers. With the default record these are exactly the constants the bed was first written with.
export function derive(m){const bridge=4*m.wet*(1-m.wet),soak=ss(.6,1,m.wet);return{
 mu:(.1+1.25*m.friction)*(1-.6*soak),                              // slope it holds once moving
 yield:1.6*m.cohesion*(.25+.75*bridge)+1.3*m.crust*(1-m.wet),      // what it holds on top of that while at rest
 brk:.3+.7*m.crust,                                                // how much of that hold is lost once it moves
 carry:.985+.014*m.slosh-.2*m.viscosity*m.viscosity,               // how much of the fluid's speed lives to the next step
 drag:.85*m.viscosity,                                             // how much slower the fluid answers a slope
 g:2*m.gravity,loosen:2*m.loosen*(1-.6*m.cohesion*(1-soak)),decay:.985+(m.settle-.7)*(m.settle>.7?.04:.05),alive:m.alive,
 size:.35+1.3*m.grain,spread:m.spread,clump:m.clump,terrace:m.terrace,dust:m.dust*(1-.8*soak),tint:m.tint,tintF:m.tintF}}
// one consistency between two
export function mixMatter(a,b,t){const o={name:t<.5?a.name:b.name,tint:[0,0,0],tintF:[0,0,0]};for(const k of KEYS)o[k]=a[k]+(b[k]-a[k])*t;for(let i=0;i<3;i++){o.tint[i]=a.tint[i]+(b.tint[i]-a.tint[i])*t;o.tintF[i]=a.tintF[i]+(b.tintF[i]-a.tintF[i])*t}return o}
// in words, for the status line
export function describe(m){const d=derive(m),w=[];w.push(m.grain<.2?'powdery':m.grain>.75?'coarse':'fine');if(d.yield>.9)w.push(m.crust>.5?'crusted':'firm');else if(d.yield>.3)w.push('clinging');else w.push('loose');
 w.push(m.wet<.15?'dry':m.wet<.65?'damp':'soaked');if(m.viscosity>.6)w.push('thick');if(m.gravity<.25)w.push('nearly weightless');if(m.alive>.4)w.push('restless');return w.join(', ')}
// a record that can be saved and shared; a reader refuses what it does not know
export const packMatter=m=>({format:'vrg-sandpet-matter',version:1,name:m.name,...Object.fromEntries(KEYS.map(k=>[k,Math.round(m[k]*1000)/1000])),tint:m.tint.map(x=>Math.round(x*1000)/1000),tintF:m.tintF.map(x=>Math.round(x*1000)/1000)});
export function readMatter(o){if(!o||o.format!=='vrg-sandpet-matter'||o.version!==1)return null;const m=newMatter('sand');m.name=String(o.name||'Mine').slice(0,40);for(const k of KEYS)if(k in o)m[k]=c01(o[k]);
 for(const t of['tint','tintF'])if(Array.isArray(o[t])&&o[t].length===3)m[t]=o[t].map(c01);return m}
