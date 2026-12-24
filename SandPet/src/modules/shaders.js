// shaders: every program the page draws with, as text: [vertex, fragment] by name. Kept apart from the page so that plain node
// can check them against what the page asks of them (test/draw.test.js): every uniform it sets and every attribute it feeds must
// be declared. They are compiled only in a browser.
const SMP = `uniform sampler2D uTex;uniform float uG;
vec4 smp(vec2 uv){vec2 f=clamp(uv,0.,1.)*(uG-1.);ivec2 i=min(ivec2(floor(f)),ivec2(int(uG)-2));vec2 t=f-vec2(i);
 vec4 a=texelFetch(uTex,i,0),b=texelFetch(uTex,i+ivec2(1,0),0),c=texelFetch(uTex,i+ivec2(0,1),0),d=texelFetch(uTex,i+ivec2(1,1),0);return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);}
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}`;
const FSQ = `out vec2 vU;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vU=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
export const GLSL = {
  bedGrains: [
    `uniform mat4 uVP,uM;uniform float uT,uSw,uDrift,uPres,uPx,uSize,uDust,uGrow;uniform vec3 uMote,uColS,uColF;uniform vec4 uMs;` +
      SMP +
      `
in vec4 aS;out vec3 vC;
void main(){
 vec2 p=aS.xy*2.-1.;float th=uSw*pow(max(0.,1.-dot(p,p)),2.),c=cos(th),s=sin(th);p=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
 vec2 uv=p*.5+.5;vec4 d=smp(uv);float lq=d.b,e=.02;
 // clods: dry grains are drawn in toward the middle of their clod (uMs: size, mixed sizes, clumps, terraces)
 vec2 cl=(floor(p*8.+.5)+.3*vec2(sin(floor(p.y*8.+.5)*3.1),cos(floor(p.x*8.+.5)*2.3)))/8.;p=mix(p,cl+(p-cl)*.4,uMs.z*(1.-lq));uv=p*.5+.5;d=smp(uv);
 float h=d.r,ac=d.g;h=mix(h,floor(h*14.+.5)/14.,uMs.w*(1.-lq));
 float hx=smp(uv+vec2(e,0.)).r-h,hz=smp(uv+vec2(0.,e)).r-h,sd=fract(aS.w*57.31);
 float ww=abs(fract((aS.z+uDrift*(sd-.5)*lq)*.5)*2.-1.);
 vec3 P=vec3(p.x,-1.+h*pow(ww,.8),p.y);P.y+=uDust*ac*(1.-lq)*sd*sd*.5*smoothstep(.6,1.,ww);
 P.xz+=lq*.035*vec2(sin(uT*.9+aS.w*40.+P.y*5.),cos(uT*.8+aS.w*31.+p.x*5.));P.y+=lq*.02*sin(uT*1.3+aS.w*77.);
 P.xz=clamp(P.xz,-.97,.97);P.y=clamp(P.y,-.975,.975);
 vec3 n=normalize(vec3(-hx/(2.*e),1.,-hz/(2.*e)));float top=smoothstep(.7,1.,ww);
 float lam=mix(.5,.3+.8*max(0.,dot(n,normalize(vec3(.4,.8,.45)))),top)*mix(.45,1.,ww);lam=mix(lam,.8,lq*.6);
 vec3 col=mix(uColS*(1.-.25*uMs.y*(sd-.5)),hue(fract(aS.w*.7+uT*.05))*1.2,min(1.,ac*1.4)*(1.-.5*lq));
 float film=sin(p.x*4.+uT*.5)*cos(p.y*3.6-uT*.4)+P.y*.8;
 col=mix(col,mix(uColF,hue(fract(film*.35+.55)),.55),lq)*lam;
 vec3 dd=P-uMote;float dl=length(dd);P+=dd/max(dl,.001)*max(0.,uPres-dl)*.9;
 vC=col;gl_Position=uVP*uM*vec4(P,1.);gl_PointSize=max(1.5,uPx*uSize*uMs.x*(1.+uMs.y*(sd*1.6-.8))*(1.-.45*lq)*(1.+uGrow)/gl_Position.w);}`,
    `uniform float uSplat;in vec3 vC;out vec4 O;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;if(uSplat>0.){float w=exp(-r*r*16.)*uSplat;O=vec4(vC*w,w);return;}O=vec4(vC*(1.05-.9*r),1.);}`,
  ],
  grains: [
    `uniform mat4 uVP,uM;uniform float uPx,uL,uT,uGrow,uSub;uniform vec3 uColS,uColF;uniform vec2 uMs;in vec4 aP;in float aV;out vec3 vC;
vec3 hueP(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
// One ball of the engine is drawn as uSub fine grains (the instance is the ball, the vertex the fine grain): each has its own place
// inside the ball, a little beyond it so that neighbours' grains mingle, and the places turn as the ball rolls (its turn is read from
// where it is: a ball that has rolled a distance d has turned d / r). The physics stays coarse; the eye gets fine sand.
void main(){float sd=fract(float(gl_InstanceID)*.61803),sp=min(1.,aV*.7);vec3 pos=aP.xyz;float rad=aP.w;
 if(uSub>1.5){float id=float(gl_VertexID);vec3 hs=fract(sin(vec3(id*12.9898+sd*78.233,id*39.346+sd*11.135,id*73.156+sd*52.235))*43758.5453);
  float u=hs.x*2.-1.,ph=hs.y*6.2832,s=sqrt(1.-u*u);vec3 o=vec3(s*cos(ph),u,s*sin(ph))*pow(hs.z,.3333);
  float a=-aP.x/aP.w,b=aP.z/aP.w,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);o=vec3(ca*o.x-sa*o.y,sa*o.x+ca*o.y,o.z);o=vec3(o.x,cb*o.y-sb*o.z,sb*o.y+cb*o.z);
  pos+=o*aP.w*1.15;rad=aP.w*pow(uSub,-.3333)*1.2;sd=fract(sd+id*.3719);}
 vec3 col=mix(uColS*(1.-.3*uMs.y*(sd-.5)-.12*(fract(sd*7.)-.5)),mix(uColF,vec3(.75,.92,1.),.25*fract(sd*13.)),uL);
 col=mix(col,hueP(fract(sd*.7+uT*.05))*1.15,sp*.55*(1.-.5*uL));vC=col;
 gl_Position=uVP*uM*vec4(pos,1.);gl_PointSize=max(1.5,uPx*rad*2.25*(1.+uGrow)/gl_Position.w);}`,
    `uniform float uSplat;in vec3 vC;out vec4 O;void main(){vec2 q=gl_PointCoord*2.-1.;float r2=dot(q,q);if(r2>1.)discard;if(uSplat>0.){float w=exp(-r2*4.)*uSplat;O=vec4(vC*.85*w,w);return;}vec3 n=vec3(q.x,-q.y,sqrt(1.-r2));float lam=.32+.68*max(0.,dot(n,normalize(vec3(.35,.75,.55))));O=vec4(vC*lam+.25*pow(max(0.,dot(n,normalize(vec3(.2,.6,.78)))),24.),1.);}`,
  ],
  blur: [
    FSQ,
    `uniform sampler2D uS;uniform vec2 uD;in vec2 vU;out vec4 O;void main(){O=texture(uS,vU)*.227+(texture(uS,vU+uD*1.385)+texture(uS,vU-uD*1.385))*.316+(texture(uS,vU+uD*3.231)+texture(uS,vU-uD*3.231))*.0703;}`,
  ],
  skin: [
    FSQ,
    `uniform sampler2D uS;uniform vec2 uTx;uniform vec3 uTint;uniform float uThr,uSoft,uGloss,uAmt,uDeep;in vec2 vU;out vec4 O;
float f(vec2 u){return 1.-exp(-texture(uS,u).a*.9);}
void main(){vec4 t=texture(uS,vU);float a=1.-exp(-t.a*.9),e=smoothstep(uThr-uSoft,uThr+uSoft,a);if(e<.004)discard;vec3 col=t.rgb/max(t.a,.001)*uTint;
 float gx=f(vU+vec2(uTx.x*2.,0.))-f(vU-vec2(uTx.x*2.,0.)),gy=f(vU+vec2(0.,uTx.y*2.))-f(vU-vec2(0.,uTx.y*2.));vec3 n=normalize(vec3(-gx*5.,-gy*5.,.6));
 float lam=.5+.5*max(0.,dot(n,normalize(vec3(.35,.7,.6)))),body=smoothstep(uThr,min(1.,uThr+.4),a);
 col*=mix(1.,.72,uDeep*body)*mix(.78,1.,body)*(.55+.6*lam);col+=uGloss*(pow(max(0.,dot(n,normalize(vec3(.25,.55,.8)))),32.)*.9+.18*(1.-body));O=vec4(col,e*uAmt);}`,
  ],
  fluid: [
    `uniform mat4 uVP,uM;uniform vec3 uCam;` +
      SMP +
      `
in vec2 aP;out float vA;out vec3 vN,vV;
void main(){vec2 uv=aP;vec4 d=smp(uv);float e=1./(uG-1.),hx=smp(uv+vec2(e,0.)).r-smp(uv-vec2(e,0.)).r,hz=smp(uv+vec2(0.,e)).r-smp(uv-vec2(0.,e)).r;
 vec4 w=uM*vec4(uv.x*2.-1.,-1.+d.r,uv.y*2.-1.,1.);vN=mat3(uM)*normalize(vec3(-hx/(4.*e),1.,-hz/(4.*e)));vV=uCam-w.xyz;
 vA=d.b*(1.-smoothstep(1.97,2.,d.r))*smoothstep(.0,.05,d.r);gl_Position=uVP*w;}`,
    `in float vA;in vec3 vN,vV;out vec4 O;void main(){vec3 n=normalize(vN),v=normalize(vV);if(!gl_FrontFacing)n=-n;float f=pow(1.-max(0.,dot(n,v)),3.);
 float sp=pow(max(0.,dot(reflect(-normalize(vec3(.4,.8,.45)),n),v)),40.);O=vec4(mix(vec3(.10,.42,.50),vec3(.65,.92,1.),f)+sp*.8,vA*(.22+.5*f)+sp*vA);}`,
  ],
  box: [
    `uniform mat4 uVP,uM;in vec3 aP,aN;out vec3 vN,vW,vL;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vL=aP;vN=mat3(uM)*aN;gl_Position=uVP*w;}`,
    `uniform vec3 uCam;uniform float uKind;in vec3 vN,vW,vL;out vec4 O;
 void main(){vec3 n=normalize(vN),v=normalize(uCam-vW);
  if(uKind<.5){float f=pow(1.-abs(dot(n,v)),3.),st=smoothstep(.06,0.,abs(fract((vL.x+vL.y*.6+vL.z*.3)*.35)-.5)-.05);O=vec4(vec3(.55,.82,1.)*(.035+.42*f+.03*st),1.);}
  else{float r=length(vW.xz),top=step(.5,n.y);vec3 c=vec3(.035,.085,.105)*(.55+.45*max(0.,dot(n,normalize(vec3(.4,.8,.45)))));
   c+=top*vec3(.20,.62,.58)*exp(-r*r*.9)*.55;O=vec4(c,1.);}}`,
  ],
  lines: [`uniform mat4 uVP,uM;in vec3 aP;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`, `uniform vec4 uC;out vec4 O;void main(){O=uC;}`],
  mote: [
    `uniform mat4 uVP,uM;uniform vec3 uMote;uniform float uPx,uR;void main(){gl_Position=uVP*uM*vec4(uMote,1.);gl_PointSize=uPx*uR/gl_Position.w;}`,
    `uniform float uI;out vec4 O;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*7.)+.35*exp(-r*r*1.8);a*=1.-smoothstep(.8,1.,r);O=vec4(vec3(.8,.97,1.)*a*uI,1.);}`,
  ],
  ring: [
    `in vec2 aP;out vec2 v;void main(){v=aP;gl_Position=vec4(aP,.999,1.);}`,
    `in vec2 v;out vec4 O;void main(){float r=length(v*vec2(.9,1.)-vec2(0.,-.15));O=vec4(mix(vec3(.035,.115,.14),vec3(.012,.04,.055),smoothstep(0.,1.2,r)),1.);}`,
  ],
  entity: [
    `uniform mat4 uVP,uM;uniform float uPx,uSize,uT,uWhite,uDark,uBeat,uHalo,uK,uOrg,uMem,uShell,uFree,uGrowE;uniform vec3 uSand;uniform float uFire[9];in vec4 aD,aR;in float aPl;out vec4 vC;
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
void main(){float kind=floor(aD.w*.5+.001),shed=clamp(aD.w-2.*kind,0.,1.),cl=min(8.,max(0.,kind-2.));vec3 org=mix(vec3(.9,.97,1.),hue(.58+cl*.137),.6)*(1.+1.5*uFire[int(cl)]);
 vec3 c=kind>1.5?org:kind<.5?mix(vec3(.78,.95,1.),hue(.5+aR.z*.12),.3):mix(vec3(.85,.97,1.),vec3(.48,.74,1.)+.06*sin(uT*.5+aR.z*6.),.25+.6*aR.y);
 c=mix(c,vec3(.95,.98,1.),uWhite);c=mix(c,kind>1.5?c*.55:vec3(.17,.13,.27)+.05*sin(uT*.7+aR.z*40.),uDark);c*=1.+.3*uBeat;c=mix(c,uSand*(.86+.2*aR.z),shed);
 gl_Position=uVP*uM*vec4(aD.xyz,1.);gl_PointSize=max(1.5,uPx*uSize*(uHalo>.5?3.4:1.)*(1.-.25*shed)/gl_Position.w);vC=vec4(c,uHalo>.5?.03*(1.-shed):1.);
 // its shell (plates.js): a grain under a patch (aPl) is hidden as a grain, all but the share left free (uFree); for the shell's own picture (uShell 1) only those are drawn, as smudges
 float under=aPl*step(uFree,aR.w)*(1.-shed);if(uShell>.5){if(under<.02)gl_Position=vec4(2.,2.,2.,1.);gl_PointSize*=1.+uGrowE;vC=vec4(c*.8,under);}else if(under>.5&&uHalo<.5)gl_Position=vec4(2.,2.,2.,1.);}`,
    `uniform float uSplatE;in vec4 vC;out vec4 O;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;if(uSplatE>0.){float w=exp(-r*r*16.)*uSplatE*vC.a;O=vec4(vC.rgb*w,w);return;}O=vC.a<.99?vec4(vC.rgb*vC.a*(1.-2.*r),1.):vec4(vC.rgb*(1.05-.8*r),1.);}`,
  ],
};
// the same grains read from Echo's textures (one texel a grain: place and phase, speed and agitation, its own number) instead of
// from a buffer: each grain has its own phase, so the turn from sand to fluid shows grain by grain
GLSL.gpuGrains = [
  GLSL.grains[0]
    .replace('in vec4 aP;in float aV;', 'precision highp sampler2D;uniform sampler2D uPT,uVT,uIT;uniform int uTW;uniform float uRad,uSwell;')
    .replace(
      'void main(){float sd=fract(float(gl_InstanceID)*.61803),sp=min(1.,aV*.7);',
      'void main(){ivec2 tc=ivec2(gl_InstanceID%uTW,gl_InstanceID/uTW);vec4 tp=texelFetch(uPT,tc,0);float gL=clamp(tp.w,0.,1.);vec4 aP=vec4(tp.xyz,uRad*(1.+uSwell*gL));float aV=length(texelFetch(uVT,tc,0).xyz)*.4;float sd=fract(texelFetch(uIT,tc,0).x*.61803),sp=min(1.,aV*.7);',
    )
    .replace(/\}\s*$/, 'if(tp.y>10.)gl_Position=vec4(2.,2.,2.,1.);}') // a grain the creature holds is not in the bed (pool.js)
    .replace(',uL);', ',gL);')
    .replace('(1.-.5*uL)', '(1.-.5*gL)'),
  GLSL.grains[1],
];
