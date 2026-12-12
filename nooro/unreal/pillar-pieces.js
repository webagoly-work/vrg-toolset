// node pillar-pieces.js <SM_AP_nnn.bin> : the connected pieces of a make-pillars.js mesh (by shared position), with their height span and size
const fs=require('fs');const b=fs.readFileSync(process.argv[2]);const nv=b.readUInt32LE(0),nt=b.readUInt32LE(4);
const pos=new Float32Array(b.buffer.slice(b.byteOffset+8,b.byteOffset+8+nv*12));const to=8+nv*(12+12+16+8);
const key=i=>Math.round(pos[3*i]*10)+','+Math.round(pos[3*i+1]*10)+','+Math.round(pos[3*i+2]*10);
const id=new Map();const rep=new Int32Array(nv);for(let i=0;i<nv;i++){const k=key(i);if(!id.has(k))id.set(k,i);rep[i]=id.get(k)}
const par=new Int32Array(nv).map((_,i)=>i);const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};
for(let t=0;t<nt;t++){const a=rep[b.readUInt32LE(to+12*t)],c=rep[b.readUInt32LE(to+12*t+4)],d=rep[b.readUInt32LE(to+12*t+8)];par[f(a)]=f(c);par[f(c)]=f(d)}
const C=new Map();for(let t=0;t<nt;t++){const v=rep[b.readUInt32LE(to+12*t)];const r=f(v);const z=pos[3*v+2]/100;const c=C.get(r)||{n:0,zmin:1e9,zmax:-1e9};c.n++;c.zmin=Math.min(c.zmin,z);c.zmax=Math.max(c.zmax,z);C.set(r,c)}
const L=[...C.values()].sort((a,b)=>b.n-a.n);console.log(process.argv[2].split(/[\\/]/).slice(-2).join('/'),'components',L.length);for(const c of L.slice(0,12))console.log('  tris',c.n,'z',c.zmin.toFixed(1),'..',c.zmax.toFixed(1),'m');
