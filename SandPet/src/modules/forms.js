// forms: the forms the entity can take and how fast each travels. Their inner shape is in skeleton.js, their limbs in limbs.js.
// Two families. Corporeal: creatures with a working body. Incorporeal: blobs of itself with no creature in them, the forms
// it has before it can hold a body (the sigil steps) and the ones it slips back into as it fades.
export const NAMES={ideoform:'Ideoform',orb:'Orb',amoeba:'Amoeba',aurora:'Vapour',veil:'Veil',twin:'Twin',flock:'Murmuration',storm:'Obscurus',fish:'Angelfish',medusa:'Medusa',bat:'Bat',spider:'Spider',platelet:'Platelet'},FORMS=Object.keys(NAMES);
export const INCORP=['orb','amoeba','aurora','veil','twin','flock','storm'],isIncorp=f=>INCORP.includes(f);
export const SPEED={ideoform:.2,orb:.18,amoeba:.12,aurora:.5,veil:.16,twin:.15,flock:.42,storm:.5,fish:.38,medusa:.3,bat:.62,spider:.22,platelet:.25};
export const DOING={ideoform:'hovering',orb:'turning slowly',amoeba:'creeping',aurora:'drifting',veil:'waving like a curtain',twin:'dividing and joining',flock:'wheeling like a flock',storm:'roiling',fish:'swimming',medusa:'kicking upward',bat:'flying',spider:'walking',platelet:'floating'};
// how each form holds its grains: pull (1 = firm), noise (restlessness), orbit (how they circle), white (0..1 paleness), dark (0..1 smoke), mist (extra shedding)
// flex: how far the body bends along its spine, the path its head has just taken (0 = a rigid body)
const F=(pull,noise,orbit,white,dark,mist,flex)=>({pull,noise,orbit,white,dark,mist,flex});
export const FEEL={ideoform:F(1,0,1,0,0,0,0.5),orb:F(1,.1,2.6,.35,0,0,0.3),amoeba:F(.75,.25,.5,.15,0,0,0.6),aurora:F(1,.25,1,.7,0,.5,0),veil:F(.9,.2,.4,.55,0,.3,0.8),twin:F(.8,.2,1.4,.25,0,0,0.4),flock:F(.55,.9,2.4,.3,0,.6,1),storm:F(.5,1.9,3.2,0,.8,1.5,0.6),
 fish:F(1,0,1,0,0,0,1),medusa:F(1,0,1,0,0,0,0.6),bat:F(1,0,1,0,0,0,0.55),spider:F(1,0,1,0,0,0,0.25),platelet:F(1,0,1,0,0,0,0.3)};
// the light-form: any creature held as a blob of light in its shape (g = 0 solid .. 1 light). It swells, loosens, pales and trails mist.
export const ghostly=(feel,g)=>({pull:feel.pull*(1-.55*g),noise:feel.noise+.7*g,orbit:feel.orbit+1.2*g,white:Math.max(feel.white,.85*g),dark:feel.dark*(1-g),mist:feel.mist+1.2*g,swell:1+.45*g,flex:Math.min(1,feel.flex+.3*g)});
