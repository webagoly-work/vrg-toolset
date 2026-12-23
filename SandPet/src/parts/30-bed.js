// ---------------------------------------------------------------- the bed: one height per cell, sand slides past its slope, fluid sloshes
function stepBed(gx,gz,gd){
 const ax=gx/gd,az=gz/gd,w2=swirlW*swirlW*.05;let sum=0;
 for(let j=0;j<G;j++){const fc=0;for(let i=0;i<G;i++){const c=i+j*G,f=i/(G-1);let v=S.L*1.6-.6*f;v=v<0?0:v>1?1:v;v=v*v*(3-2*v);v+=agit[c]+shakeE*.9;lq[c]=v>1?1:v;sum+=lq[c];}}
 lqMean=sum/NC;dh.fill(0);
 for(let j=0;j<G;j++)for(let i=0;i<G-1;i++){const a=i+j*G,b=a+1,e=i+j*(G-1),l=.5*(lq[a]+lq[b]),xm=(i+.5)/(G-1)*2-1;
  const d=(h[a]-h[b])/DX+ax+w2*xm,mu=MU*(1-l),ex=d>mu?d-mu:d<-mu?d+mu:0;
  let v=vx[e]*l*l*.992+DT*GR*ex*(1.6-.6*l);v=v>3?3:v<-3?-3:v;vx[e]=v;
  let q=DT*v*(v>0?h[a]:h[b])/DX;if(q>0){q=Math.min(q,h[a]*.24,(HMAX-h[b])*.25)}else{q=-Math.min(-q,h[b]*.24,(HMAX-h[a])*.25)}
  dh[a]-=q;dh[b]+=q;}
 for(let j=0;j<G-1;j++)for(let i=0;i<G;i++){const a=i+j*G,b=a+G,l=.5*(lq[a]+lq[b]),zm=(j+.5)/(G-1)*2-1;
  const d=(h[a]-h[b])/DX+az+w2*zm,mu=MU*(1-l),ex=d>mu?d-mu:d<-mu?d+mu:0;
  let v=vz[a]*l*l*.992+DT*GR*ex*(1.6-.6*l);v=v>3?3:v<-3?-3:v;vz[a]=v;
  let q=DT*v*(v>0?h[a]:h[b])/DX;if(q>0){q=Math.min(q,h[a]*.24,(HMAX-h[b])*.25)}else{q=-Math.min(-q,h[b]*.24,(HMAX-h[a])*.25)}
  dh[a]-=q;dh[b]+=q;}
 let tot=0;for(let c=0;c<NC;c++){h[c]+=dh[c];act[c]=act[c]*.965+Math.abs(dh[c])*90;if(act[c]>1)act[c]=1;agit[c]*=.985;tot+=h[c];}
 // the room the bed takes follows its state: sand packs to S.vs of the cube, fluid spreads to vf()
 const want=HMAX*(S.vs+(vf()-S.vs)*lqMean)*NC;
 for(let k=0;k<3;k++){const add=(want-tot)/NC;if(Math.abs(add)<1e-6)break;tot=0;for(let c=0;c<NC;c++){let y=h[c]+add;y=y<0?0:y>HMAX?HMAX:y;h[c]=y;tot+=y;}}
}
