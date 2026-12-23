// ---------------------------------------------------------------- the entity: its own grains, with or without the cube
const EN={push:0,glow:0,sx:-999,sy:-999};
const E={x:0,y:-.35,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,form:'fish',since:.9,step:-1,dwell:0,age:0,goal:[0,-.35,0],kind:'',plan:[],alive:true,fall:0,joy:0,pres:0,inv:0,hang:0,walk:0,strand:.3,odd:0,oddT:0,fade:0,st:null,mood:'content',fed:0,play:0,playT:0,swT:0,limbMode:0};
let eN=0,eP,eV,eR,eU,eD,eRest,vEnt,bEnt,medC=0,batF=0;
const Q=[0,0,0],U4=[0,0,0,0];
// the life record: read it, and work out what happened while the page was closed
const KEY='sandpet.life.v1';let life=null;try{life=readLife(JSON.parse(localStorage.getItem(KEY)||'null'),Date.now())}catch(e){}
if(!life)life=newLife(Date.now());const awayMsg=awayText(life.away);
const saveLife=()=>{try{localStorage.setItem(KEY,JSON.stringify(dumpLife(life,Date.now())))}catch(e){}};
E.alive=life.alive;if(!E.alive)E.fall=1;
const pE=prog(`uniform mat4 uVP,uM;uniform float uPx,uSize,uT,uWhite,uBeat,uHalo,uK,uOrg,uMem;uniform float uFire[9];in vec4 aD,aR;out vec4 vC;
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
void main(){float cl=mod(aR.w,uK);vec3 org=aR.y<uMem?vec3(.62,.86,1.)*.85:mix(vec3(.9,.97,1.),hue(.58+cl*.137),.5)*(1.+1.5*uFire[int(cl)]);
 vec3 c=aR.x<.5?mix(mix(vec3(.78,.95,1.),hue(.5+aR.z*.12),.35),org,uOrg):mix(vec3(.85,.97,1.),vec3(.48,.74,1.)+.06*sin(uT*.5+aR.z*6.),.25+.6*aR.y);
 c=mix(c,vec3(.95,.98,1.),uWhite);c*=1.+.3*uBeat;c=mix(c,vec3(.50,.54,.60),aD.w);
 gl_Position=uVP*uM*vec4(aD.xyz,1.);gl_PointSize=max(1.5,uPx*uSize*(uHalo>.5?3.4:1.)/gl_Position.w);vC=vec4(c,uHalo>.5?.03*(1.-aD.w):1.);}`,
 `in vec4 vC;out vec4 O;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;O=vC.a<.99?vec4(vC.rgb*vC.a*(1.-2.*r),1.):vec4(vC.rgb*(1.05-.8*r),1.);}`);
function makeEntity(n){eN=n;eP=new Float32Array(n*3);eV=new Float32Array(n*3);eR=new Float32Array(n*4);eU=new Float32Array(n*4);eD=new Float32Array(n*4);eRest=new Float32Array(n*2);
 let s=99;const rnd=()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
 for(let i=0;i<n;i++){const k=i*4;eR[k]=rnd()<.42?1:0;eR[k+1]=rnd();eR[k+2]=rnd();eR[k+3]=Math.floor(rnd()*9);
  let x,y,z,l;do{x=rnd()*2-1;y=rnd()*2-1;z=rnd()*2-1;l=x*x+y*y+z*z}while(l>1||l<1e-4);l=Math.sqrt(l);eU[k]=x/l;eU[k+1]=y/l;eU[k+2]=z/l;eU[k+3]=Math.cbrt(rnd());
  const a=rnd()*6.283,r=Math.sqrt(rnd())*.9;eRest[i*2]=Math.cos(a)*r;eRest[i*2+1]=Math.sin(a)*r;
  eP[i*3]=E.alive?E.x+x*.2:eRest[i*2];eP[i*3+1]=E.alive?E.y+y*.2:-1;eP[i*3+2]=E.alive?E.z+z*.2:eRest[i*2+1];eD[k+3]=E.alive?0:1;}
 vEnt=gl.createVertexArray();gl.bindVertexArray(vEnt);bEnt=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bEnt);gl.bufferData(gl.ARRAY_BUFFER,eD,gl.DYNAMIC_DRAW);
 let l=gl.getAttribLocation(pE.p,'aD');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,0,0);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,eR,gl.STATIC_DRAW);l=gl.getAttribLocation(pE.p,'aR');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,0,0);gl.bindVertexArray(null);}
// where grain i belongs in form f at time t, in the entity's own frame (forward +x, up +y). Body grains fill the body; limb grains follow one of L limbs.
// growth: 25 steps in four tiers. A step sets how many grains it holds, its size, its limbs, which forms and limb uses it knows, and how organised its inside is.
const GW=newSwarms(),level=()=>levelOf(life.xp);
function stepGrowth(dt,t,beat){const l=level();if(E.alive&&E.fade<.2)life.xp=Math.min(24.999,life.xp+dt/86400/STEP_DAYS*growthRate(life.needs));
 if(l!==GW.lv){GW.lv=l;Object.assign(GW,growthOf(l,eN));S.limbs=GW.limbs;E.kind='';
  if(l<FORM_AT[E.form]&&E.fade<.2){E.age=99;setForm('ideoform')}if(l<USE_AT[S.limbMode]){S.limbMode=0;limbT=0}syncUI()}
 stepSwarms(GW,dt,t,beat,E.alive,E.mood==='tired'?.35:E.mood==='joyful'?1.8:1);}
// one grain's place in the entity's own frame: a limb grain on its limb, a body grain in its swarm inside the form's body
function shape(f,i,t,L){const k=i*4,s=eR[k+1],sd=eR[k+2];
 if(eR[k]){limbPt(eR[k+3]%L,s,eU[k],eU[k+1],eU[k+2],sd,t,Q);return}
 swarmPt(GW,eR[k+3]%GW.K,s,sd,eU[k],eU[k+1],eU[k+2],eU[k+3],t,U4);bodyPt(f,U4[0],U4[1],U4[2],U4[3],sd,t,medC,Q);}
let limbT=9,limbAutoT=0;
function stepLimbAuto(dt){limbT+=dt;if(S.limbAuto&&E.form==='ideoform'&&E.alive){limbAutoT+=dt;if(limbAutoT>4.5){limbAutoT=0;do S.limbMode=(S.limbMode+1)%LIMB.length;while(GW.lv<USE_AT[S.limbMode]);limbT=0;syncUI()}}E.limbMode=S.limbMode}
const floorY=(x,z)=>-1+(bedY(x,z)+1)*(1-lqMean);
const bedY=(x,z)=>{const i=Math.round((Math.max(-1,Math.min(1,x))+1)/2*(G-1)),j=Math.round((Math.max(-1,Math.min(1,z))+1)/2*(G-1));return -1+h[i+j*G]};
function setForm(f){if(f===E.form)return;E.form=f;E.since=0;limbT=0;for(let i=0;i<eN;i++){const k=i*3,dx=eP[k]-E.x,dy=eP[k+1]-E.y,dz=eP[k+2]-E.z,d=Math.hypot(dx,dy,dz)||1;eV[k]+=dx/d*.9+E.vx*1.5;eV[k+1]+=dy/d*.9+E.vy*1.5;eV[k+2]+=dz/d*.9+E.vz*1.5}}
// its day: a list of steps, each a form fit for the next move (swim, kick up, fly, crawl, hang, rest)
function makePlan(kind){const p=makePlan0(kind).filter(x=>GW.lv>=FORM_AT[x.f]);if(p.length)return p;
 const w=()=>{const x=rr2(-.5,.5),z=rr2(-.5,.5),lo=S.cube?floorY(x,z)+.3:-.4;return[x,rr2(lo,Math.max(lo,.6)),z]};return[{f:'ideoform',g:w,sp:.2,dw:1.5}]}
function makePlan0(kind){const P=(f,g,sp,dw,o)=>Object.assign({f,g,sp,dw:dw||0},o||{}),corner=()=>[Math.random()<.5?-.55:.55,.6,Math.random()<.5?-.55:.55],ceil=()=>[rr2(-.4,.4),.8,rr2(-.4,.4)];
 const sw=()=>[rr2(-.6,.6),rr2(-.8,Math.max(-.7,E.surf-.28)),rr2(-.6,.6)],wk=()=>{const x=rr2(-.6,.6),z=rr2(-.6,.6);return[x,bedY(x,z)+.16,z]};
 if(kind==='aqua')return[P('fish',sw,.38),P('fish',sw,.38),P('medusa',()=>[E.x,E.surf-.1,E.z],.3),P('bat',corner,.62),P('spider',ceil,.22,.6,{inv:1,walk:1}),
  P('spider',()=>[E.x,E.surf+.24,E.z],.13,1.4,{hang:1}),P('platelet',()=>[E.x,E.surf+.03,E.z],.25,4.5,{float:1})];
 if(kind==='full')return[P('fish',sw,.38),P('fish',sw,.38),P('medusa',()=>[E.x,.6,E.z],.3),P('platelet',()=>[E.x,.8,E.z],.2,3.5)];
 if(kind==='terra')return[P('spider',wk,.22,0,{walk:1,ground:1}),P('spider',wk,.22,.4,{walk:1,ground:1}),P('bat',corner,.62),P('spider',ceil,.22,.6,{inv:1,walk:1}),
  P('spider',()=>[E.x,bedY(E.x,E.z)+.3,E.z],.13,1.4,{hang:1}),P('ideoform',()=>[E.x,bedY(E.x,E.z)+.42,E.z],.2,3.5)];
 const fr=()=>[rr2(-.7,.7),rr2(-.5,.6),rr2(-.7,.7)];return[P('ideoform',()=>[0,0,0],.2,3),P('fish',fr,.38),P('fish',fr,.38),P('medusa',()=>[E.x,.6,E.z],.3),P('bat',fr,.62),P('aurora',fr,.6),P('aurora',fr,.6)];}
function nextStep(){E.step=(E.step+1)%E.plan.length;const s=E.plan[E.step];E.st=s;E.goal=s.g();E.dwell=s.dw;E.age=0;setForm(s.f)}
// care: what the owner does for it. Each act moves its needs, gives a little growth and resets the fade clock.
function doCare(what){if(!E.alive){E.pres=Math.min(1,E.pres+.34);return}const fresh=E.joy<.3,c=care(life.needs,what);if(!c)return;if(fresh)life.xp=Math.min(24.999,life.xp+c.xp);
 life.attended=Date.now();life.skip=0;$('skip').value=0;E.joy=Math.max(E.joy,c.joy);note(life,Date.now(),what);
 if(what==='feed'){E.fed=1;for(let k=0;k<GW.K;k++)GW.charge[k]=1}if(what==='play'){E.play=7;E.playT=0;S.rest=false}saveLife();syncUI()}
function attend(){doCare('stroke')}
function stepEntity(dt,energy,beat,hm){const t=T;if(GW.lv!==level()){GW.lv=0;stepGrowth(0,t,0)}const L=S.limbs;E.surf=-1+hm;E.since+=dt;E.age+=dt;E.joy=Math.max(0,E.joy-dt*.5);E.fed=Math.max(0,E.fed-dt*.8);E.play=Math.max(0,E.play-dt);
 // needs drift with what it is doing; they give its mood
 {const resting=E.mood==='tired'||S.rest;driftNeeds(life.needs,dt/3600,!E.alive?'away':resting?'resting':'active');E.mood=E.alive?moodOf(life.needs,E.joy,E.mood):'';if(E.mood==='tired')E.play=0;if(S.rest&&life.needs.rest>.98){S.rest=false;syncUI()}
  if(energy>.25&&S.cube&&E.alive){E.swT+=dt;if(E.swT>2){E.swT=0;care(life.needs,'swirl');E.joy=Math.max(E.joy,.5)}}}
 stepGrowth(dt,t,beat);stepLimbAuto(dt);stepLimbs(dt,L,E.form,E,limbT);const ph=(t*.9)%1;medC=sm(0,.15,ph)*(1-sm(.15,.65,ph));batF=Math.sin(t*11);
 const ft=fadeOf(life,Date.now());E.fade+=Math.max(-dt*.6,Math.min(dt*.35,ft-E.fade));const f=E.fade;
 const restY=S.cube?floorY(0,0)+.05:-1.56;
 if(!E.alive){E.pres=Math.max(0,Math.min(1,E.pres+dt*(energy*.3-.02)));E.x=0;E.y=restY;E.z=0;
  if(E.pres>=.97){E.alive=life.alive=true;life.born=Date.now();attend();E.fade=0;E.pres=0;E.form='ideoform';E.since=.9;E.kind='';E.vy=.3}}
 else if(f>=.999){E.alive=life.alive=false;saveLife()}
 if(E.alive){const kind=!S.cube?'free':lqMean>.5?(E.surf>.8?'full':'aqua'):'terra';let s=E.st;
  if(f>.43){E.st=s={sp:.3};E.inv=E.hang=0;setForm('aurora');E.kind='';if(E.age>5||Math.hypot(E.goal[0]-E.x,E.goal[1]-E.y,E.goal[2]-E.z)<.1){E.goal=[rr2(-.6,.6),rr2(S.cube?bedY(0,0)+.3:-.4,.7),rr2(-.6,.6)];E.age=0}}
  else if(f>.2||!S.life){E.kind='';const odd=f>.2;if(odd){E.oddT-=dt;if(E.oddT<=0){{const ok=FORMS.filter(x=>GW.lv>=FORM_AT[x]);setForm(ok[Math.floor(Math.random()*ok.length)])}E.oddT=rr2(1.5,3)}}
   const fm=E.form,gr=fm==='spider'&&kind==='terra',cl=fm==='spider'&&!gr,fl=fm==='platelet'&&kind==='aqua';E.st=s={sp:SPEED[fm],inv:cl&&S.cube?1:0,walk:fm==='spider'?1:0,ground:gr,float:fl};
   if(E.age>7||Math.hypot(E.goal[0]-E.x,E.goal[1]-E.y,E.goal[2]-E.z)<.08){const x=rr2(-.6,.6),z=rr2(-.6,.6),lo=S.cube?(fm==='fish'&&kind!=='terra'?-.8:bedY(x,z)+.25):-.5,hi=fm==='fish'&&kind==='aqua'?E.surf-.25:.65;E.goal=[x,cl&&S.cube?.8:rr2(lo,Math.max(lo,hi)),z];E.age=0}}
  else if(E.play>0){E.kind='';E.inv=E.hang=0;E.playT-=dt;if(E.playT<=0){const ok=FORMS.filter(x=>GW.lv>=FORM_AT[x]&&x!==E.form&&x!=='aurora');if(ok.length)setForm(ok[Math.floor(Math.random()*ok.length)]);E.playT=1.5}
   // play: a tumble round the middle, a new form every second and a half
   const an=t*1.7,lo=S.cube?(kind==='terra'?bedY(0,0)+.45:-.2):0;E.st=s={sp:.55};E.goal=[Math.cos(an)*.45,Math.min(.6,lo+.2*Math.sin(t*2.3)),Math.sin(an)*.45]}
  else if(E.mood==='tired'||S.rest){E.kind='';E.inv=E.hang=0;const fl=kind==='aqua'&&GW.lv>=FORM_AT.platelet;setForm(fl?'platelet':'ideoform');
   // rest: it floats on the surface where there is one, or settles low, and does nothing until rested
   E.st=s={sp:.12,float:fl};E.goal=[E.goal[0],fl?E.surf+.03:S.cube?(kind==='terra'?bedY(E.x,E.z)+.22:floorY(E.x,E.z)+.25):-.6,E.goal[2]]}
  else if(E.mood==='lonely'){E.kind='';E.inv=E.hang=0;if(GW.lv<FORM_AT[E.form])setForm('ideoform');
   // lonely: it comes to the side of its home nearest the viewer and waits there
   const c=camera().C,cl=Math.hypot(c[0],c[2])||1,lo=S.cube?(kind==='terra'?bedY(0,0)+.4:-.3):-.1;E.st=s={sp:.25};E.goal=[c[0]/cl*.62,Math.min(.55,lo+.2+.06*Math.sin(t*.8)),c[2]/cl*.62]}
  else{if(kind!==E.kind){E.kind=kind;E.plan=makePlan(kind);E.step=-1;nextStep();s=E.st}
   if(s.float)E.goal[1]=E.surf+.03;if(s.ground)E.goal[1]=bedY(E.x,E.z)+.16;
   if(Math.hypot(E.goal[0]-E.x,E.goal[1]-E.y,E.goal[2]-E.z)<.07){E.dwell-=dt*(E.mood==='bored'?3:1);if(E.dwell<=0&&E.age>(E.mood==='bored'?.9:2.4))nextStep()}else if(E.age>14)nextStep();s=E.st}
  E.inv=s.inv?1:0;E.hang+=((s.hang?1:0)-E.hang)*Math.min(1,dt*3);E.strand=Math.max(.03,(.96-E.y)/1.5-.06);
  let dx=E.goal[0]-E.x,dy=E.goal[1]-E.y,dz=E.goal[2]-E.z;const d=Math.hypot(dx,dy,dz)||1,m=E.since;
  let sp=s.sp*Math.min(1,d*6)*(m<.3?2.4:m<1.3?.35:1);if(E.form==='medusa')sp*=.3+2.3*medC;if(E.mood==='bored')sp*=1.5;if(RM)sp*=.6;
  const a=Math.min(1,dt*3);E.vx+=(dx/d*sp-E.vx)*a;E.vy+=(dy/d*sp-E.vy)*a;E.vz+=(dz/d*sp-E.vz)*a;E.x+=E.vx*dt;E.y+=E.vy*dt;E.z+=E.vz*dt;
  const v=Math.hypot(E.vx,E.vz);E.walk+=((s.walk?Math.min(1,v*8):0)-E.walk)*Math.min(1,dt*4);
  if(v>.03){let dy2=Math.atan2(E.vz,E.vx)-E.yaw;dy2=Math.atan2(Math.sin(dy2),Math.cos(dy2));E.yaw+=dy2*Math.min(1,dt*4)}
  const pt=(E.form==='fish'||E.form==='aurora'||E.form==='bat')?Math.max(-.7,Math.min(.7,Math.atan2(E.vy,v+.05)*.7)):0;E.pitch+=(pt-E.pitch)*Math.min(1,dt*3);
  if(S.cube){E.x=Math.max(-.8,Math.min(.8,E.x));E.z=Math.max(-.8,Math.min(.8,E.z));E.y=Math.max(-.9,Math.min(.86,E.y))}}
 const fallT=E.alive?sm(.75,1,f):1;E.fall+=Math.max(-dt*.45,Math.min(dt*.45,fallT-E.fall));
 // grains: a spring to each one's place plus restlessness; loosen the spring to dissolve, tighten it from the heart outward to snap
 const m=E.since,cy=Math.cos(E.yaw),sy=Math.sin(E.yaw),cp=Math.cos(E.pitch),spn=Math.sin(E.pitch),hb=1+(.04+(m<1.6?.14:0)+.12*E.joy+.25*E.fed)*beat*(E.mood==='tired'?.4:1),fk=1-.8*sm(.5,.95,f),odd=sm(.2,.4,f)*(1-sm(.43,.5,f))*.07;
 const nz0=(m<.9?1.5:.1)+1.3*sm(.2,.8,f)+(E.form==='aurora'?.25:0),hx=cy*cp,hy=spn,hz=sy*cp,lim=S.cube?.97:9;
 for(let i=0;i<eN;i++){const k=i*3,k4=i*4,shed=i>=GW.active||E.fall>eR[k4+2]*.98+.01;let gx,gy,gz,kk,nz;
  if(shed){gx=eRest[i*2];gz=eRest[i*2+1];gy=S.cube?floorY(gx,gz)+.012:-1.61+eR[k4+1]*.02;if(!S.cube){gx*=1.3;gz*=1.3}kk=9;nz=0}
  else{shape(E.form,i,t,L);let qx=Q[0],qy=Q[1],qz=Q[2];if(E.inv)qy=-qy;if(odd){qx+=odd*Math.sin(t*.9+eR[k4+2]*50);qy+=odd*Math.cos(t*.8+eR[k4+1]*40)}
   const hs=hb*1.5*GW.scale,dl=Math.hypot(qx,qy,qz);qx*=hs;qy*=hs;qz*=hs;const x1=qx*cp-qy*spn,y1=qx*spn+qy*cp;gx=E.x+x1*cy-qz*sy;gy=E.y+y1;gz=E.z+x1*sy+qz*cy;
   kk=(m<.25?10:m<.9?3:Math.max(3,90*sm(.9+dl*.8,1.3+dl*.8,m)))*fk+1.5;nz=nz0}
  const c=2*Math.sqrt(kk)*.7,px=eP[k],py=eP[k+1],pz=eP[k+2];let axx=(gx-px)*kk-eV[k]*c,ayy=(gy-py)*kk-eV[k+1]*c,azz=(gz-pz)*kk-eV[k+2]*c;
  if(nz){const q=eR[k4+2]*90;axx+=nz*Math.sin(t*2.1+q+py*7);ayy+=nz*Math.sin(t*1.7+q*1.3+pz*7);azz+=nz*Math.cos(t*1.9+q*.7+px*7);
   if(m<.9){const rx=px-E.x,ry=py-E.y,rz=pz-E.z;axx+=(hy*rz-hz*ry)*9;ayy+=(hz*rx-hx*rz)*9;azz+=(hx*ry-hy*rx)*9}}
  eV[k]+=axx*dt;eV[k+1]+=ayy*dt;eV[k+2]+=azz*dt;let x=px+eV[k]*dt,y=py+eV[k+1]*dt,z=pz+eV[k+2]*dt;
  if(x>lim)x=lim;else if(x<-lim)x=-lim;if(z>lim)z=lim;else if(z<-lim)z=-lim;if(S.cube){if(y>.975)y=.975;else if(y<-.99)y=-.99}
  eP[k]=x;eP[k+1]=y;eP[k+2]=z;eD[k4]=x;eD[k4+1]=y;eD[k4+2]=z;eD[k4+3]+=((shed?1:0)-eD[k4+3])*Math.min(1,dt*2.5);}
 EN.push=S.cube&&E.alive?.2*(1-E.fall):0;EN.glow=E.alive?(.22+.2*beat+.5*E.joy+.6*E.fed)*(E.mood==='tired'?.45:1)*(1-.7*E.fall):.3+.7*E.pres;EN.white=Math.max(sm(.36,.5,f),E.mood==='lonely'?.3:0,Math.min(.7,LC[0][15]*9)*(E.form==='aurora'?0:1));
 return[E.x,E.alive?E.y:restY,E.z];}
