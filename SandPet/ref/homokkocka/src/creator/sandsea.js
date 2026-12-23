// sandsea.js - the sand sea (Homoktenger): chroma sand that turns to water while it changes, then settles back into
// grains. Ported from Nooro's chroma water (Planner_VRG_U100 nooro/index.html, rules in
// nooro/CHROMA-SCENES-AND-GHOSTS.md, "Chroma water", built 2026-12-10), same author, same rules:
//   1. water only while changing; 2. a liquid level from four marks (.04 .16 .80 .94 for the sand sea);
//   3. a front from upwind, not a switch; 4. liquid grains move as one sheet (three Gerstner waves, Tessendorf 2001,
//   plus a divergence-free curl-noise swirl, Bridson et al. 2007); 5. colour flows like oil on water (a thin film);
//   7. mass is kept: the liquid phase only moves grains, it never adds, drops or hides one; 8. reduced motion: 5 000
//   grains, waves at 30% strength and 40% speed.
// The JS functions mirror the shader so node can test them; the shader strings go to three.js (public/creator/sea.js).

export const MARKS = [0.04, 0.16, 0.80, 0.94];         // melts, fully liquid, starts to settle, grain again
export const SEA = { R: 44, dur: 40, grains: 14000, reducedGrains: 5000, reducedWaves: 0.3, reducedSpeed: 0.4 };

export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the event's liquid level over its life (0 grain .. 1 water)
export const liqEnv = (ph, L = MARKS) => sm(L[0], L[1], ph) * (1 - sm(L[2], L[3], ph));

// the dunes (Nooro's dunes0), in Nooro's units
export function dunes0(x, z) {
  let qx = x * 0.011, qz = z * 0.011;
  const ox = 0.55 * Math.sin(qz * 1.3 + 1.7), oz = 0.55 * Math.sin(qx * 1.1 + 0.4); qx += ox; qz += oz;
  const a = 1 - Math.abs(Math.sin(qx * 0.9 + qz * 0.42)), b = 1 - Math.abs(Math.sin(qx * 1.7 - qz * 0.95 + 2.1)), c = Math.sin(qx * 0.37 + qz * 0.21 + 0.5);
  return 18 * Math.pow(a, 1.6) + 7 * Math.pow(b, 1.6) + 10 * c;
}

// the form at phase ph for a grain at unit radius rn: dunes -> dome -> crown (ring) -> flat; st is the grain's stagger
export function formHeight(ph, rn, a = 0, age = 0, st = 0) {
  const f1 = sm(0.2 + st, 0.36 + st, ph), f2 = sm(0.44 + st, 0.6 + st, ph), f3 = sm(0.68 + st, 0.82 + st, ph);
  const dome = 14 * Math.pow(Math.max(0, 1 - rn * rn), 1.5), crown = 9 * Math.exp(-Math.pow((rn - 0.62) * 5, 2)) * (0.85 + 0.15 * Math.sin(a * 7 + age * 0.6));
  const mix = (x, y, t) => x + (y - x) * t;
  return mix(mix(mix(0, dome, f1), crown, f2), 0, f3);
}

// what the sand is doing, for the caption
export function stage(ph) {
  if (ph <= 0 || ph >= 1) return ['homok', 'd\u0171n\u00e9k nyugalomban'];
  if (ph < MARKS[1]) return ['olvad', 'a d\u0171n\u00e9k v\u00edzz\u00e9 v\u00e1lnak (a sz\u00e9l fel\u0151l)'];
  if (ph < 0.44) return ['kupola', 'a v\u00edz kupol\u00e1v\u00e1 duzzad'];
  if (ph < 0.68) return ['korona', 'gy\u0171r\u0171v\u00e9 form\u00e1l\u00f3dik, mint egy fr\u00f6ccsen\u0151 korona'];
  if (ph < MARKS[2]) return ['elsimul', 'elsimul, \u00fajra v\u00edzt\u00fck\u00f6r'];
  if (ph < MARKS[3]) return ['\u00fclepedik', 'visszaszemcs\u00e9z\u0151dik'];
  return ['homok', 'ism\u00e9t homok'];
}

// the grains: u (radius^2), v (angle), stagger, own seed. A fixed count: the sea never adds or drops one.
export function grainAttributes(n, seed = 7) {
  let s = seed >>> 0; const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = rnd(); a[i * 4 + 1] = rnd(); a[i * 4 + 2] = rnd(); a[i * 4 + 3] = rnd(); }
  return a;
}

// ---------------------------------------------------------------- the shader (three.js ShaderMaterial, GLSL 3)
export const VERT = /* glsl */`
uniform float uPh, uLq, uLt, uT, uWv, uAge, uR, uSize, uField;
uniform vec2 uC, uX;
uniform vec3 uFlow;
in vec4 aS;
out vec3 vC; out float vA;
const float PI = 3.14159265;
float dunes0(vec2 p){vec2 q=p*.011;q+=.55*vec2(sin(q.y*1.3+1.7),sin(q.x*1.1+.4));
 float a=1.-abs(sin(q.x*.9+q.y*.42)),b=1.-abs(sin(q.x*1.7-q.y*.95+2.1)),c=sin(q.x*.37+q.y*.21+.5);
 return 18.*pow(a,1.6)+7.*pow(b,1.6)+10.*c;}
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
float psiF(vec2 p,float t){return sin(p.x*.045+t*.21)*cos(p.y*.05-t*.17)+.6*sin((p.x+p.y)*.071-t*.29)+.35*cos(p.x*.11-p.y*.09+t*.37);}
vec2 curl2(vec2 p,float t){const float e=.75;return vec2(psiF(p+vec2(0,e),t)-psiF(p-vec2(0,e),t),psiF(p-vec2(e,0),t)-psiF(p+vec2(e,0),t))/(2.*e);}
vec3 waves(vec2 p,vec2 X,float t){vec3 d=vec3(0);
 for(int i=0;i<3;i++){float fi=float(i),a=(fi-1.)*.45,ca=cos(a),sa=sin(a);vec2 dr=vec2(X.x*ca-X.y*sa,X.x*sa+X.y*ca);
  float k=.16*(1.+fi*.7),w=sqrt(9.8*k)*.55,am=1.7/(1.+fi*1.2),ph=k*dot(dr,p)-w*t+fi*1.7;
  d.xz+=dr*(.6*am*cos(ph));d.y+=am*sin(ph);}
 return d;}
void main(){
 float u=aS.x,v=aS.y,st=aS.z*.08;
 vec2 c=uC;float rn=sqrt(u),a=v*6.2832;vec2 q=c+vec2(cos(a),sin(a))*uR*rn;
 float f1=smoothstep(.2+st,.36+st,uPh),f2=smoothstep(.44+st,.6+st,uPh),f3=smoothstep(.68+st,.82+st,uPh);
 float dome=14.*pow(max(0.,1.-rn*rn),1.5),crown=9.*exp(-pow((rn-.62)*5.,2.))*(.85+.15*sin(a*7.+uAge*.6));
 vec3 P=vec3(q.x,dunes0(q)+.12+mix(mix(mix(0.,dome,f1),crown,f2),0.,f3),q.y);
 float ch=.15+.5*min(1.,sin(PI*f1)+sin(PI*f2)+sin(PI*f3));
 // grains at rest jitter a little on their own; while water that fades to 15%
 float lq=0.;
 if(uLq>0.){lq=clamp(uLq*1.6-.6*clamp(.5+dot(P.xz-c,uX)/90.,0.,1.),0.,1.);lq=lq*lq*(3.-2.*lq);   // the front, from upwind
  if(lq>0.){vec2 cu=curl2(P.xz*2.,uLt);vec3 d=(waves(P.xz,uX,uLt)+vec3(cu.x,0.,cu.y)*8.)*lq*uWv;
   d.xz+=uFlow.xz*uField*lq*6.;                                                                   // the world's current, if switched on
   float y0=P.y;P.xz+=d.xz;P.y=max(y0+d.y,min(y0,dunes0(P.xz)+.1));}}
 vec3 jit=(vec3(fract(aS.w*91.7),fract(aS.w*57.3),fract(aS.w*23.1))-.5)*.35*(1.-.85*lq);
 P+=jit;
 vec4 mv=modelViewMatrix*vec4(P,1.);gl_Position=projectionMatrix*mv;
 gl_PointSize=uSize*(1.+.2*lq)*300./max(1.,-mv.z);
 float tw=.6+.4*sin(uT*7.+aS.w*90.);
 vec3 hc=hue(fract(aS.w*.7+uT*.06+uPh*.5));
 vec3 col=mix(vec3(.82,.86,.95),hc*1.25,ch);                                  // silver at rest, colours in motion
 if(lq>0.){float film=psiF(P.xz*1.6+uX*uLt*.8,uLt*.6)*1.3+P.y*.08;           // oil on water: colour follows a film's thickness
  col=mix(col,mix(vec3(.75,.8,.9),hue(fract(film*.45+.6)),.7)*.85,lq);tw=mix(tw,1.,lq*.7);}
 vC=col*tw;vA=1.;
}`;
export const FRAG = /* glsl */`
in vec3 vC; in float vA;
out vec4 O;
void main(){vec2 pc=gl_PointCoord-.5;float r=length(pc);if(r>.5)discard;O=vec4(vC*smoothstep(.5,.08,r)*.9,1.);}`;
