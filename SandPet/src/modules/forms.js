// forms: the bodies the entity can take. bodyPt puts one body grain in the form's own frame (forward +x, up +y).
// Limbs are not here: every form's limbs come from limbs.js.
export const NAMES={ideoform:'Ideoform',fish:'Angelfish',medusa:'Medusa',bat:'Bat',spider:'Spider',platelet:'Platelet',aurora:'Vapour'},FORMS=Object.keys(NAMES);
export const SPEED={ideoform:.2,fish:.38,medusa:.3,bat:.62,spider:.22,platelet:.25,aurora:.5};
// (ux,uy,uz) is a unit direction and r a radius 0..1: the grain's place in a unit ball. sd is a per-grain seed, medC the medusa's contraction.
export function bodyPt(f,ux,uy,uz,r,sd,t,medC,Q){let qx,qy,qz;
 switch(f){
 case'fish':qx=ux*r*.19;qy=uy*r*.2*(1-.3*qx/.19);qz=uz*r*.045+Math.sin(t*5.5-qx*9)*.035*(.25-qx)/.45;break;
 case'medusa':{const R=.2*(1-.25*medC),sh=.82+.18*r;qx=ux*R*sh;qy=Math.abs(uy)*.15*(1+.25*medC)*sh-.02;qz=uz*R*sh;break}
 case'bat':if(sd<.8){qx=ux*r*.1;qy=uy*r*.045;qz=uz*r*.045}else{qx=.11+ux*r*.04;qy=.02+uy*r*.04+(uy>.6?.03:0);qz=uz*r*.04}break;
 case'spider':if(sd<.62){qx=-.09+ux*r*.1;qy=uy*r*.085;qz=uz*r*.1}else{qx=.05+ux*r*.06;qy=uy*r*.05;qz=uz*r*.06}break;
 case'platelet':{const a=Math.atan2(uz,ux),ro=.2*Math.pow(r,1.5);qx=Math.cos(a)*ro;qz=Math.sin(a)*ro;qy=uy*(.018+.04*(ro/.2)*(ro/.2))+.01*Math.sin(t*2+ro*20);break}
 case'aurora':{qx=.06-Math.pow(r,1.5)*.4*(.5+sd);const ra=.07*(1-.6*r),an=t*3+r*6+sd*6.283;qy=Math.cos(an)*ra*(.3+Math.abs(uy));qz=Math.sin(an)*ra*(.3+Math.abs(uz));break}
 default:{const b=Math.floor(sd*4),a=b*2.4+t*.5;qx=Math.cos(a)*.075+ux*r*.07;qy=(b/3-.5)*.14+uy*r*.07;qz=Math.sin(a)*.075+uz*r*.07}}
 Q[0]=qx;Q[1]=qy;Q[2]=qz;}
