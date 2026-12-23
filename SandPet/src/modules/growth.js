// growth: 25 steps in four tiers. A step sets how many grains are awake, the size, the limbs, which forms and limb uses it knows,
// and how organised its inside is (the inner swarms).
export const MAXLV=25,TIERS=[[1,'Seed'],[3,'Sigil'],[8,'Servitor'],[19,'Egregore']];
export const FORM_AT={ideoform:1,aurora:4,fish:8,medusa:10,bat:12,spider:14,platelet:16};
export const USE_AT=[1,3,3,5,7,6,7,6,4,4];   // by the order of limbs.js LIMB
export const levelOf=xp=>Math.max(1,Math.min(MAXLV,1+Math.floor(xp||0)));
export const tierOf=l=>{let n=TIERS[0][1];for(const t of TIERS)if(l>=t[0])n=t[1];return n};
export const growthOf=(l,bodyN)=>({K:l<3?1:l<5?2:l<8?3:l<12?4:l<16?5:l<19?6:l<22?7:l<24?8:9,org:l<3?0:Math.min(.9,.35+.03*(l-3)),mem:l<5?0:Math.min(.3,.1+.012*(l-5)),ring:l>=19?1:0,
 scale:.5+.5*Math.min(1,(l-1)/11),active:Math.round(bodyN*(.12+.88*Math.pow((l-1)/24,.8))),limbs:3+Math.floor((l-1)/4)});
export const newSwarms=()=>({lv:0,K:1,org:0,mem:0,ring:0,scale:1,active:0,limbs:3,cc:new Float32Array(27),rad:new Float32Array(9),fire:new Float32Array(9),charge:new Float32Array(9)});
// the inner swarms: each drifts inside the body, charges up, fires, and nudges two others to fire (an excitable net). Returns how many fired.
export function stepSwarms(W,dt,t,beat,alive,rate){let n=0;
 for(let c=0;c<W.K;c++){const o=c*3,sp=W.K>1?.5:0;W.cc[o]=sp*Math.sin(t*.31+c*2.1);W.cc[o+1]=sp*.8*Math.sin(t*.27+c*1.3+1);W.cc[o+2]=sp*Math.cos(t*.23+c*2.9);
  W.rad[c]=(W.K<3?.5:.3+.1*((c*37)%5)/4);W.fire[c]=Math.max(0,W.fire[c]-dt*2.2);W.charge[c]+=dt*(.12+.05*c+.25*beat)*(alive?(rate==null?1:rate):0);
  if(W.charge[c]>=1){W.charge[c]=0;W.fire[c]=1;n++;if(W.K>1){W.charge[(c+1)%W.K]+=.3;W.charge[(c+3)%W.K]+=.18}}}return n}
// move a body grain from "anywhere in the body" toward its swarm (or onto the membrane). In and out: a unit direction and a radius.
export function swarmPt(W,c,s,sd,ux,uy,uz,r,t,U){
 if(W.org>0){if(s<W.mem)r=.9+.1*r;else{const o=c*3,rad=W.rad[c]*(1+.3*W.fire[c]);let bx=ux*r*rad,by=uy*r*rad,bz=uz*r*rad;
   if(W.ring&&sd<.3){const an=sd*21+t*(1.2+c*.25),q=rad*1.25;bx=Math.cos(an)*q;by=Math.sin(an)*q*Math.cos(c*1.3);bz=Math.sin(an)*q*Math.sin(c*1.3)}
   const g=W.org,px=ux*r+(W.cc[o]+bx-ux*r)*g,py=uy*r+(W.cc[o+1]+by-uy*r)*g,pz=uz*r+(W.cc[o+2]+bz-uz*r)*g,pl=Math.hypot(px,py,pz)||1e-4;r=Math.min(1,pl);ux=px/pl;uy=py/pl;uz=pz/pl}}
 U[0]=ux;U[1]=uy;U[2]=uz;U[3]=r;}
