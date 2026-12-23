// ---------------------------------------------------------------- GL helpers
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o};
const prog=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
 const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}};
const vao=(p,arrs,idx)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);for(const[name,size,data]of arrs){const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);const l=gl.getAttribLocation(p.p,name);if(l>=0){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,size,gl.FLOAT,false,0,0)}}
 if(idx){const b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW)}gl.bindVertexArray(null);return v};
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const persp=(fy,asp,n,f)=>{const t=1/Math.tan(fy/2);return new Float32Array([t/asp,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])};
const norm=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const SMP=`uniform sampler2D uTex;uniform float uG;
vec4 smp(vec2 uv){vec2 f=clamp(uv,0.,1.)*(uG-1.);ivec2 i=min(ivec2(floor(f)),ivec2(int(uG)-2));vec2 t=f-vec2(i);
 vec4 a=texelFetch(uTex,i,0),b=texelFetch(uTex,i+ivec2(1,0),0),c=texelFetch(uTex,i+ivec2(0,1),0),d=texelFetch(uTex,i+ivec2(1,1),0);return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);}
vec3 hue(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}`;
// grains: each keeps its place in the bed (aS.xy), its depth in the column (aS.z) and a seed (aS.w); none is added or dropped
const pG=prog(`uniform mat4 uVP,uM;uniform float uT,uSw,uDrift,uPres,uPx,uSize,uDust;uniform vec3 uMote,uColS,uColF;uniform vec4 uMs;`+SMP+`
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
 vC=col;gl_Position=uVP*uM*vec4(P,1.);gl_PointSize=max(1.5,uPx*uSize*uMs.x*(1.+uMs.y*(sd*1.6-.8))*(1.-.45*lq)/gl_Position.w);}`,
 `in vec3 vC;out vec4 O;void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;O=vec4(vC*(1.05-.9*r),1.);}`);
// real grains: one point per ball, at its true size, shaded as a ball (aP: place and radius, aV: speed)
const pP=prog(`uniform mat4 uVP,uM;uniform float uPx,uL,uT;uniform vec3 uColS,uColF;uniform vec2 uMs;in vec4 aP;in float aV;out vec3 vC;
vec3 hueP(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
void main(){float sd=fract(float(gl_VertexID)*.61803),sp=min(1.,aV*.7);
 vec3 col=mix(uColS*(1.-.3*uMs.y*(sd-.5)-.12*(fract(sd*7.)-.5)),mix(uColF,vec3(.75,.92,1.),.25*fract(sd*13.)),uL);
 col=mix(col,hueP(fract(sd*.7+uT*.05))*1.15,sp*.55*(1.-.5*uL));vC=col;
 gl_Position=uVP*uM*vec4(aP.xyz,1.);gl_PointSize=max(1.5,uPx*aP.w*2.25/gl_Position.w);}`,
 `in vec3 vC;out vec4 O;void main(){vec2 q=gl_PointCoord*2.-1.;float r2=dot(q,q);if(r2>1.)discard;vec3 n=vec3(q.x,-q.y,sqrt(1.-r2));float lam=.32+.68*max(0.,dot(n,normalize(vec3(.35,.75,.55))));O=vec4(vC*lam+.25*pow(max(0.,dot(n,normalize(vec3(.2,.6,.78)))),24.),1.);}`);
const vPt=gl.createVertexArray(),bPt=gl.createBuffer();let nPt=0;
function drawGrains(VP,M,px){if(!GS)return;gl.useProgram(pP.p);gl.bindVertexArray(vPt);gl.bindBuffer(gl.ARRAY_BUFFER,bPt);
 if(nPt!==GS.n){nPt=GS.n;gl.bufferData(gl.ARRAY_BUFFER,gD,gl.DYNAMIC_DRAW);const a=gl.getAttribLocation(pP.p,'aP'),b=gl.getAttribLocation(pP.p,'aV');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,20,0);if(b>=0){gl.enableVertexAttribArray(b);gl.vertexAttribPointer(b,1,gl.FLOAT,false,20,16)}}
 else gl.bufferSubData(gl.ARRAY_BUFFER,0,gD);
 gl.uniformMatrix4fv(pP.u.uVP,false,VP);gl.uniformMatrix4fv(pP.u.uM,false,M);gl.uniform1f(pP.u.uPx,px);gl.uniform1f(pP.u.uL,lqMean);gl.uniform1f(pP.u.uT,T);gl.uniform3fv(pP.u.uColS,MQ.tint);gl.uniform3fv(pP.u.uColF,MQ.tintF);gl.uniform2f(pP.u.uMs,MQ.size,MQ.spread);gl.drawArrays(gl.POINTS,0,GS.n)}
// the fluid's skin
const pW=prog(`uniform mat4 uVP,uM;uniform vec3 uCam;`+SMP+`
in vec2 aP;out float vA;out vec3 vN,vV;
void main(){vec2 uv=aP;vec4 d=smp(uv);float e=1./(uG-1.),hx=smp(uv+vec2(e,0.)).r-smp(uv-vec2(e,0.)).r,hz=smp(uv+vec2(0.,e)).r-smp(uv-vec2(0.,e)).r;
 vec4 w=uM*vec4(uv.x*2.-1.,-1.+d.r,uv.y*2.-1.,1.);vN=mat3(uM)*normalize(vec3(-hx/(4.*e),1.,-hz/(4.*e)));vV=uCam-w.xyz;
 vA=d.b*(1.-smoothstep(1.97,2.,d.r))*smoothstep(.0,.05,d.r);gl_Position=uVP*w;}`,
 `in float vA;in vec3 vN,vV;out vec4 O;void main(){vec3 n=normalize(vN),v=normalize(vV);if(!gl_FrontFacing)n=-n;float f=pow(1.-max(0.,dot(n,v)),3.);
 float sp=pow(max(0.,dot(reflect(-normalize(vec3(.4,.8,.45)),n),v)),40.);O=vec4(mix(vec3(.10,.42,.50),vec3(.65,.92,1.),f)+sp*.8,vA*(.22+.5*f)+sp*vA);}`);
// glass, plinth, edges, the ideoform's light, the room
const pB=prog(`uniform mat4 uVP,uM;in vec3 aP,aN;out vec3 vN,vW,vL;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vL=aP;vN=mat3(uM)*aN;gl_Position=uVP*w;}`,
 `uniform vec3 uCam;uniform float uKind;in vec3 vN,vW,vL;out vec4 O;
 void main(){vec3 n=normalize(vN),v=normalize(uCam-vW);
  if(uKind<.5){float f=pow(1.-abs(dot(n,v)),3.),st=smoothstep(.06,0.,abs(fract((vL.x+vL.y*.6+vL.z*.3)*.35)-.5)-.05);O=vec4(vec3(.55,.82,1.)*(.035+.42*f+.03*st),1.);}
  else{float r=length(vW.xz),top=step(.5,n.y);vec3 c=vec3(.035,.085,.105)*(.55+.45*max(0.,dot(n,normalize(vec3(.4,.8,.45)))));
   c+=top*vec3(.20,.62,.58)*exp(-r*r*.9)*.55;O=vec4(c,1.);}}`);
const pL=prog(`uniform mat4 uVP,uM;in vec3 aP;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`,`uniform vec4 uC;out vec4 O;void main(){O=uC;}`);
const pM=prog(`uniform mat4 uVP,uM;uniform vec3 uMote;uniform float uPx,uR;void main(){gl_Position=uVP*uM*vec4(uMote,1.);gl_PointSize=uPx*uR/gl_Position.w;}`,
 `uniform float uI;out vec4 O;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*7.)+.35*exp(-r*r*1.8);a*=1.-smoothstep(.8,1.,r);O=vec4(vec3(.8,.97,1.)*a*uI,1.);}`);
const pR=prog(`in vec2 aP;out vec2 v;void main(){v=aP;gl_Position=vec4(aP,.999,1.);}`,`in vec2 v;out vec4 O;void main(){float r=length(v*vec2(.9,1.)-vec2(0.,-.15));O=vec4(mix(vec3(.035,.115,.14),vec3(.012,.04,.055),smoothstep(0.,1.2,r)),1.);}`);
const box=(hx,hy,hz,cy)=>{const P=[],N=[],I=[];const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 F.forEach((n,k)=>{const u=[n[1],n[2],n[0]],w=cross(n,u);[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b])=>{P.push((n[0]+u[0]*a+w[0]*b)*hx,(n[1]+u[1]*a+w[1]*b)*hy+cy,(n[2]+u[2]*a+w[2]*b)*hz);N.push(...n)});I.push(k*4,k*4+1,k*4+2,k*4,k*4+2,k*4+3)});
 return[new Float32Array(P),new Float32Array(N),new Uint16Array(I)]};
const cube=box(1,1,1,0),slab=box(1.55,.1,1.55,-1.72);
const vCube=vao(pB,[['aP',3,cube[0]],['aN',3,cube[1]]],cube[2]),vSlab=vao(pB,[['aP',3,slab[0]],['aN',3,slab[1]]],slab[2]);
const EDG=[];for(const a of[-1,1])for(const b of[-1,1]){EDG.push(-1,a,b,1,a,b, a,-1,b,a,1,b, a,b,-1,a,b,1)}
const vEdge=vao(pL,[['aP',3,new Float32Array(EDG)]]),vRoom=vao(pR,[['aP',2,new Float32Array([-1,-1,1,-1,-1,1,1,1])]]);
const wp=[],wi=[];for(let j=0;j<G;j++)for(let i=0;i<G;i++)wp.push(i/(G-1),j/(G-1));
for(let j=0;j<G-1;j++)for(let i=0;i<G-1;i++){const a=i+j*G;wi.push(a,a+1,a+G,a+1,a+G+1,a+G)}
const vWat=vao(pW,[['aP',2,new Float32Array(wp)]],new Uint16Array(wi));
let vGr=null,nGr=0;
function makeGrains(n){let s=7;const rnd=()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296};
 const a=new Float32Array(n*4);for(let i=0;i<n*4;i++)a[i]=rnd();vGr=vao(pG,[['aS',4,a]]);nGr=n;}
const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
