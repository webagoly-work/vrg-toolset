// field: the grains. None has a fixed place. A grain is at rest in the sand, falling, or bound to one bone of the skeleton.
// A bound grain is pulled to hover at its own distance from the bone, circles it, rides it when it moves, and now and
// then moves over to a neighbouring bone that has room. Moving sheds grains; the body takes new ones from the sand to
// stay at its size. The number of grains never changes.
export const REST=0,FALL=1,BOUND=2;
export function makeField(n,seed){let s=seed||99;const rnd=()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
 const F={n,p:new Float32Array(n*3),v:new Float32Array(n*3),st:new Uint8Array(n),bone:new Int16Array(n),rho:new Float32Array(n),spin:new Float32Array(n),ph:new Float32Array(n),ax:new Float32Array(n*3),
  rest:new Float32Array(n*2),grey:new Float32Array(n).fill(1),kind:new Uint8Array(n),here:new Uint8Array(n),count:new Int32Array(512),sig:'',bound:0,cursor:0,starve:0,owed:0,frame:0,seed:12345};
 for(let i=0;i<n;i++){F.rho[i]=.3+.7*Math.cbrt(rnd());F.spin[i]=(rnd()<.5?-1:1)*(.6+.8*rnd());F.ph[i]=rnd()*6.283;
  let x,y,z,l;do{x=rnd()*2-1;y=rnd()*2-1;z=rnd()*2-1;l=x*x+y*y+z*z}while(l>1||l<1e-4);l=Math.sqrt(l);F.ax[i*3]=x/l;F.ax[i*3+1]=y/l;F.ax[i*3+2]=z/l;
  const a=rnd()*6.283,r=Math.sqrt(rnd())*.9;F.rest[i*2]=Math.cos(a)*r;F.rest[i*2+1]=Math.sin(a)*r;F.p[i*3]=F.rest[i*2];F.p[i*3+1]=-1;F.p[i*3+2]=F.rest[i*2+1]}
 return F}
const rnd=F=>{F.seed=(Math.imul(F.seed,1664525)+1013904223)>>>0;return F.seed/4294967296};
// squared distance from grain i to the axis of bone b
function d2(F,K,i,b){const k=i*3,o=b*3,ax=K.a[o],ay=K.a[o+1],az=K.a[o+2],ex=K.b[o]-ax,ey=K.b[o+1]-ay,ez=K.b[o+2]-az,px=F.p[k]-ax,py=F.p[k+1]-ay,pz=F.p[k+2]-az,l2=ex*ex+ey*ey+ez*ez;
 let u=l2>1e-9?(px*ex+py*ey+pz*ez)/l2:0;u=u<0?0:u>1?1:u;const rx=px-ex*u,ry=py-ey*u,rz=pz-ez*u;return rx*rx+ry*ry+rz*rz}
// one step. K: the skeleton in the world. o: k (pull), noise, orbit, target (grains the body should hold), shed (grains to lose this
// step, may be a fraction), rate (grains per second it may take or let go), floor(x,z), wall (0 = none), ceil, surf (fluid level, or -9),
// reach (how far it can draw a grain from the sand). Returns how many it shed and took.
export function stepField(F,K,dt,t,o){const n=F.n,p=F.p,v=F.v,st=F.st,bn=F.bone,cnt=F.count,B=K.n;let bound=0,shed=0,took=0;F.frame++;
 if(K.sig!==F.sig){F.sig=K.sig;F.here.fill(0)}                          // another form: every grain travels to its bone, none is dropped
 cnt.fill(0,0,B);for(let i=0;i<n;i++)if(st[i]===BOUND){if(B===0){st[i]=FALL;continue}if(bn[i]>=B)bn[i]=bn[i]%B;cnt[bn[i]]++;bound++}
 let wsum=0;for(let b=0;b<B;b++)wsum+=K.w[b];const per=wsum>0?o.target/wsum:0;        // grains a unit of weight should hold
 // let go: what is over its size, and what its movement sheds
 F.owed+=o.shed;let extra=Math.floor(F.owed);F.owed-=extra;let rel=Math.min(bound,Math.max(0,bound-o.target)>0?Math.min(bound-o.target,Math.ceil(o.rate*dt)):0)+Math.min(extra,bound);
 for(let r=0,tries=0;r<rel&&tries<rel*12;tries++){const i=Math.floor(rnd(F)*n);if(st[i]===BOUND){st[i]=FALL;cnt[bn[i]]--;bound--;r++;shed++;const k=i*3;v[k]+=(rnd(F)-.5)*.5;v[k+1]+=(rnd(F)-.5)*.3;v[k+2]+=(rnd(F)-.5)*.5}}
 // take: draw grains from the sand (the nearest first; any, once it has waited) until it is at its size
 let need=B>0?Math.min(Math.max(0,o.target-bound),Math.ceil(o.rate*dt)):0;
 if(need>0){F.starve+=dt;const far=F.starve>.4,reach2=o.reach*o.reach;for(let s=0;s<n&&need>0;s++){const i=(F.cursor+s)%n;if(st[i]===BOUND||(st[i]===FALL&&!far))continue;
   let b=Math.floor(rnd(F)*B);const b2=Math.floor(rnd(F)*B);if(K.w[b2]*per-cnt[b2]>K.w[b]*per-cnt[b])b=b2;if(!far&&d2(F,K,i,b)>reach2)continue;
   st[i]=BOUND;bn[i]=b;F.here[i]=0;cnt[b]++;bound++;need--;took++;if(s>n/6&&!far)break}
  F.cursor=(F.cursor+Math.floor(n/7)+1)%n;if(took)F.starve=0}else F.starve=0;
 const k0=o.k,damp=5+.12*o.k,grav=2.4,lim=o.wall,g4=F.frame&3;
 for(let i=0;i<n;i++){const k=i*3;let x=p[k],y=p[k+1],z=p[k+2],vx=v[k],vy=v[k+1],vz=v[k+2];const s=st[i];
  if(s===BOUND){let b=bn[i];
   // now and then look at a neighbour and at one other bone: move over when it is near and has more room
   if((i&3)===g4){const c=rnd(F)<.5?(b+1)%B:Math.floor(rnd(F)*B);if(c!==b){const dc=d2(F,K,i,c),db=d2(F,K,i,b),rc=(K.ra[c]+K.rb[c])*.5+.06,room=(K.w[c]*per-cnt[c])-(K.w[b]*per-cnt[b]);
     if(room>1&&dc<rc*rc*4&&dc<db+rc*rc*2){cnt[b]--;cnt[c]++;b=bn[i]=c}}}
   const o3=b*3,ax=K.a[o3],ay=K.a[o3+1],az=K.a[o3+2],ex=K.b[o3]-ax,ey=K.b[o3+1]-ay,ez=K.b[o3+2]-az,l2=ex*ex+ey*ey+ez*ez,px=x-ax,py=y-ay,pz=z-az;
   let u=l2>1e-9?(px*ex+py*ey+pz*ez)/l2:0;u=u<0?0:u>1?1:u;let rx=px-ex*u,ry=py-ey*u,rz=pz-ez*u;const d=Math.sqrt(rx*rx+ry*ry+rz*rz)+1e-6,R=(K.ra[b]+(K.rb[b]-K.ra[b])*u)*F.rho[i];rx/=d;ry/=d;rz/=d;
   // the bone's own axis, or the grain's own axis round a single point
   let hx,hy,hz;if(l2>1e-6){const l=Math.sqrt(l2);hx=ex/l;hy=ey/l;hz=ez/l}else{hx=F.ax[k];hy=F.ax[k+1];hz=F.ax[k+2]}
   const pull=k0*Math.max(-.5,R-d),sp=o.orbit*F.spin[i],tx=hy*rz-hz*ry,ty=hz*rx-hx*rz,tz=hx*ry-hy*rx,q=F.ph[i],al=.35*Math.sin(t*.9+q)*(l2>1e-6?1:0),
    bx=K.va[o3]+(K.vb[o3]-K.va[o3])*u,by=K.va[o3+1]+(K.vb[o3+1]-K.va[o3+1])*u,bz=K.va[o3+2]+(K.vb[o3+2]-K.va[o3+2])*u,nz=o.noise;
   vx+=(rx*pull+tx*sp+hx*al-(vx-bx)*damp+nz*Math.sin(t*2.1+q+y*7))*dt;vy+=(ry*pull+ty*sp+hy*al-(vy-by)*damp+nz*Math.sin(t*1.7+q*1.3+z*7))*dt;vz+=(rz*pull+tz*sp+hz*al-(vz-bz)*damp+nz*Math.cos(t*1.9+q*.7+x*7))*dt;
   F.kind[i]=K.kind[b];F.grey[i]+=(0-F.grey[i])*Math.min(1,dt*4);
   // a grain on its way in from the sand is not lost; one that had arrived and fell far behind is
   if(!F.here[i]){if(d<R*2+.12)F.here[i]=1}else if(d>R*3+.3){st[i]=FALL;shed++}}
  else if(s===FALL){const wet=y<o.surf,g=wet?.5:grav,dr=wet?2.6:.5;vx+=(-vx*dr+.3*Math.sin(t*1.3+F.ph[i]))*dt;vy+=(-g-vy*dr)*dt;vz+=(-vz*dr+.3*Math.cos(t*1.1+F.ph[i]))*dt;
   F.grey[i]+=(1-F.grey[i])*Math.min(1,dt*1.2);if(y<=o.floor(x,z)+.02){st[i]=REST;F.rest[i*2]=x;F.rest[i*2+1]=z;vx=vy=vz=0}}
  else{const gx=F.rest[i*2],gz=F.rest[i*2+1],gy=o.floor(gx,gz)+.012,c=4.2;vx+=((gx-x)*9-vx*c)*dt;vy+=((gy-y)*9-vy*c)*dt;vz+=((gz-z)*9-vz*c)*dt;F.grey[i]+=(1-F.grey[i])*Math.min(1,dt*2)}
  x+=vx*dt;y+=vy*dt;z+=vz*dt;
  if(lim){if(x>lim){x=lim;vx=0}else if(x<-lim){x=-lim;vx=0}if(z>lim){z=lim;vz=0}else if(z<-lim){z=-lim;vz=0}if(y>o.ceil){y=o.ceil;vy=0}else if(y<-.99){y=-.99;vy=0}}
  p[k]=x;p[k+1]=y;p[k+2]=z;v[k]=vx;v[k+1]=vy;v[k+2]=vz}
 F.bound=bound;return{shed,took}}
