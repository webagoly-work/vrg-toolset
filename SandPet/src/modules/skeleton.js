import {sm} from './util.js';
import {LC,limbPt} from './limbs.js';
// skeleton: the invisible inside of the entity. Points joined by bones; every bone has two radii and a weight.
// Nothing here is drawn. The grains are free: field.js lets them gather, hover and orbit round these bones, so the
// skeleton's weights give the body its rough shape and the grains give it its surface.
// kind: 0 body, 1 limb, 2+c the inner swarm c.
export const MAXB=320,SEG=10,TRAIL=9;
export const newSkeleton=()=>({n:0,sig:'',a:new Float32Array(MAXB*3),b:new Float32Array(MAXB*3),ra:new Float32Array(MAXB),rb:new Float32Array(MAXB),w:new Float32Array(MAXB),kind:new Uint8Array(MAXB),
 va:new Float32Array(MAXB*3),vb:new Float32Array(MAXB*3)});
// a bone's weight: about the room it offers to grains (its length and girth, with a little skin). gain says how strongly it pulls for its size.
export function addBone(K,ax,ay,az,bx,by,bz,ra,rb,kind,gain){const i=K.n;if(i>=MAXB)return;const o=i*3;K.a[o]=ax;K.a[o+1]=ay;K.a[o+2]=az;K.b[o]=bx;K.b[o+1]=by;K.b[o+2]=bz;K.ra[i]=ra;K.rb[i]=rb;K.kind[i]=kind;
 const len=Math.hypot(bx-ax,by-ay,bz-az),g=(ra+rb)/2+.012;K.w[i]=(gain==null?1:gain)*(len+ra+rb)*g*g;K.n=i+1}
// where the inner swarms sit in each form's body: a centre and a size along each axis
const CORE={fish:[0,0,0,.11,.12,.03],medusa:[0,.05,0,.11,.05,.11],bat:[0,0,0,.06,.03,.03],spider:[-.09,0,0,.05,.05,.05],platelet:[0,0,0,.11,.015,.11],aurora:[-.1,0,0,.1,.03,.03],ideoform:[0,0,0,.06,.06,.06]};
const P=[0,0,0],P2=[0,0,0],P3=[0,0,0],R0=[0,0,0];
function bodyBones(K,f,t,medC){const A=(ax,ay,az,bx,by,bz,ra,rb)=>addBone(K,ax,ay,az,bx,by,bz,ra,rb==null?ra:rb,0,1);
 switch(f){
 case'fish':{const sw=x=>Math.sin(t*5.5-x*9)*.035*(.25-x)/.45;A(.17,0,sw(.17),.02,0,sw(.02),.035,.045);A(.02,0,sw(.02),-.15,0,sw(-.15),.045,.03);
  for(const[x,h]of[[.1,.11],[.01,.17],[-.08,.12]]){A(x,-h,sw(x),x,0,sw(x),.03,.042);A(x,0,sw(x),x,h,sw(x),.042,.03)}break}
 case'medusa':{const R=.2*(1-.25*medC),H=.15*(1+.25*medC);for(let i=0;i<8;i++){const a=i*.7854,c=Math.cos(a),s=Math.sin(a),a2=a+.7854,c2=Math.cos(a2),s2=Math.sin(a2);
   A(0,H-.02,0,c*R*.72,H*.74-.02,s*R*.72,.04,.032);A(c*R*.72,H*.74-.02,s*R*.72,c*R,-.02,s*R,.032,.024);A(c*R,-.02,s*R,c2*R,-.02,s2*R,.024)}break}
 case'bat':A(-.1,-.01,0,.05,0,0,.03,.046);A(.05,0,0,.12,.025,0,.046,.036);A(.12,.05,.022,.135,.1,.034,.014,.005);A(.12,.05,-.022,.135,.1,-.034,.014,.005);A(-.1,-.01,0,-.15,-.03,0,.022,.01);break;
 case'spider':A(-.13,0,0,-.06,0,0,.075,.085);A(.03,0,0,.07,0,0,.052,.046);break;
 case'platelet':{const w=i=>.01*Math.sin(t*2+i);A(0,0,0,0,0,0,.035);for(let i=0;i<8;i++){const a=i*.7854,c=Math.cos(a),s=Math.sin(a),a2=a+.7854;A(c*.14,w(i),s*.14,Math.cos(a2)*.14,w(i+1),Math.sin(a2)*.14,.028);if(i%2===0)A(0,0,0,c*.14,w(i),s*.14,.03,.026)}break}
 // vapour: a tapering streak. The page lays these TRAIL bones along the path it has travelled (a rope drawn behind the head).
 case'aurora':for(let i=0;i<TRAIL;i++)A(-.07*i,0,0,-.07*(i+1),0,0,.058-.005*i,.058-.005*(i+1));break;
 default:{A(0,0,0,0,0,0,.07);for(let i=0;i<3;i++){const a=i*2.094+t*.5;A(Math.cos(a)*.06,(i-1)*.05,Math.sin(a)*.06,Math.cos(a)*.06,(i-1)*.05,Math.sin(a)*.06,.045)}}}}
// the whole skeleton of form f with L limbs at time t, in the entity's own frame (forward +x, up +y). W is the swarm state (growth.js).
// G (optional, from mind.js): draw pulls every limb in toward its root, tw[j] one limb more (a twitch).
export function buildSkeleton(K,f,L,t,medC,W,G){K.n=0;bodyBones(K,f,t,medC);
 if(W&&W.org>0){const c=CORE[f]||CORE.ideoform;for(let i=0;i<W.K;i++){const o=i*3,x=c[0]+W.cc[o]*c[3],y=c[1]+W.cc[o+1]*c[4],z=c[2]+W.cc[o+2]*c[5],r=(.02+.035*W.rad[i])*(1+.35*W.fire[i]);addBone(K,x,y,z,x,y,z,r,r,2+i,2.2*W.org)}}
 for(let j=0;j<L;j++){const p=LC[j],blade=p[12]>.03,rad=s=>Math.max(.007,(p[1]*(1-p[2]*s)+p[11]*sm(.82,.95,s)+p[15]*s)*1.5),q=G?1-.38*Math.min(1,G.draw+G.tw[j]):1,rib=Math.max(.009,p[0]*q/SEG*.95);
  limbPt(j,0,0,0,0,.5,t,R0);const pt=(s,sd,o)=>{limbPt(j,s,0,0,0,sd,t,o);o[0]=R0[0]+(o[0]-R0[0])*q;o[1]=R0[1]+(o[1]-R0[1])*q;o[2]=R0[2]+(o[2]-R0[2])*q};
  P[0]=R0[0];P[1]=R0[1];P[2]=R0[2];for(let i=1;i<=SEG;i++){const s0=(i-1)/SEG,s=i/SEG;pt(s,.5,P2);addBone(K,P[0],P[1],P[2],P2[0],P2[1],P2[2],rad(s0),rad(s),1,1.2);
   // a bladed limb (a fin, a wing) also gets ribs across its width, wide enough to close into a membrane
   if(blade&&i<SEG){pt(s,.06,P);pt(s,.94,P3);addBone(K,P[0],P[1],P[2],P3[0],P3[1],P3[2],rib,rib,1,.8)}
   P[0]=P2[0];P[1]=P2[1];P[2]=P2[2]}}
 K.sig=f+L+':'+K.n;return K}
// put the skeleton into the world: scale, flip (a ceiling walker), pitch, yaw, place. Bone speeds come from the last frame,
// so grains can ride a moving bone; when the layout changed (another form) the speeds start at rest.
export function toWorld(K,Wd,x,y,z,yaw,pitch,scale,inv,rg,dt){const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),same=Wd.sig===K.sig&&dt>0,fy=inv?-scale:scale;
 for(let i=0;i<K.n;i++){const o=i*3;for(let e=0;e<2;e++){const src=e?K.b:K.a,dst=e?Wd.b:Wd.a,vel=e?Wd.vb:Wd.va,lx=src[o]*scale,ly=src[o+1]*fy,lz=src[o+2]*scale,x1=lx*cp-ly*sp,y1=lx*sp+ly*cp,
    wx=x+x1*cy-lz*sy,wy=y+y1,wz=z+x1*sy+lz*cy;if(same){vel[o]=(wx-dst[o])/dt;vel[o+1]=(wy-dst[o+1])/dt;vel[o+2]=(wz-dst[o+2])/dt}else{vel[o]=vel[o+1]=vel[o+2]=0}dst[o]=wx;dst[o+1]=wy;dst[o+2]=wz}
  Wd.ra[i]=K.ra[i]*scale*rg;Wd.rb[i]=K.rb[i]*scale*rg;Wd.w[i]=K.w[i];Wd.kind[i]=K.kind[i]}
 Wd.n=K.n;Wd.sig=K.sig;return Wd}
