// ==========================================================================
// 03-render.js — the whole draw pipeline: normal, blueprint, whiteout, symbols, ghosts
//
// Part of the Varler Planner source. These files are CONCATENATED IN ORDER
// by build.js into a single <script>, so they share one scope: a function
// defined here is visible everywhere. Do not reorder them without checking
// tests/golden.js — const/let are subject to temporal dead zones.
// ==========================================================================
//////////////////// render ////////////////////
function p2b(pts){return pts.map(p=>{const b=planToBase(p[0],p[1],p[2]);return b[0].toFixed(1)+','+b[1].toFixed(1);}).join(' ');}
function roomDims(poly){let xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
  return [Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];}
// ---- fitting a room label into the room it names -------------------------------------------------
// A floor label is painted on the floor in MODEL millimetres, so it holds its size against the
// building at any zoom or view scale. At 1:50 that is 175 mm, which suits a living room and is
// nearly twice the width of a WC — small rooms used to spill their name across their neighbours,
// and it was that spill, not the big rooms, that made the plan look coarse. So: measure the block,
// shrink it until it sits inside the room, never grow it.
//
// Advance widths are estimated, not measured — there is no text metric without a layout pass, and
// draw() runs on every pointer move. Checked against eight real rooms the estimate lands within
// 8 %, which the 0.86 margin covers; being a little over only means a slightly smaller label.
const LBL_EM={title:0.52,body:0.56};              // average em per character, per line kind
const LBL_MIN=0.40;                               // never shrink past this fraction of the base size
// half-extents of the room about its centroid, in the label's own rotated frame. The label is
// centred, so the SHORTER half on each axis is what it actually has to live in.
function lblBox(poly,cx,cy,thDeg,flip){
  const th=thDeg*Math.PI/180,cs=Math.cos(th),sn=Math.sin(th),s=flip?-1:1;
  let uMin=1e9,uMax=-1e9,vMin=1e9,vMax=-1e9;
  poly.forEach(p=>{const dx=p[0]-cx,dy=s*(p[1]-cy),u=dx*cs+dy*sn,v=-dx*sn+dy*cs;
    if(u<uMin)uMin=u;if(u>uMax)uMax=u;if(v<vMin)vMin=v;if(v>vMax)vMax=v;});
  return {u:Math.min(uMax,-uMin),v:Math.min(vMax,-vMin)};}
// lines: [{t, k (size factor), by (baseline, in units of sz)}] — the block's own geometry
function lblFit(sz,box,lines){
  if(!(box.u>0&&box.v>0)||!lines.length)return sz;
  let w=0;lines.forEach(l=>{w=Math.max(w,String(l.t).length*(l.em||LBL_EM.body)*l.k*sz);});
  const f=lines[0],z=lines[lines.length-1];
  const h=(z.by-f.by)*sz + f.k*sz*0.78 + z.k*sz*0.22;      // ascender of the first, descender of the last
  const kw=w>0?(2*box.u*0.86)/w:1, kh=h>0?(2*box.v*0.86)/h:1;
  return sz*Math.max(LBL_MIN,Math.min(1,kw,kh));}

function floorLabel(room,level){ // isometric text painted on the floor
  if(!state.showLabels)return '';
  let cx=0,cy=0;room.poly.forEach(p=>{cx+=p[0];cy+=p[1];});cx/=room.poly.length;cy/=room.poly.length;
  const z=dz(level,0),O=planToBase(cx,cy,z);
  const Ex=planToBase(cx+1000,cy,z),Ey=planToBase(cx,cy+1000,z);
  let ax=(Ex[0]-O[0])/1000, ay=(Ex[1]-O[1])/1000, bx=(Ey[0]-O[0])/1000, by=(Ey[1]-O[1])/1000;
  const flip=(ax*by-ay*bx<0);
  if(flip){bx=-bx;by=-by;}                   // keep glyphs readable (no mirror)
  const th=state.labelRot*Math.PI/180, cs=Math.cos(th), sn=Math.sin(th); // rotate text within the plane
  const rax=ax*cs+bx*sn, ray=ay*cs+by*sn, rbx=-ax*sn+bx*cs, rby=-ay*sn+by*cs;
  const [w,h]=roomDims(room.poly),area=(w*h/1e6).toFixed(area_dec(w*h));
  const col=state.style==='whiteout'?'#000':prevOn()?PREV.muted:'#3a352c';
  const ttl=(room.num?room.num+'  ':'')+(room.name||'');
  const lines=[{t:ttl,k:1,by:-0.54,em:LBL_EM.title},{t:`${area} m² · ${w}×${h}`,k:0.73,by:0.54}];
  if(room.mat)lines.push({t:room.mat,k:0.66,by:1.49});
  const sz=lblFit(nvMM(NV_TXT.room)*state.labelSize,
                  lblBox(room.poly,cx,cy,state.labelRot,flip),lines);
  const m=`matrix(${rax},${ray},${rbx},${rby},${O[0]},${O[1]})`;
  let body=`<tspan x="0" dy="${-0.54*sz}">${esc(ttl)}</tspan>`
   +`<tspan x="0" dy="${1.08*sz}" font-size="${0.73*sz}" font-weight="400">${area} m² · ${w}×${h}</tspan>`;
  if(room.mat)body+=`<tspan x="0" dy="${0.95*sz}" font-size="${0.66*sz}" font-weight="400">${esc(room.mat)}</tspan>`;
  return `<g transform="${m}"><text text-anchor="middle" font-size="${sz}" fill="${col}" font-weight="600" font-family="Segoe UI,Arial">`
   +body+`</text></g>`;}
function area_dec(a){return a<2e6?1:0;}

// ---- Kivágás (Sims-style cutaway, Views WP V3): walls between the camera and the rooms drop, far walls stay up.
// The camera side of each plan axis is read from depthOf (larger = nearer), so the cutaway follows every rotation;
// the classification itself is the view core's (viewWallClass, 06c), the heights are state.cutH / state.cutNearH.
function cutCamSides(){const d0=depthOf(CXv,CYv,0),sg=v=>Math.abs(v)<1?0:Math.sign(v);
  return [sg(depthOf(CXv+1000,CYv,0)-d0),sg(depthOf(CXv,CYv+1000,0)-d0)];}
const CUT_MEMO=new WeakMap();   // walls array → {key, tops}: one classification per camera quadrant, not per opening
function cutTops(l){const [cx,cy]=cutCamSides(),walls=WALLS[l]||[],rooms=allRooms(l).map(e=>e.rm).filter(rm=>rm.poly&&rm.poly.length>2);
  const key=[cx,cy,wallH(l),state.cutH||1500,state.cutNearH||1000,walls.length,walls.reduce((k,r)=>k+r.x0+2*r.y0+3*r.x1+5*r.y1+7*(r.h||0),0).toFixed(1),
    rooms.length,rooms.reduce((k,r)=>k+r.poly.reduce((q,p)=>q+p[0]+3*p[1],0),0).toFixed(1)].join('|'),m=CUT_MEMO.get(walls);
  if(m&&m.key===key)return m.tops;
  const tops=viewWallTops(walls,viewWallClass(walls,rooms,cx,cy),wallH(l),state.cutH||1500,state.cutNearH||1000);
  CUT_MEMO.set(walls,{key,tops});return tops;}
// ---- V4 "Tiszta axo" in the 3D view (docs/views/DECISIONS.md D-V4-1 A) ----
// The scene becomes the view core's drawing of the active level, through the LIVE camera (planToBase),
// so it sits exactly where the normal 3D view draws and the overlay + hit-testing stay valid. Always the
// cutaway (state.cutH / cutNearH). Core sizes are base units at 1× (the core's frame is base / vsK(),
// scaled back up by a transform), like every other literal size here. 3D only: in 2D → normal.
function tisztaOn(){return state.style==='tiszta'&&state.pitch<88;}
let TISZTA_MEMO=null;   // one render per camera + model fingerprint; a hover or a pan reuses it
function tisztaRender(){const L=state.active,f=vsK(),M=viewModel(L),[cx,cy]=cutCamSides(),cut=state.cutH||1500,nearCut=state.cutNearH||1000;
  const key=JSON.stringify([state.rot,state.pitch,SC,W,Hh,state.exploded,L,cut,nearCut,cx,cy,M.H,M.walls,M.rooms.map(r=>[r.poly,r.name,r.num]),
    M.openings,M.objects,M.devices.map(d=>[d.x,d.y,d.h,d.type,d.layer,d.ref,d.side]),M.entry&&M.entry.id]);
  if(TISZTA_MEMO&&TISZTA_MEMO.key===key)return TISZTA_MEMO.R;
  const prj=(x,y,z)=>{const b=planToBase(x,y,dz(L,z));return [b[0]/f,b[1]/f];};
  const R=viewRender({level:L,model:M,camera:{prj,cx,cy},cut,nearCut,yaw:Math.round(camNorm(state.rot)),pitch:Math.round(state.pitch)});
  TISZTA_MEMO={key,R};return R;}
function drawTisztaGeom(){const R=tisztaRender(),S=VIEW_STYLES[R.def.style]||VIEW_STYLES.tiszta;
  return `<g class="vw" transform="scale(${vsK()})" stroke-linejoin="round">${viewDefs(S)}${R.body}</g>`;}
// an opening clipped to its lowered host wall; null when the whole opening sits above the cut
function cutOpening(o){if(o.type==='stairs')return o;const host=opnHost(o);if(!host)return o;
  const top=cutTops(o.level).get(host);if(top==null)return o;
  const win=o.type==='window',wh=o.h||(win?WIN_H:DOOR_H),sill=(o.sill!=null?o.sill:(win?WIN_SILL:0));
  if(sill+wh<=top)return o;if(sill>=top-1)return null;
  return Object.assign({},o,{h:top-sill});}
function drawNormalGeom(){const faces=[];const wm=state.wallMode;const raised=[];
  const op=wm==='solid'||wm==='cutaway'?1:wm==='translucent'?0.5:0;
  for(const l of ORD){if(!state.levels[l])continue;const fz=dz(l,0);
    if(SLAB[l])pushFloor(faces,SLAB[l],fz,'#dedcd3','#8f8a80',null,1);
    else (ROOMSB[l]||[]).forEach((rm,i)=>{if(state.soloRoom&&!soloRoomIs({src:'B',i,level:l}))return;pushFloor(faces,rm.poly,fz,rm.fill,'#8f8a80',null,1);});
    data.floors.forEach((fl,i)=>{if(fl.level!==l||!layerShows(fl,'build')||fl.stage==='outline')return;if(state.soloRoom&&!soloRoomIs({src:'F',i,level:l}))return;const n0=faces.length;pushFloor(faces,fl.poly,fz+(fl.z||0),fl.fill||'#e2ddd0','#8f8a80',null,1);lyrFaces(faces,n0,fl,'floor');});
    if(GHOST[l])pushFloor(faces,GHOST[l],fz,'#000000','#8a857b','7 6',0.07);
    if(slbT(l)>0)slbPushFaces(faces,l,fz);                 // födém: the slab body under this level (08p)
    // álmennyezet: a translucent plane at its own height, per room where it applies
    if(state.showDropCeil!==false){
      const dl=DROPC[l]||0;
      const dcC=state.dropCol||'#cfd8dc',dcO=(state.dropOp!=null?state.dropOp:50)/100;
      (ROOMSB[l]||[]).forEach((rm,i)=>{const mm=dropCeilMm(l,rm);if(!mm)return;
        if(state.soloRoom&&!soloRoomIs({src:'B',i,level:l}))return;
        pushFloor(faces,rm.poly,fz+mm,dcC,'#8fa0a8','4 3',dcO);});
      data.floors.forEach((fl,i)=>{const mm=dropCeilMm(l,fl);if(!mm)return;
        if(fl.level!==l||!layerShows(fl,'build'))return;
        if(state.soloRoom&&!soloRoomIs({src:'F',i,level:l}))return;
        const n0=faces.length;pushFloor(faces,fl.poly,fz+mm,dcC,'#8fa0a8','4 3',dcO);lyrFaces(faces,n0,fl,'floor');});}
    if(wm!=='hidden'){const wrs=(WALLS[l]||[]).filter(r=>layerShows(r,'wall')&&soloWallOk(r,l));
      const merge=wallMergeOn()&&wm!=='hidden';   // U7: was solid-only, so in the default translucent mode the box did nothing
      const ct=wm==='cutaway'?cutTops(l):null,wTop=r=>(r.z0||0)+(r.h||wallH(l)),zTop=r=>fz+(ct?Math.min(wTop(r),ct.get(r)):wTop(r));   // V3
      const sibs=merge?wrs.map((r,k)=>({r,k,z0:fz+(r.z0||0),z1:zTop(r)})):null;
      const flat=merge&&state.pitch>=88;
      wrs.forEach((r,k)=>{if(zTop(r)<=fz+(r.z0||0)+1)return;const n0=faces.length;pushBox(faces,r,fz+(r.z0||0),zTop(r),op,false,merge?{sibs,flat,clip:op<1,k}:null);lyrFaces(faces,n0,r,'wall');});
      // from above, one contour around the whole wall body instead of a line per rectangle
      if(flat)rectsUnionSegs(wrs).forEach(g=>{const zt=fz+wallH(l);
        faces.push({pts:[[g[0],g[1],zt],[g[2],g[3],zt]],fill:'none',stroke:'#514c43',op:1,dash:null,key:depthOf((g[0]+g[2])/2,(g[1]+g[3])/2,zt)+40});});}
    // from straight above you cannot see height, so mark anything raised off the floor
    if(state.flat||state.pitch>=88){
      for(const r of WALLS[l])if((r.z0||0)>0&&layerShows(r,'wall')&&soloWallOk(r,l))raised.push({r,mm:r.z0,kind:'w',l});
      data.floors.forEach((fl,i)=>{if(fl.level===l&&(fl.z||0)>0&&layerShows(fl,'build'))raised.push({fl,mm:fl.z,kind:'f',l});});}
    for(const rf of (ROOFS[l]||[]))pushRoof(faces,rf,l);}
  if(state.style!=='whiteout')for(const o0 of data.openings)if(state.levels[o0.level]&&layerShows(o0,'build')&&soloOk(o0.x,o0.y,o0.level)){
    const o=wm==='cutaway'?cutOpening(o0):o0;if(!o)continue;const n0=faces.length;pushOpening(faces,o);lyrFaces(faces,n0,o0,'build');}
  for(const rf of (data.roofs||[]))if(state.levels[rf.level]&&layerShows(rf,'build')){const n0=faces.length;
    pushUserRoof(faces,rf,selected&&selected.t==='roofs'&&data.roofs[selected.i]===rf);lyrFaces(faces,n0,rf,'roof');}
  for(const o of data.objects)if(state.levels[o.level]&&layerShows(o,'object')&&soloOk(o.x,o.y,o.level)&&!(isGenObject(o)&&!genObjectsVisible())){const n0=faces.length;
    pushObj(faces,o,selected&&selected.t==='objects'&&data.objects[selected.i]===o);lyrFaces(faces,n0,o,'object');}
  if(typeof stkBoxes==='function')for(const o of stkBoxes())if(state.levels[o.level]&&soloOk(o.x,o.y,o.level)){const n0=faces.length;pushObj(faces,o,false);lyrFaces(faces,n0,o,'device');}   // derived 3D boxes of stack devices
  pushRefBuildings(faces);
  // Floors are the flat ground plane at z=0 — they never occlude raised solids that rest on them.
  // Painter's algorithm on centroid depth fails when a big floor's centroid is nearer than an object's,
  // so we draw all horizontal ground faces FIRST (as a background), then depth-sort only the raised solids.
  const floorFaces=faces.filter(f=>f.ground),solidFaces=faces.filter(f=>!f.ground);
  solidFaces.sort((a,b)=>a.key-b.key);
  const ordered=floorFaces.concat(solidFaces);
  let s='';for(const f of ordered){if(f.op===0)continue;
    if(f.raw){s+=f.lop?`<g opacity="${lyrOpStr(f.lop)}">${f.raw}</g>`:f.raw;continue;}   // G1: an opening's plan symbol
    const fo=f.op<1?` fill-opacity="${f.op}"`:'';
    const d=f.dash?` stroke-dasharray="${f.dash}"`:'',lo=f.lop?` opacity="${lyrOpStr(f.lop)}"`:'';   // lop = layer opacity (05l)
    s+=`<polygon points="${p2b(f.pts)}" fill="${f.fill}"${fo} stroke="${f.stroke}" stroke-width="${nvSW(f.sw||NV_PEN.edge)}"${d}${lo}/>`;}
  s+=raisedMarks(raised);
  return s+isoGridSvg();}
// 2D badge for anything that starts above the floor (lebegő fal / dobogó) — otherwise invisible from above
function raisedMarks(list){if(!list||!list.length)return '';let s='';
  list.forEach(it=>{const fz=dz(it.l,0);
    if(it.kind==='w'){const r=it.r,foot=[[r.x0,r.y0],[r.x1,r.y0],[r.x1,r.y1],[r.x0,r.y1]];
      s+=`<polygon points="${p2b(foot.map(q=>[q[0],q[1],fz]))}" fill="none" stroke="#c0530f" stroke-width="${vsP(1.2)}" stroke-dasharray="${vsDash('7 4')}"/>`;
      const c=planToBase((r.x0+r.x1)/2,(r.y0+r.y1)/2,fz);
      s+=`<text x="${c[0]}" y="${c[1]+vsP(3)}" font-size="${vsP(9.5)}" text-anchor="middle" fill="none" stroke="#fff" stroke-width="${vsP(2.6)}" stroke-linejoin="round">↑${Math.round(it.mm)}</text>`
        +`<text x="${c[0]}" y="${c[1]+vsP(3)}" font-size="${vsP(9.5)}" text-anchor="middle" fill="#c0530f">↑${Math.round(it.mm)}</text>`;}
    else{const pl=it.fl.poly,b=polyBBox(pl),c=planToBase((b.x0+b.x1)/2,(b.y0+b.y1)/2,fz);
      s+=`<polygon points="${p2b(pl.map(q=>[q[0],q[1],fz]))}" fill="none" stroke="#c0530f" stroke-width="${vsP(1.2)}" stroke-dasharray="${vsDash('7 4')}"/>`
        +`<text x="${c[0]}" y="${c[1]-vsP(14)}" font-size="${vsP(9.5)}" text-anchor="middle" fill="none" stroke="#fff" stroke-width="${vsP(2.6)}" stroke-linejoin="round">↑${Math.round(it.mm)} dobogó</text>`
        +`<text x="${c[0]}" y="${c[1]-vsP(14)}" font-size="${vsP(9.5)}" text-anchor="middle" fill="#c0530f">↑${Math.round(it.mm)} dobogó</text>`;}});
  return s;}
let refB=[];
function pushRefBuildings(faces){refB.forEach(rb=>{if(!rb.visible)return;const o=rb.b,dx=rb.dx||0,dy=rb.dy||0;
  const lh=o.heights||{basement:2500,ground:2700,upper:2700};
  ORD.forEach(l=>{if(!state.levels[l])return;
    let fz=0;for(const k of ORD){if(k===l)break;fz+=(lh[k]||0)+(state.exploded?GAP:0);}
    const shift=p=>[p[0]+dx,p[1]+dy];
    const slab=o.slabs&&o.slabs[l];
    if(slab)pushFloor(faces,slab.map(shift),fz,'#e9e7e0','#b3ada0',null,0.45);
    ((o.rooms&&o.rooms[l])||[]).forEach(rm=>pushFloor(faces,rm.poly.map(shift),fz,'#e9e7e0','#b3ada0',null,0.45));
    ((o.walls&&o.walls[l])||[]).forEach(a=>{const r=wr(a);
      pushBox(faces,{x0:r.x0+dx,y0:r.y0+dy,x1:r.x1+dx,y1:r.y1+dy},fz,fz+(r.h||lh[l]||2700),0.45,true);});});});}
function renderRefList(){const el=$('refList');if(!el)return;
  el.innerHTML=refB.map((rb,i)=>`<div class="lrow"><button data-rv="${i}">${rb.visible?'👁':'🚫'}</button>`
    +`<span style="font-size:11.5px;flex:1">${esc(rb.b.name||('Terv '+(i+1)))}</span>`
    +`<input type="number" data-rx="${i}" value="${rb.dx||0}" title="eltolás X" style="width:56px">`
    +`<input type="number" data-ry="${i}" value="${rb.dy||0}" title="eltolás Y" style="width:56px">`
    +`<button data-rd="${i}">✕</button></div>`).join('');
  el.querySelectorAll('[data-rv]').forEach(b=>b.onclick=()=>{refB[+b.dataset.rv].visible=!refB[+b.dataset.rv].visible;renderRefList();draw();});
  el.querySelectorAll('[data-rx]').forEach(i=>i.onchange=()=>{refB[+i.dataset.rx].dx=+i.value||0;draw();});
  el.querySelectorAll('[data-ry]').forEach(i=>i.onchange=()=>{refB[+i.dataset.ry].dy=+i.value||0;draw();});
  el.querySelectorAll('[data-rd]').forEach(b=>b.onclick=()=>{refB.splice(+b.dataset.rd,1);renderRefList();draw();});}
function addRefBuilding(o){refB.push({b:o,visible:true,dx:0,dy:0});renderRefList();draw();}
function objCorners(o){const c=Math.cos(o.ang||0),sn=Math.sin(o.ang||0),hw=(o.w||600)/2,hd=(o.d||600)/2;
  const P=(u,v)=>[o.x+c*u-sn*v, o.y+sn*u+c*v];
  const a=P(-hw,-hd),b=P(hw,-hd),cc=P(hw,hd),dd=P(-hw,hd);
  const z0=dz(o.level,o.z||0), z1=z0+(o.ht||600);
  return [[a[0],a[1],z0],[b[0],b[1],z0],[cc[0],cc[1],z0],[dd[0],dd[1],z0],
          [a[0],a[1],z1],[b[0],b[1],z1],[cc[0],cc[1],z1],[dd[0],dd[1],z1]];}
function objFootprint(o){const v=objCorners(o);return [v[0],v[1],v[2],v[3]];}
function pushObj(faces,o,sel){const v=objCorners(o);
  const zbias=18+(o.zord||0)*1000; // per-object draw-order override (above/below coplanar features)
  for(const fi of FACES){const pts=fi.map(i=>v[i]);const n0=newell(pts);if(!faceVisible(n0))continue;
    const n=rotN(n0,state.rot);
    // bias by the object's own centre depth (not each face's) so the whole box sorts as a unit vs the floor → no per-face flicker
    faces.push({pts,fill:shade(hexToRgb(o.color||'#b6a894'),n),stroke:sel?'#e30613':'#6f6455',sw:sel?NV_PEN.sel:NV_PEN.edge,op:0.96,key:depthOf(o.x,o.y,dz(o.level,(o.z||0)+(o.ht||600)/2))+zbias});}}
// ================= BLUEPRINT (hivatalos alaprajz) RENDER =================
function polyArea(poly){let a=0;for(let i=0,j=poly.length-1;i<poly.length;j=i++)a+=(poly[j][0]*poly[i][1]-poly[i][0]*poly[j][1]);return Math.abs(a/2);}
// Hungarian blueprint door symbols. variant bit1 = hinge at the far jamb, bit0 = which side it opens to.
// ---------------------------------------------------------------------------
// PAGE SCALE. A blueprint is drawn at a drawing scale (M 1:50), so its pen
// weights and text are PAPER millimetres, not screen units: a 0.5 mm pen at
// 1:50 covers 25 mm of building. Everything below goes through bpSW/bpFS/bpG,
// which is why a 100 mm partition finally reads as a 100 mm partition.
// state.bpFine is the user's taste multiplier on top (1 = ISO).
// ---------------------------------------------------------------------------
const BP_SCALES=[20,25,50,75,100,200];
const BP_PEN={wall:0.5,body:0.35,thin:0.25,fine:0.18,hair:0.13};
const BP_TXT={title:4.5,room:3.5,body:2.5,small:1.8};
function bpScaleN(){const v=+state.bpScale;return v>0?v:50;}
function bpFine(){const v=+state.bpFine;return v>0?v:1;}
function bpG(mm){return mm*bpScaleN()/50;}          // a model-mm constant tuned at 1:50, kept paper-constant
function bpU(paperMm){return paperMm*bpScaleN()*SC*bpFine();}   // paper mm → base units
function bpSW(paperMm){return bpU(paperMm).toFixed(3);}          // stroke-width
function bpFS(paperMm){return bpU(paperMm).toFixed(2);}          // font-size
// The modelling view is drawn to the SAME drawing scale. Its pens are lighter than the
// blueprint's (it is a working view, not a plot) but they are still paper millimetres, so a
// 100 mm partition is no longer outlined with a 22 mm line and a room name is no longer half
// a metre tall. That proportion — fat outlines, giant labels — was the whole toy-brick look.
const NV_PEN={thick:0.35,edge:0.25,soft:0.18,sel:0.5};      // paper mm
const NV_TXT={room:3.5};                                     // paper mm, the room name
function nvSW(paperMm){return bpU(paperMm).toFixed(3);}      // paper mm → base units
function nvMM(paperMm){return paperMm*bpScaleN();}           // paper mm → model mm (label space)
function bpDefs(){const p=bpU(1.3).toFixed(2);                   // hatch pitch, paper mm
  return `<defs><pattern id="bph" width="${p}" height="${p}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`
    +`<rect width="${p}" height="${p}" fill="#fff"/><line x1="0" y1="0" x2="0" y2="${p}" stroke="#111" stroke-width="${bpSW(BP_PEN.hair)}"/></pattern></defs>`;}
const BP_DOOR_PEN={c:'#111',sw:bpSW,body:BP_PEN.body,thin:BP_PEN.thin,wall:BP_PEN.wall,fill:'#fff',arc:''};
// pen = the pen set: the blueprint by default; the modelling view (G1, opnSymbol) passes lighter pens and a dashed swing
function bpDoorSymbol(q,W,o,wdt,z,corners,pen){pen=pen||BP_DOOR_PEN;   // not P: the roll-up drum loop has a local P
  const [a,b2,c2,d2]=corners;const kind=doorKind(o);
  let s=`<polyline points="${p2b([[a[0],a[1],z],[d2[0],d2[1],z]])}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.body)}"/>`
       +`<polyline points="${p2b([[b2[0],b2[1],z],[c2[0],c2[1],z]])}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.body)}"/>`;
  const hingeAtStart=!((o.variant||0)&2), side=((o.variant||0)&1)?1:-1;
  const ux=W.horiz?1:0, uy=W.horiz?0:1, px=W.horiz?0:1, py=W.horiz?1:0;
  const cxm=(q.x0+q.x1)/2, cym=(q.y0+q.y1)/2, th=W.horiz?(q.y1-q.y0):(q.x1-q.x0);
  const u0=[W.horiz?q.x0:cxm, W.horiz?cym:q.y0], u1=[W.horiz?q.x1:cxm, W.horiz?cym:q.y1];
  const leafArc=(hinge,dirSign,wid)=>{ // leaf line + quarter-circle swing
    const end=[hinge[0]+px*wid*side, hinge[1]+py*wid*side];
    let t=`<polyline points="${p2b([[hinge[0],hinge[1],z],[end[0],end[1],z]])}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.body)}"/>`;
    const arc=[];for(let i=0;i<=10;i++){const k=i/10*Math.PI/2;
      arc.push([hinge[0]+ux*dirSign*wid*Math.sin(k)+px*wid*side*Math.cos(k),
                hinge[1]+uy*dirSign*wid*Math.sin(k)+py*wid*side*Math.cos(k), z]);}
    return t+`<polyline points="${p2b(arc)}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.thin)}"${pen.arc}/>`;};
  const slab=(off,frac,dash)=>{ // a leaf drawn as a thin slab parallel to the wall
    const t0=off,t1=off+wdt*frac,d=th*0.32;
    const A=[W.horiz?(q.x0+t0):(cxm-d/2+px*0), W.horiz?(cym-d/2):(q.y0+t0)];
    const w0=W.horiz?(t1-t0):d, h0=W.horiz?d:(t1-t0);
    const pts=W.horiz?[[A[0],cym-d/2+side*th*0.9],[A[0]+w0,cym-d/2+side*th*0.9],[A[0]+w0,cym+d/2+side*th*0.9],[A[0],cym+d/2+side*th*0.9]]
                     :[[cxm-d/2+side*th*0.9,q.y0+t0],[cxm+d/2+side*th*0.9,q.y0+t0],[cxm+d/2+side*th*0.9,q.y0+t1],[cxm-d/2+side*th*0.9,q.y0+t1]];
    return `<polygon points="${p2b(pts.map(pp=>[pp[0],pp[1],z]))}" fill="${pen.fill}" stroke="${pen.c}" stroke-width="${pen.sw(pen.body)}"${dash?' stroke-dasharray="'+vsDash('5 3')+'"':''}/>`;};
  const arrow=(frac)=>{ // sliding direction arrow along the wall
    const t0=wdt*0.2,t1=wdt*0.8,off=side*th*1.5;
    const A=W.horiz?[q.x0+t0,cym+off]:[cxm+off,q.y0+t0], B=W.horiz?[q.x0+t1,cym+off]:[cxm+off,q.y0+t1];
    const hx=(B[0]-A[0])*0.12,hy=(B[1]-A[1])*0.12,nx=px*wdt*0.05,ny=py*wdt*0.05;
    return `<polyline points="${p2b([[A[0],A[1],z],[B[0],B[1],z]])}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.thin)}"/>`
      +`<polyline points="${p2b([[B[0]-hx+nx,B[1]-hy+ny,z],[B[0],B[1],z],[B[0]-hx-nx,B[1]-hy-ny,z]])}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.thin)}"/>`;};
  const label=(txt)=>{const b=planToBase(cxm+px*side*th*2.4,cym+py*side*th*2.4,z);
    return `<text x="${b[0]}" y="${b[1]}" font-size="${bpFS(BP_TXT.small)}" text-anchor="middle" fill="${pen.c}">${esc(txt)}</text>`;};
  if(kind==='opening')return s;                                   // bare structural opening: reveals only
  if(kind==='hinged'||kind==='fire'){
    s+=leafArc(hingeAtStart?u0:u1,hingeAtStart?1:-1,wdt);
    if(kind==='fire')s+=label('EI');
    return s;}
  if(kind==='double'){                                            // two leaves, one from each jamb
    s+=leafArc(u0,1,wdt/2)+leafArc(u1,-1,wdt/2);return s;}
  if(kind==='folding'){                                           // concertina: zigzag across the opening
    const n=4,zz=[];for(let i=0;i<=n;i++){const t=i/n*wdt,dpt=(i%2?1:0)*th*0.9*side;
      zz.push([W.horiz?(q.x0+t):(cxm+dpt), W.horiz?(cym+dpt):(q.y0+t), z]);}
    s+=`<polyline points="${p2b(zz)}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.body)}"/>`;return s;}
  if(kind==='sliding'){s+=slab(0,1,false)+arrow();return s;}       // leaf parked in front of the wall
  if(kind==='pocket'){                                             // leaf disappears into the wall: dashed
    s+=slab(0,1,true)+arrow();
    const t0=(hingeAtStart?-wdt:wdt);
    return s;}
  if(kind==='garage'){                                             // sectional door: dashed leaf + travel arrow
    s+=slab(0,1,true)+arrow()+label('GK');return s;}
  if(kind==='rollup'){                                             // roll-up: the drum sits INSIDE the room
    const th2=th*0.55,inSide=side;                                 // shown on the room side of the wall
    const c0=[W.horiz?q.x0:(cxm+inSide*th2),W.horiz?(cym+inSide*th2):q.y0];
    const c1=[W.horiz?q.x1:(cxm+inSide*th2),W.horiz?(cym+inSide*th2):q.y1];
    s+=`<polyline points="${p2b([[c0[0],c0[1],z],[c1[0],c1[1],z]])}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.wall)}"/>`;
    // the coiled drum, drawn as two arcs at the opening's ends
    [[c0,1],[c1,-1]].forEach(pair=>{const P=pair[0],dir=pair[1],rr=th*0.42,arc=[];
      for(let i=0;i<=12;i++){const k=i/12*Math.PI*1.6;
        arc.push([P[0]+ux*dir*rr*Math.sin(k)*0.5+px*inSide*rr*(1-Math.cos(k))*0.5,
                  P[1]+uy*dir*rr*Math.sin(k)*0.5+py*inSide*rr*(1-Math.cos(k))*0.5,z]);}
      s+=`<polyline points="${p2b(arc)}" fill="none" stroke="${pen.c}" stroke-width="${pen.sw(pen.thin)}"/>`;});
    // the slat pack, hatched, partially projecting into the room
    const n2=6,zz=[];for(let i=0;i<=n2;i++){const t=i/n2;
      const A=[c0[0]+(c1[0]-c0[0])*t,c0[1]+(c1[1]-c0[1])*t];
      zz.push(`<line x1="${planToBase(A[0],A[1],z)[0]}" y1="${planToBase(A[0],A[1],z)[1]}" x2="${planToBase(A[0]+px*inSide*th*0.3,A[1]+py*inSide*th*0.3,z)[0]}" y2="${planToBase(A[0]+px*inSide*th*0.3,A[1]+py*inSide*th*0.3,z)[1]}" stroke="${pen.c}" stroke-width="${pen.sw(pen.thin)}"/>`);}
    s+=zz.join('')+label('RK ↑');return s;}
  return s;}
function bpWallSpans(r,level){const horiz=(r.x1-r.x0)>=(r.y1-r.y0);
  const len=horiz?(r.x1-r.x0):(r.y1-r.y0),thick=horiz?(r.y1-r.y0):(r.x1-r.x0);
  const cx=(r.x0+r.x1)/2,cy=(r.y0+r.y1)/2,spans=[];
  data.openings.forEach(o=>{if(o.level!==level||o.type==='stairs'||!layerShows(o,'build'))return;
    const u=horiz?(o.x-r.x0):(o.y-r.y0), off=horiz?Math.abs(o.y-cy):Math.abs(o.x-cx);
    if(off>thick/2+220)return;const w=o.w||(o.type==='window'?WIN_W:DOOR_W);
    const u0=u-w/2,u1=u+w/2;if(u1<40||u0>len-40)return;
    spans.push({u0:Math.max(0,u0),u1:Math.min(len,u1),o});});
  spans.sort((a,b)=>a.u0-b.u0);return {horiz,len,thick,spans};}
function bpSeg(r,horiz,u0,u1){return horiz?{x0:r.x0+u0,y0:r.y0,x1:r.x0+u1,y1:r.y1}:{x0:r.x0,y0:r.y0+u0,x1:r.x1,y1:r.y0+u1};}
function bpRect(q,z){return p2b([[q.x0,q.y0,z],[q.x1,q.y0,z],[q.x1,q.y1,z],[q.x0,q.y1,z]]);}
function bpTick(x,y,z,ang){const L=bpG(95);const a=[x-Math.cos(ang)*L,y-Math.sin(ang)*L,z],b=[x+Math.cos(ang)*L,y+Math.sin(ang)*L,z];
  return `<polyline points="${p2b([a,b])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.thin)}"/>`;}
function bpTxt(x,y,z,txt,size,weight,anchor,dy){const b=planToBase(x,y,z);
  return `<text x="${b[0].toFixed(1)}" y="${(b[1]+(dy||0)).toFixed(1)}" font-size="${bpFS(size)}" font-weight="${weight||400}" text-anchor="${anchor||'middle'}" fill="#111" font-family="Arial,Segoe UI">${esc(txt)}</text>`;}
function bpDimChain(vals,fixed,axis,z,flip){ // axis 'x': stations along x at y=fixed
  if(vals.length<2)return '';let s='';const a=axis==='x'?[vals[0],fixed]:[fixed,vals[0]],b=axis==='x'?[vals[vals.length-1],fixed]:[fixed,vals[vals.length-1]];
  s+=`<polyline points="${p2b([[a[0],a[1],z],[b[0],b[1],z]])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.thin)}"/>`;
  const tickAng=axis==='x'?Math.PI/4:-Math.PI/4;
  vals.forEach(v=>{const px=axis==='x'?v:fixed,py=axis==='x'?fixed:v;s+=bpTick(px,py,z,tickAng);});
  for(let i=1;i<vals.length;i++){const d=Math.round(vals[i]-vals[i-1]);if(d<60)continue;
    const m=(vals[i]+vals[i-1])/2,px=axis==='x'?m:fixed,py=axis==='x'?fixed:m;
    s+=bpTxt(px,py,z,(d/1000).toFixed(2).replace('.',','),BP_TXT.body,400,'middle',bpU(flip?3:-1.2));}
  return s;}
// a stair in plan: outline, treads, walking line. cut (V9a/b Alaprajz): treads whose top (i × riser) is above it are
// dashed and a break line crosses the stair at the cut tread; without a cut the blueprint drawing, byte for byte
function bpStairsSvg(o,z,level,cut){let s='';
  const riser=o.riser||RISER,Wd=o.w||STAIR_W,going=o.going||GOING,n=Math.max(3,Math.round((o.h||wallH(level))/riser));
  const d=[Math.cos(o.ang),Math.sin(o.ang)],p=[-Math.sin(o.ang),Math.cos(o.ang)],rev=(o.variant&1)?-1:1;
  const P=(u,v)=>[o.x+d[0]*u*rev+p[0]*v, o.y+d[1]*u*rev+p[1]*v, z];
  s+=`<polygon points="${p2b([P(0,0),P(n*going,0),P(n*going,Wd),P(0,Wd)])}" fill="#fff" stroke="#111" stroke-width="${bpSW(BP_PEN.body)}"/>`;
  for(let i=1;i<n;i++){const hid=cut!=null&&i*riser>cut;
    s+=`<polyline points="${p2b([P(i*going,0),P(i*going,Wd)])}" fill="none" stroke="#111" stroke-width="${bpSW(hid?BP_PEN.hair:BP_PEN.fine)}"${hid?` stroke-dasharray="${bpU(1.2).toFixed(3)} ${bpU(.8).toFixed(3)}" class="ap-tread-hid"`:cut!=null?' class="ap-tread"':''}/>`;}
  s+=`<polyline points="${p2b([P(going*0.6,Wd/2),P(n*going-going*0.6,Wd/2)])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.thin)}"/>`;
  if(cut!=null){const k=Math.floor(cut/riser);if(k>0&&k<n)
    s+=`<polyline class="ap-break" points="${p2b([P(k*going,0),P((k+0.4)*going,Wd*0.45),P((k+0.6)*going,Wd*0.55),P((k+1)*going,Wd)])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.fine)}"/>`;}
  return s;}
function bpBBox(level){let b={x0:1e9,y0:1e9,x1:-1e9,y1:-1e9},any=false;
  const add=p=>{b.x0=Math.min(b.x0,p[0]);b.x1=Math.max(b.x1,p[0]);b.y0=Math.min(b.y0,p[1]);b.y1=Math.max(b.y1,p[1]);any=true;};
  (WALLS[level]||[]).forEach(r=>{add([r.x0,r.y0]);add([r.x1,r.y1]);});
  (ROOMSB[level]||[]).forEach(rm=>rm.poly.forEach(add));
  data.floors.forEach(fl=>{if(fl.level===level)fl.poly.forEach(add);});
  return any?b:null;}
function drawBlueprintGeom(){return state.pitch>=88?drawBlueprintPlan():drawBlueprintIso();}
function drawBlueprintPlan(){const level=state.active;const z=dz(level,0);
  let s=bpDefs();
  // ---- floors (white) ----
  const rooms=[];
  (ROOMSB[level]||[]).forEach((rm,i)=>{if(state.soloRoom&&!soloRoomIs({src:'B',i,level}))return;rooms.push(rm);});
  data.floors.forEach((fl,i)=>{if(fl.level!==level)return;if(state.soloRoom&&!soloRoomIs({src:'F',i,level}))return;rooms.push(fl);});
  rooms.forEach(rm=>{s+=`<polygon points="${p2b(rm.poly.map(p=>[p[0],p[1],z]))}" fill="#fff" stroke="#111" stroke-width="${bpSW(BP_PEN.thin)}"/>`;});
  // ---- objects as thin plan outlines ----
  data.objects.forEach(o=>{if(o.level!==level||!layerShows(o,'object'))return;if(isGenObject(o)&&!genObjectsVisible())return;
    s+=lyrWrap(o,'object',`<polygon points="${p2b(objFootprint(o))}" fill="#fff" stroke="#111" stroke-width="${bpSW(BP_PEN.body)}"/>`);});
  // ---- walls: hatched, openings cut out, drawn as ONE merged body ----
  // The hatched pieces are filled first with no outline of their own; the contour is then
  // drawn from the union of those pieces, so the seams where walls overlap or butt together
  // never appear and the corners close symmetrically. The walls themselves are not modified.
  const wgr={};   // layer opacity → its wall pieces; at 100 % there is one group and the output is unchanged
  (WALLS[level]||[]).forEach(r=>{if(!layerShows(r,'wall')||!soloWallOk(r,level))return;
    const wo=lyrOp(r,'wall'),G=wgr[wo]||(wgr[wo]={wpc:[],sym:''}),wpc=G.wpc;
    const W=bpWallSpans(r,level);let u=0;
    W.spans.forEach(sp=>{if(sp.u0-u>1)wpc.push(bpSeg(r,W.horiz,u,sp.u0));u=Math.max(u,sp.u1);});
    if(W.len-u>1)wpc.push(bpSeg(r,W.horiz,u,W.len));
    // opening symbols in the gaps
    W.spans.forEach(sp=>{const q=bpSeg(r,W.horiz,sp.u0,sp.u1),o=sp.o,wdt=sp.u1-sp.u0;
      G.sym+=`<polygon points="${bpRect(q,z)}" fill="#fff" stroke="none"/>`;
      const a=W.horiz?[q.x0,q.y0]:[q.x0,q.y0],b2=W.horiz?[q.x1,q.y0]:[q.x0,q.y1],
            c2=W.horiz?[q.x1,q.y1]:[q.x1,q.y1],d2=W.horiz?[q.x0,q.y1]:[q.x1,q.y0];
      if(o.type==='window'){const m0=W.horiz?[q.x0,(q.y0+q.y1)/2]:[(q.x0+q.x1)/2,q.y0],m1=W.horiz?[q.x1,(q.y0+q.y1)/2]:[(q.x0+q.x1)/2,q.y1];
        G.sym+=`<polyline points="${p2b([[a[0],a[1],z],[b2[0],b2[1],z]])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.body)}"/>`
          +`<polyline points="${p2b([[d2[0],d2[1],z],[c2[0],c2[1],z]])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.body)}"/>`
          +`<polyline points="${p2b([[m0[0],m0[1],z],[m1[0],m1[1],z]])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.thin)}"/>`;}
      else G.sym+=bpDoorSymbol(q,W,o,wdt,z,[a,b2,c2,d2]);});});
  // the merged body: hatch with no seams, then one contour around the union
  Object.keys(wgr).forEach(k=>{const G=wgr[k],wpc=G.wpc,s0=s.length;
  wpc.forEach(q=>{s+=`<polygon points="${bpRect(q,z)}" fill="url(#bph)" stroke="none"/>`;});
  s+=G.sym;
  rectsUnionSegs(wpc).forEach(g=>{s+=`<polyline points="${p2b([[g[0],g[1],z],[g[2],g[3],z]])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.wall)}" stroke-linecap="square"/>`;});
  s=lyrWrapOp(s,s0,+k);});
  // ---- stairs in plan: treads + direction arrow ----
  data.openings.forEach(o=>{if(o.level!==level||o.type!=='stairs'||!layerShows(o,'build'))return;
    const s0=s.length;s+=bpStairsSvg(o,z,level);
    s=lyrWrapFrom(s,s0,o,'build');});
  // ---- room labels: NAME / burkolat / area ----
  if(state.showRoomText)rooms.forEach(rm=>{if(rm.noText)return;
    let cx=0,cy=0;rm.poly.forEach(p=>{cx+=p[0];cy+=p[1];});cx/=rm.poly.length;cy/=rm.poly.length;
    const ar=(polyArea(rm.poly)/1e6).toFixed(2).replace('.',',');
    s+=bpTxt(cx,cy,z,(rm.name||'HELYISÉG').toUpperCase(),BP_TXT.room,700,'middle',bpU(-1.2));
    if(rm.mat!==undefined?rm.mat:true)s+=bpTxt(cx,cy,z,rm.mat||'hidegburkolat',BP_TXT.body,400,'middle',bpU(2.2));
    s+=bpTxt(cx,cy,z,ar+' m²',BP_TXT.body,400,'middle',bpU(5));});
  // ---- dimension chains ----
  const bb=bpBBox(level);
  if(bb&&state.bp.dims){const xs=new Set(),ys=new Set();
    (WALLS[level]||[]).forEach(r=>{xs.add(Math.round(r.x0));xs.add(Math.round(r.x1));ys.add(Math.round(r.y0));ys.add(Math.round(r.y1));});
    data.openings.forEach(o=>{if(o.level!==level||o.type==='stairs')return;const w=o.w||DOOR_W;
      if(Math.abs(o.ang)<0.1||Math.abs(Math.abs(o.ang)-Math.PI)<0.1){xs.add(Math.round(o.x-w/2));xs.add(Math.round(o.x+w/2));}
      else{ys.add(Math.round(o.y-w/2));ys.add(Math.round(o.y+w/2));}});
    const X=[...xs].sort((a,b)=>a-b),Y=[...ys].sort((a,b)=>a-b);
    s+=bpDimChain(X,bb.y0-900,'x',z,false);
    s+=bpDimChain([bb.x0,bb.x1],bb.y0-1900,'x',z,false);
    s+=bpDimChain(Y,bb.x0-900,'y',z,false);
    s+=bpDimChain([bb.y0,bb.y1],bb.x0-1900,'y',z,false);}
  // ---- north arrow ----
  if(bb){const nx=bb.x1+2200,ny=bb.y0+300;
    s+=`<polyline points="${p2b([[nx,ny+900,z],[nx,ny-900,z]])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.body)}"/>`
      +`<polygon points="${p2b([[nx,ny-1150,z],[nx-260,ny-500,z],[nx+260,ny-500,z]])}" fill="#111"/>`
      +bpTxt(nx,ny-1500,z,'É',BP_TXT.room,700,'middle',0);}
  // ---- title block ----
  if(bb&&state.bp.title){const tx=bb.x0,ty=bb.y0-3400;
    const L=[[state.bp.proj||(B&&B.name)||'LAKÓÉPÜLET',BP_TXT.title,700],
             ['Földszinti alaprajz — '+level,BP_TXT.body,400],
             [state.bp.addr||'',BP_TXT.small,400],[state.bp.by||'Varler Group',BP_TXT.small,400]];
    let dy=0;L.forEach(l=>{if(!l[0])return;s+=bpTxt(tx,ty,z,l[0],l[1],l[2],'start',bpU(dy));dy+=l[1]+1.4;});}
  return s;}
function pushBpBox(faces,r,z0,z1,hatchTop){const v=boxCorners(r,z0,z1);
  FACES.forEach((fi,idx)=>{const pts=fi.map(i=>v[i]);if(!faceVisible(newell(pts)))return;
    let cx=0,cy=0,cz=0;pts.forEach(p=>{cx+=p[0];cy+=p[1];cz+=p[2];});cx/=4;cy/=4;cz/=4;
    faces.push({pts,fill:(idx===0&&hatchTop)?'url(#bph)':'#fff',op:1,stroke:'#111',sw:idx===0?BP_PEN.wall:BP_PEN.body,key:depthOf(cx,cy,cz)});});}
function bpFloorLabel(rm,level){let cx=0,cy=0;rm.poly.forEach(p=>{cx+=p[0];cy+=p[1];});cx/=rm.poly.length;cy/=rm.poly.length;
  const z=dz(level,0),O=planToBase(cx,cy,z),Ex=planToBase(cx+1000,cy,z),Ey=planToBase(cx,cy+1000,z);
  let ax=(Ex[0]-O[0])/1000,ay=(Ex[1]-O[1])/1000,bx=(Ey[0]-O[0])/1000,by=(Ey[1]-O[1])/1000;
  const flip=(ax*by-ay*bx<0);
  if(flip){bx=-bx;by=-by;}
  const th=state.labelRot*Math.PI/180,cs=Math.cos(th),sn=Math.sin(th);
  const rax=ax*cs+bx*sn,ray=ay*cs+by*sn,rbx=-ax*sn+bx*cs,rby=-ay*sn+by*cs;
  const ar=(polyArea(rm.poly)/1e6).toFixed(2).replace('.',','),
        ttl=((rm.num?rm.num+'  ':'')+(rm.name||'HELYISÉG')).toUpperCase(),mat=rm.mat||'hidegburkolat';
  // the official view labels at 430 mm, bigger still than the modelling view — same fit, same reason
  const sz=lblFit(430*state.labelSize,lblBox(rm.poly,cx,cy,state.labelRot,flip),
    [{t:ttl,k:1,by:-0.5,em:LBL_EM.title},{t:mat,k:0.78,by:0.55},{t:ar+' m²',k:0.78,by:1.50}]);
  return `<g transform="matrix(${rax},${ray},${rbx},${rby},${O[0]},${O[1]})"><text text-anchor="middle" fill="#111" font-family="Arial,Segoe UI">`
   +`<tspan x="0" dy="${-0.5*sz}" font-size="${sz}" font-weight="700">${esc(ttl)}</tspan>`
   +`<tspan x="0" dy="${1.05*sz}" font-size="${0.78*sz}">${esc(mat)}</tspan>`
   +`<tspan x="0" dy="${0.95*sz}" font-size="${0.78*sz}">${ar} m²</tspan></text></g>`;}
function drawBlueprintIso(){const faces=[];let s=bpDefs();
  for(const l of ORD){if(!state.levels[l])continue;const fz=dz(l,0),H=wallH(l);
    if(SLAB[l])pushFloor(faces,SLAB[l],fz,'#fff','#111',null,1);
    (ROOMSB[l]||[]).forEach((rm,i)=>{if(state.soloRoom&&!soloRoomIs({src:'B',i,level:l}))return;pushFloor(faces,rm.poly,fz,'#fff','#111',null,1);});
    data.floors.forEach((fl,i)=>{if(fl.level!==l||fl.stage==='outline')return;if(state.soloRoom&&!soloRoomIs({src:'F',i,level:l}))return;pushFloor(faces,fl.poly,fz+(fl.z||0),'#fff','#111',null,1);});
    // walls split by openings -> real 3D voids
    (WALLS[l]||[]).forEach(r=>{if(!layerShows(r,'wall')||!soloWallOk(r,l))return;
      const n0=faces.length;
      const wh=r.h||H,wz=fz+(r.z0||0),W=bpWallSpans(r,l);let u=0;
      W.spans.forEach(sp=>{if(sp.u0-u>1)pushBpBox(faces,bpSeg(r,W.horiz,u,sp.u0),wz,wz+wh,true);
        const o=sp.o;
        if(o.type==='window'){const sill=o.sill!=null?o.sill:WIN_SILL,hh=o.h||WIN_H;
          const q=bpSeg(r,W.horiz,sp.u0,sp.u1);
          if(sill>20)pushBpBox(faces,q,wz,wz+sill,false);
          if(wz+sill+hh<wz+wh-20)pushBpBox(faces,q,wz+sill+hh,wz+wh,true);}
        else{const dh=o.h||DOOR_H;const q=bpSeg(r,W.horiz,sp.u0,sp.u1);
          if(wz+dh<wz+wh-20)pushBpBox(faces,q,wz+dh,wz+wh,true);}
        u=Math.max(u,sp.u1);});
      if(W.len-u>1)pushBpBox(faces,bpSeg(r,W.horiz,u,W.len),wz,wz+wh,true);
      lyrFaces(faces,n0,r,'wall');});
    data.objects.forEach(o=>{if(o.level!==l||!layerShows(o,'object'))return;if(isGenObject(o)&&!genObjectsVisible())return;
      const n0=faces.length;
      const v=objCorners(o);FACES.forEach(fi=>{const pts=fi.map(i=>v[i]);if(!faceVisible(newell(pts)))return;
        let cx=0,cy=0,cz=0;pts.forEach(p=>{cx+=p[0];cy+=p[1];cz+=p[2];});cx/=4;cy/=4;cz/=4;
        faces.push({pts,fill:'#fff',op:1,stroke:'#111',sw:BP_PEN.thin,key:depthOf(cx,cy,cz)+18});});
      lyrFaces(faces,n0,o,'object');});
    (data.roofs||[]).forEach(rf=>{if(rf.level!==l)return;roofFaceList(rf).forEach(fc=>{
      if(!faceVisible(newell(fc)))return;let cx=0,cy=0,cz=0;fc.forEach(p=>{cx+=p[0];cy+=p[1];cz+=p[2];});cx/=fc.length;cy/=fc.length;cz/=fc.length;
      faces.push({pts:fc,fill:'#fff',op:1,stroke:'#111',sw:BP_PEN.body,key:depthOf(cx,cy,cz)+30});});});
    (ROOFS[l]||[]).forEach(rf=>{const base=floorDispZ(l);const pts=rf.p.map(q=>[q[0],q[1],base+q[2]]);
      let cx=0,cy=0,cz=0;pts.forEach(p=>{cx+=p[0];cy+=p[1];cz+=p[2];});cx/=pts.length;cy/=pts.length;cz/=pts.length;
      faces.push({pts,fill:'#fff',op:1,stroke:'#111',sw:BP_PEN.body,key:depthOf(cx,cy,cz)+30});});}
  faces.sort((a,b)=>a.key-b.key);
  faces.forEach(f=>{s+=`<polygon points="${p2b(f.pts)}" fill="${f.fill}" stroke="${f.stroke}" stroke-width="${bpSW(f.sw||BP_PEN.body)}"${f.lop?` opacity="${lyrOpStr(f.lop)}"`:''}/>`;});
  // labels on the floor plane
  if(state.showRoomText)for(const l of ORD){if(!state.levels[l])continue;
    (ROOMSB[l]||[]).forEach((rm,i)=>{if(rm.noText||(state.soloRoom&&!soloRoomIs({src:'B',i,level:l})))return;s+=bpFloorLabel(rm,l);});
    data.floors.forEach((fl,i)=>{if(fl.level!==l||!fl.name||fl.noText)return;if(state.soloRoom&&!soloRoomIs({src:'F',i,level:l}))return;s+=bpFloorLabel(fl,l);});}
  // dimension chains lie in the plan (p2b) so they follow the camera
  const level=state.active,z=dz(level,0),bb=bpBBox(level);
  if(bb&&state.bp.dims){const xs=new Set(),ys=new Set();
    (WALLS[level]||[]).forEach(r=>{xs.add(Math.round(r.x0));xs.add(Math.round(r.x1));ys.add(Math.round(r.y0));ys.add(Math.round(r.y1));});
    const X=[...xs].sort((a,b)=>a-b),Y=[...ys].sort((a,b)=>a-b);
    s+=bpDimChain(X,bb.y0-900,'x',z,false)+bpDimChain([bb.x0,bb.x1],bb.y0-1900,'x',z,false)
      +bpDimChain(Y,bb.x0-900,'y',z,false)+bpDimChain([bb.y0,bb.y1],bb.x0-1900,'y',z,false);}
  if(bb){const nx=bb.x1+2200,ny=bb.y0+300;
    s+=`<polyline points="${p2b([[nx,ny+900,z],[nx,ny-900,z]])}" fill="none" stroke="#111" stroke-width="${bpSW(BP_PEN.body)}"/>`
      +`<polygon points="${p2b([[nx,ny-1150,z],[nx-260,ny-500,z],[nx+260,ny-500,z]])}" fill="#111"/>`+bpTxt(nx,ny-1500,z,'É',BP_TXT.room,700,'middle',0);}
  if(bb&&state.bp.title){const tx=bb.x0,ty=bb.y0-3400;
    const L=[[state.bp.proj||(B&&B.name)||'LAKÓÉPÜLET',BP_TXT.title,700],['Alaprajz — '+level,BP_TXT.body,400],[state.bp.addr||'',BP_TXT.small,400],[state.bp.by||'Varler Group',BP_TXT.small,400]];
    let dy=0;L.forEach(l=>{if(!l[0])return;s+=bpTxt(tx,ty,z,l[0],l[1],l[2],'start',bpU(dy));dy+=l[1]+1.4;});}
  return s;}
const ROOFTYPES={flat:'Lapostető',mono:'Félnyeregtető',gable:'Nyeregtető',hip:'Kontytető'};
function roofFaceList(rf){const base=dz(rf.level,0),ov=rf.ovh||0;
  let X0=rf.x0-ov,X1=rf.x1+ov,Y0=rf.y0-ov,Y1=rf.y1+ov;
  const E=base+(rf.eave||2700),R=base+(rf.ridge||4200),sw=(rf.ang||0)===90;
  const P=(x,y,z)=>sw?[ (X0+X1)/2+(y-(Y0+Y1)/2), (Y0+Y1)/2+(x-(X0+X1)/2), z ]:[x,y,z];
  const ym=(Y0+Y1)/2, d=Math.min((Y1-Y0)/2,(X1-X0)/2);
  if(rf.type==='flat')return [[P(X0,Y0,E),P(X1,Y0,E),P(X1,Y1,E),P(X0,Y1,E)]];
  if(rf.type==='mono')return [[P(X0,Y0,R),P(X1,Y0,R),P(X1,Y1,E),P(X0,Y1,E)]];
  if(rf.type==='gable')return [
    [P(X0,Y0,E),P(X1,Y0,E),P(X1,ym,R),P(X0,ym,R)],
    [P(X0,Y1,E),P(X1,Y1,E),P(X1,ym,R),P(X0,ym,R)]];
  return [ // hip
    [P(X0,Y0,E),P(X1,Y0,E),P(X1-d,ym,R),P(X0+d,ym,R)],
    [P(X0,Y1,E),P(X1,Y1,E),P(X1-d,ym,R),P(X0+d,ym,R)],
    [P(X0,Y0,E),P(X0,Y1,E),P(X0+d,ym,R)],
    [P(X1,Y0,E),P(X1,Y1,E),P(X1-d,ym,R)]];}
function pushUserRoof(faces,rf,sel){roofFaceList(rf).forEach(fc=>{
  let n=rotN(newell(fc),state.rot);if(n[2]<0)n=n.map(k=>-k);
  let cx=0,cy=0,cz=0;fc.forEach(p=>{cx+=p[0];cy+=p[1];cz+=p[2];});cx/=fc.length;cy/=fc.length;cz/=fc.length;
  faces.push({pts:fc,fill:shade(hexToRgb(rf.color||'#9a6b52'),n),op:0.95,stroke:sel?'#e30613':'#5d4235',sw:sel?NV_PEN.sel:NV_PEN.edge,key:depthOf(cx,cy,cz)+30});});}
function addRoof(a,b){const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);
  if(x1-x0<300||y1-y0<300)return;
  const lv=state.active,H=wallH(lv);
  roofDlg('Tető',{type:state.roofType||'gable',eave:H,ridge:H+1500,ovh:400,ang:0},v=>{pushUndo();
    data.roofs.push({level:lv,x0,y0,x1,y1,type:v.type,eave:v.eave,ridge:v.ridge,ovh:v.ovh,ang:v.ang,layer:curLayer()});draw();});}
function roofDlg(title,cur,ok){openModal(title,
   `<div class="mrow">Típus <select id="rfT" style="width:170px">`+Object.keys(ROOFTYPES).map(k=>`<option value="${k}" ${k===cur.type?'selected':''}>${ROOFTYPES[k]}</option>`).join('')+`</select></div>`
  +`<div class="mrow">Eresz magasság <input id="rfE" type="number" value="${cur.eave}" style="width:85px"> mm</div>`
  +`<div class="mrow">Gerinc magasság <input id="rfR" type="number" value="${cur.ridge}" style="width:85px"> mm</div>`
  +`<div class="mrow">Ereszkinyúlás <input id="rfO" type="number" value="${cur.ovh}" style="width:85px"> mm</div>`
  +`<div class="mrow">Gerinc iránya <select id="rfA"><option value="0" ${cur.ang==0?'selected':''}>X mentén</option><option value="90" ${cur.ang==90?'selected':''}>Y mentén</option></select></div>`,
  ()=>{state.roofType=$('rfT').value;ok({type:$('rfT').value,eave:+$('rfE').value||2700,ridge:+$('rfR').value||4200,ovh:+$('rfO').value||0,ang:+$('rfA').value||0});});}
function isoGridSvg(){if(!state.isoGrid||!state.levels.ground)return '';
  const gs=Math.max(100,state.gridSize),z=dz('ground',0);
  let minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
  const scan=poly=>poly.forEach(p=>{minx=Math.min(minx,p[0]);maxx=Math.max(maxx,p[0]);miny=Math.min(miny,p[1]);maxy=Math.max(maxy,p[1]);});
  if(SLAB.ground)scan(SLAB.ground);(ROOMSB.ground||[]).forEach(r=>scan(r.poly));data.floors.forEach(f=>{if(f.level==='ground')scan(f.poly);});
  if(minx>maxx)return '';let s='';
  for(let x=Math.ceil(minx/gs)*gs;x<=maxx;x+=gs){const a=planToBase(x,miny,z),b=planToBase(x,maxy,z);
    s+=`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#9aa0a6" stroke-width="${vsP(0.5)}" opacity="0.6"/>`;}
  for(let y=Math.ceil(miny/gs)*gs;y<=maxy;y+=gs){const a=planToBase(minx,y,z),b=planToBase(maxx,y,z);
    s+=`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#9aa0a6" stroke-width="${vsP(0.5)}" opacity="0.6"/>`;}
  return s;}
function pushFloor(faces,poly,z,fill,stroke,dash,op){let cx=0,cy=0;poly.forEach(p=>{cx+=p[0];cy+=p[1];});
  cx/=poly.length;cy/=poly.length;
  faces.push({pts:poly.map(p=>[p[0],p[1],z]),fill,stroke,dash,op,key:depthOf(cx,cy,z)-1,ground:true});}
// `mg` (visual wall merge) carries the sibling walls: a face whose outside is buried in another
// wall is not a surface anybody can see, and drawing it is what makes butted walls look chopped.
function pushBox(faces,r,z0,z1,op,ghost,mg){const v=boxCorners(r,z0,z1);
  for(const f of FACES){const pts=f.map(i=>v[i]);const n0=newell(pts);if(!faceVisible(n0))continue;
    if(mg&&faceBuried(pts,n0,z0,z1,mg.sibs))continue;
    const n=rotN(n0,state.rot);const cx=(r.x0+r.x1)/2,cy=(r.y0+r.y1)/2,cz=(z0+z1)/2;
    const flatTop=mg&&mg.flat;   // seen from straight above the contour is drawn once, around the union
    const face={pts,fill:shade(ghost?[198,195,188]:[150,146,136],n),stroke:flatTop?'none':(ghost?'#a49e93':'#514c43'),
      op:ghost?Math.min(op,0.45):op,dash:null,key:depthOf(cx,cy,cz)};
    if(mg&&mg.clip){wmgClipFace(pts,r,z0,z1,mg).forEach(p=>faces.push(Object.assign({},face,{pts:p})));continue;}
    faces.push(face);}}
// ---- one body for translucent walls (round 2026-10-10, WP-U7) ----
// faceBuried tests a face's CENTRE, so at a corner both walls' top faces survive over the overlap square, and so does
// every side face only partly inside a neighbour. At opacity 1 nobody sees it; at 0.5 that square is painted twice —
// the darker corners. Walls are axis-aligned boxes, so cutting is rectangle arithmetic, not polygon clipping.
// a minus every rect of list, as ≤ 4·n axis-aligned pieces in the same {u0,u1,v0,v1} form
function rectMinus(a,list){const EPS=0.5;let out=[a];
  for(const b of list){const nx=[];
    for(const p of out){const i0=Math.max(p.u0,b.u0),i1=Math.min(p.u1,b.u1),j0=Math.max(p.v0,b.v0),j1=Math.min(p.v1,b.v1);
      if(i1-i0<=EPS||j1-j0<=EPS){nx.push(p);continue;}
      if(i0-p.u0>EPS)nx.push({u0:p.u0,u1:i0,v0:p.v0,v1:p.v1});
      if(p.u1-i1>EPS)nx.push({u0:i1,u1:p.u1,v0:p.v0,v1:p.v1});
      if(j0-p.v0>EPS)nx.push({u0:i0,u1:i1,v0:p.v0,v1:j0});
      if(p.v1-j1>EPS)nx.push({u0:i0,u1:i1,v0:j1,v1:p.v1});}
    out=nx;}
  return out;}
// the visible pieces of one box face: cut away where the space just outside it is inside a sibling (a corner square,
// a butt joint), and where an EARLIER sibling has the same face in the same plane (two outer faces in line — the
// first one keeps the shared stretch). Returns [pts] when nothing is cut.
function wmgClipFace(pts,r,z0,z1,mg){const E=2,B=[[r.x0,r.x1],[r.y0,r.y1],[z0,z1]];
  let a=-1;for(let k=0;k<3;k++)if(pts.every(p=>Math.abs(p[k]-pts[0][k])<1e-6)){a=k;break;}
  if(a<0)return [pts];
  const c=pts[0][a],sg=c>(B[a][0]+B[a][1])/2?1:-1,U=a===0?1:0,V=a===2?1:2,xo=c+sg*E,cut=[];
  mg.sibs.forEach(s=>{if(s.k===mg.k)return;const S=[[s.r.x0,s.r.x1],[s.r.y0,s.r.y1],[s.z0,s.z1]];
    const inside=xo>S[a][0]&&xo<S[a][1],twin=s.k<mg.k&&Math.abs((sg>0?S[a][1]:S[a][0])-c)<=E;
    if(inside||twin)cut.push({u0:S[U][0],u1:S[U][1],v0:S[V][0],v1:S[V][1]});});
  if(!cut.length)return [pts];
  return rectMinus({u0:B[U][0],u1:B[U][1],v0:B[V][0],v1:B[V][1]},cut)
    .map(p=>[[p.u0,p.v0],[p.u1,p.v0],[p.u1,p.v1],[p.u0,p.v1]].map(([u,v])=>{const q=[0,0,0];q[a]=c;q[U]=u;q[V]=v;return q;}));}
// is the space just outside this face inside another wall?
function faceBuried(pts,n,z0,z1,sibs){const E=2;
  let cx=0,cy=0,cz=0;pts.forEach(p=>{cx+=p[0];cy+=p[1];cz+=p[2];});cx/=pts.length;cy/=pts.length;cz/=pts.length;
  const x=cx+n[0]*E,y=cy+n[1]*E,zz=cz+n[2]*E;
  return sibs.some(s=>x>s.r.x0+E&&x<s.r.x1-E&&y>s.r.y0+E&&y<s.r.y1-E&&zz>s.z0-E&&zz<s.z1+E);}
function hexToRgb(h){h=(h||'#8a8f96').replace('#','');return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];}
function pushRoof(faces,rf,l){const base=floorDispZ(l);const pts=rf.p.map(q=>[q[0],q[1],base+q[2]]);
  let n=rotN(newell(pts),state.rot);if(n[2]<0)n=n.map(k=>-k);
  let cx=0,cy=0,cz=0;pts.forEach(p=>{cx+=p[0];cy+=p[1];cz+=p[2];});cx/=pts.length;cy/=pts.length;cz/=pts.length;
  faces.push({pts,fill:shade(hexToRgb(rf.fill),n),stroke:'#5b5f63',op:1,dash:null,key:depthOf(cx,cy,cz)});}

// Every wall edge of every shown level, split into the ones an outside eye can see and the ones it
// cannot. Two renders are built on it — the white-out sketch and the client preview — so it lives
// on its own; changing it changes both, which is the point.
function wireEdges(){
  const solid=new Set(),all=new Map();
  function edgeKey(a,b){const A=a.map(v=>Math.round(v)).join(','),B=b.map(v=>Math.round(v)).join(',');return A<B?A+'|'+B:B+'|'+A;}
  function addBox(r,z0,z1){const v=boxCorners(r,z0,z1);const ctr=[(r.x0+r.x1)/2,(r.y0+r.y1)/2,(z0+z1)/2];
    for(const f of FACES){const pts=f.map(i=>v[i]);let n=newell(pts);
      const fc=[0,0,0];pts.forEach(p=>{fc[0]+=p[0];fc[1]+=p[1];fc[2]+=p[2];});fc.forEach((_,i)=>fc[i]/=4);
      if((fc[0]-ctr[0])*n[0]+(fc[1]-ctr[1])*n[1]+(fc[2]-ctr[2])*n[2]<0)n=n.map(k=>-k);
      const vis=faceVisible(n);
      for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4],k=edgeKey(a,b);
        if(!all.has(k))all.set(k,{a,b,horiz:Math.abs(a[2]-b[2])<1});if(vis)solid.add(k);}}}
  for(const l of ORD){if(!state.levels[l])continue;const fz=dz(l,0);for(const r of WALLS[l])if(layerShows(r,'wall')&&soloWallOk(r,l))addBox(r,fz+(r.z0||0),fz+(r.z0||0)+(r.h||wallH(l)));}
  return {all,solid};}

function drawWhiteout(){ // edge-only sketch, black 100/80, hidden dashed, minimal ink
  const {all,solid}=wireEdges();
  let s='';
  // floor + roof outlines (layout-driven)
  for(const l of ORD){if(!state.levels[l])continue;const fz=dz(l,0);
    if(SLAB[l])s+=`<polygon points="${p2b(SLAB[l].map(p=>[p[0],p[1],fz]))}" fill="none" stroke="#000" stroke-width="${vsP(1.1)}"/>`;
    for(const rm of (ROOMSB[l]||[]))s+=`<polygon points="${p2b(rm.poly.map(p=>[p[0],p[1],fz]))}" fill="none" stroke="#000" stroke-opacity="0.8" stroke-width="${vsP(0.7)}"/>`;
    if(GHOST[l])s+=`<polygon points="${p2b(GHOST[l].map(p=>[p[0],p[1],fz]))}" fill="none" stroke="#000" stroke-opacity="0.8" stroke-width="${vsP(0.7)}" stroke-dasharray="${vsDash('6 5')}"/>`;
    for(const rf of (ROOFS[l]||[])){const base=floorDispZ(l);
      s+=`<polygon points="${p2b(rf.p.map(q=>[q[0],q[1],base+q[2]]))}" fill="none" stroke="#000" stroke-width="${vsP(1)}"/>`;}}
  // wall edges
  for(const [k,e] of all){const isSolid=solid.has(k);const pts=p2b([e.a,e.b]);
    if(isSolid){const o=e.horiz?1:0.8,wd=vsP(e.horiz?1.1:0.85);
      s+=`<polyline points="${pts}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${wd}"/>`;}
    else{const o=0.8,dsh=vsDash(e.horiz?'4 3':'3 3');
      s+=`<polyline points="${pts}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${vsP(0.6)}" stroke-dasharray="${dsh}"/>`;}}
  return s;}

// ---- the client-preview render ------------------------------------------------------------------
// The fourth render is the look the client meets in the WebGL preview (projects/client-preview):
// near-black ground, the building as a thin cool wireframe, the work glowing on top of it. It is
// the same drawing and the same model, only dressed differently — so the client's view can be
// reached without leaving the Planner, and a frame of it can go straight into the brochure.
//
// The palette is the VRG Title Card dark token set, written out as plain hex: the product is one
// offline file and an SVG string, with no stylesheet to carry custom properties.
const PREV={ground:'#0a0e13',slab:'#16202b',line:'#d6e4ee',ink:'#e7edf1',muted:'#93a1ad',
  faint:'#5d6b77',sand:'#d8b27a',halo:'#e9c893',ice:'#bfe3f2'};
function prevOn(){return state.style==='preview';}
// A glow without a filter: one wide soft pass under one thin bright one. feGaussianBlur would look
// better and is the first thing an SVG exporter throws away, which is the whole reason for this.
function prevGlow(pts,col,w,op,dash){
  const d=dash?` stroke-dasharray="${vsDash(dash)}"`:'';
  return `<polyline points="${pts}" fill="none" stroke="${col}" stroke-opacity="${(op*0.2).toFixed(2)}" stroke-width="${vsP(w*3.6)}" stroke-linecap="round" stroke-linejoin="round"${d}/>`
    +`<polyline points="${pts}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="${vsP(w)}" stroke-linecap="round" stroke-linejoin="round"${d}/>`;}
function drawPreviewGeom(){
  const {all,solid}=wireEdges();
  let s='';
  for(const l of ORD){if(!state.levels[l])continue;const fz=dz(l,0);
    // the ground the building stands on: panes, not surfaces — dark, barely there
    if(SLAB[l])s+=`<polygon points="${p2b(SLAB[l].map(p=>[p[0],p[1],fz]))}" fill="${PREV.slab}" fill-opacity="0.55" stroke="${PREV.line}" stroke-opacity="0.40" stroke-width="${vsP(0.9)}"/>`;
    (ROOMSB[l]||[]).forEach((rm,i)=>{if(state.soloRoom&&!soloRoomIs({src:'B',i,level:l}))return;
      s+=`<polygon points="${p2b(rm.poly.map(p=>[p[0],p[1],fz]))}" fill="${PREV.slab}" fill-opacity="0.45" stroke="${PREV.line}" stroke-opacity="0.24" stroke-width="${vsP(0.7)}"/>`;});
    data.floors.forEach((fl,i)=>{if(fl.level!==l||!layerShows(fl,'build')||fl.stage==='outline')return;
      if(state.soloRoom&&!soloRoomIs({src:'F',i,level:l}))return;const s0=s.length;
      s+=`<polygon points="${p2b(fl.poly.map(p=>[p[0],p[1],fz+(fl.z||0)]))}" fill="${PREV.slab}" fill-opacity="0.5" stroke="${PREV.line}" stroke-opacity="0.30" stroke-width="${vsP(0.7)}"/>`;
      s=lyrWrapFrom(s,s0,fl,'floor');});
    if(GHOST[l])s+=`<polygon points="${p2b(GHOST[l].map(p=>[p[0],p[1],fz]))}" fill="none" stroke="${PREV.faint}" stroke-opacity="0.55" stroke-width="${vsP(0.6)}" stroke-dasharray="${vsDash('6 5')}"/>`;
    for(const rf of (ROOFS[l]||[])){const base=floorDispZ(l);
      s+=prevGlow(p2b(rf.p.map(q=>[q[0],q[1],base+q[2]])),PREV.line,0.8,0.45);}}
  // the shell: horizontals carry the shape, verticals only hold it up, hidden edges just hint
  for(const [k,e] of all){const pts=p2b([e.a,e.b]);
    if(solid.has(k))s+=prevGlow(pts,PREV.line,e.horiz?0.9:0.6,e.horiz?0.8:0.42);
    else s+=`<polyline points="${pts}" fill="none" stroke="${PREV.line}" stroke-opacity="0.15" stroke-width="${vsP(0.5)}" stroke-dasharray="${vsDash('3 4')}"/>`;}
  // furniture is context, not content: a bare footprint, no fill
  for(const o of data.objects){if(!state.levels[o.level]||!layerShows(o,'object')||!soloOk(o.x,o.y,o.level))continue;
    if(isGenObject(o)&&!genObjectsVisible())continue;const s0=s.length;
    s+=`<polygon points="${p2b(objFootprint(o))}" fill="none" stroke="${PREV.faint}" stroke-opacity="0.6" stroke-width="${vsP(0.6)}"/>`;
    s=lyrWrapFrom(s,s0,o,'object');}
  // openings read as warm gaps in a cool shell — the only place the sand accent is spent
  for(const o of data.openings){if(!state.levels[o.level]||!layerShows(o,'build')||!soloOk(o.x,o.y,o.level))continue;
    if(o.type==='stairs'){s+=prevGlow(p2b(objFootprint({x:o.x,y:o.y,ang:o.ang,w:o.w||STAIR_W,d:400,level:o.level,z:0})),PREV.faint,0.6,0.5);continue;}
    const dd=[Math.cos(o.ang),Math.sin(o.ang)],win=o.type==='window';
    const ww=o.w||(win?WIN_W:DOOR_W),wh=o.h||(win?WIN_H:DOOR_H),sill=(o.sill!=null?o.sill:(win?WIN_SILL:0)),hw=ww/2;
    const z0=dz(o.level,sill),z1=dz(o.level,sill+wh);
    const q=[[o.x-dd[0]*hw,o.y-dd[1]*hw,z0],[o.x+dd[0]*hw,o.y+dd[1]*hw,z0],
             [o.x+dd[0]*hw,o.y+dd[1]*hw,z1],[o.x-dd[0]*hw,o.y-dd[1]*hw,z1],[o.x-dd[0]*hw,o.y-dd[1]*hw,z0]];
    const s0=s.length;s+=prevGlow(p2b(q),win?PREV.ice:PREV.sand,0.8,0.72);s=lyrWrapFrom(s,s0,o,'build');}
  return s+isoGridSvg();}

function drawGuides(){let s='';const line=state.style==='whiteout';
  for(const l of ORD){if(!state.levels[l])continue;
    const on=GUIDES.filter(gd=>guideOn[gd.k]).map(gd=>({mm:resolveMm(gd,l),c:gd.c}))
      .concat(customG.map(mm=>({mm,c:'#555'})));
    for(const gd of on){for(const seg of SNAP[l]){
      const A=[seg[0][0],seg[0][1],dz(l,gd.mm)],B=[seg[1][0],seg[1][1],dz(l,gd.mm)];
      const col=line?'#000':gd.c,op=line?0.8:0.6,dsh=line?'2 4':'';
      s+=`<line x1="${planToBase(A[0],A[1],A[2])[0].toFixed(1)}" y1="${planToBase(A[0],A[1],A[2])[1].toFixed(1)}" x2="${planToBase(B[0],B[1],B[2])[0].toFixed(1)}" y2="${planToBase(B[0],B[1],B[2])[1].toFixed(1)}" stroke="${col}" stroke-opacity="${op}" stroke-width="${vsP(0.7)}" stroke-dasharray="${dsh}"/>`;}}}
  return s;}

function devSym(d){const b=planToBase(d.x,d.y,dz(d.level,d.h||0)),x=b[0],y=b[1];
  const k=devK();                             // symbol scale: the user slider, at the view scale
  // are we seeing this device from behind, through the wall? (computed in draw() via depth comparison)
  const back=(d.faceBack===true);
  const col=back?'#9299a0':'#222',fillA=back?0.55:1;
  const dash=back?`stroke-dasharray="${vsDash('2.5 2')}"`:'';
  const R=v=>+(v*k).toFixed(2);let sym='';
  const wrap=inner=>`<g opacity="${fillA}">${inner}</g>`;
  // a tinted layer colours the symbol body (05j-circuits.js); untinted keeps the original fills
  const tint=(typeof layerTintOf==='function')?layerTintOf(d):null,tf=f=>tint?tintMix(tint,0.45):f;
  if(d.type==='socket')sym=`<circle cx="${x}" cy="${y}" r="${R(6.5)}" fill="${tf('#fff')}" stroke="${col}" stroke-width="${R(1.5)}" ${dash}/><line x1="${x-R(3)}" y1="${y}" x2="${x+R(3)}" y2="${y}" stroke="${col}" stroke-width="${R(1.5)}"/>`;
  else if(d.type==='switch')sym=`<rect x="${x-R(6)}" y="${y-R(6)}" width="${R(12)}" height="${R(12)}" rx="${R(2)}" fill="${tf('#fff')}" stroke="${col}" stroke-width="${R(1.5)}" ${dash}/><line x1="${x-R(2)}" y1="${y+R(3)}" x2="${x+R(3)}" y2="${y-R(3)}" stroke="${col}" stroke-width="${R(1.5)}"/>`;
  else if(d.type==='light')sym=`<circle cx="${x}" cy="${y}" r="${R(6.5)}" fill="${tf('#fff8dc')}" stroke="${col}" stroke-width="${R(1.5)}" ${dash}/><line x1="${x-R(4.5)}" y1="${y-R(4.5)}" x2="${x+R(4.5)}" y2="${y+R(4.5)}" stroke="${col}"/><line x1="${x+R(4.5)}" y1="${y-R(4.5)}" x2="${x-R(4.5)}" y2="${y+R(4.5)}" stroke="${col}"/>`;
  else if(d.type==='board')sym=`<rect x="${x-R(8)}" y="${y-R(8)}" width="${R(16)}" height="${R(16)}" rx="${R(2)}" fill="#ffe9b0" stroke="${col}" stroke-width="${R(1.7)}"/><text x="${x}" y="${y+R(4)}" font-size="${R(10)}" text-anchor="middle" font-weight="700">T</text>`;
  else if(d.type==='box')sym=`<circle cx="${x}" cy="${y}" r="${R(6)}" fill="${tf(d.lv?'#e6f2ff':'#fff')}" stroke="${col}" stroke-width="${R(1.4)}" stroke-dasharray="${R(2.4)} ${R(1.8)}"/><circle cx="${x}" cy="${y}" r="${R(1.6)}" fill="${col}"/>`;
  else sym=`<rect x="${x-R(5.5)}" y="${y-R(5.5)}" width="${R(11)}" height="${R(11)}" fill="${tf('#fff')}" stroke="${col}" stroke-width="${R(1.5)}" ${dash}/><circle cx="${x}" cy="${y}" r="${R(2)}" fill="${col}"/>`;
  if(typeof stkDevSym==='function'){const st=stkDevSym(d,x,y,k,back);if(st)sym=st;}   // BRIDGE Stack device types (05m hooks)
  sym=wrap(sym);
  if(typeof cktRingSvg==='function')sym=cktRingSvg(d,x,y,k,back)+sym;   // circuit end point ring, under the symbol
  if(typeof lyrSpotIs==='function'&&lyrSpotIs(d))sym=lyrSpotRing(d,x,y,k)+sym;   // layer spotlight (05l), furthest back
  if((d.kind||d.lv)&&!alaprajzOn()){const code=(d.kind&&DEVKIND[d.kind]?DEVKIND[d.kind].s:'LV');
    sym+=`<text x="${x}" y="${y+R(15)}" font-size="${R(8)}" text-anchor="middle" fill="#5a5348" paint-order="stroke" stroke="#fff" stroke-width="${vsP(2.4)}" opacity="${fillA}">${esc(code)}</text>`;}
  if(state.showRefs&&d.ref)sym+=`<text x="${x+R(9)}" y="${y-R(8)}" font-size="${R(9.5)}" fill="#0a2b6b" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(2.6)}" opacity="${fillA}">${esc(d.ref)}</text>`;
  return sym;}

const DOOR_W=900,DOOR_H=2100,WIN_W=1200,WIN_H=1500,WIN_SILL=900;
// ---- door kinds, drawn to Hungarian blueprint convention in the 2D plan ----
const DOORTYPE={
  hinged:  {n:'Nyíló ajtó (egyszárnyú)', w:900,  h:2100},
  double:  {n:'Kétszárnyú nyíló ajtó',   w:1400, h:2100},
  sliding: {n:'Tolóajtó (fal előtt)',    w:900,  h:2100},
  pocket:  {n:'Falba futó tolóajtó',     w:900,  h:2100},
  folding: {n:'Harmonikaajtó',           w:800,  h:2100},
  garage:  {n:'Garázskapu (szekcionált)',w:2500, h:2200},
  rollup:  {n:'Garázskapu (felhúzható redőny)',w:2500, h:2200},
  fire:    {n:'Tűzgátló ajtó (EI)',      w:1000, h:2100},
  opening: {n:'Falnyílás (tok nélkül)',  w:1000, h:2100}};
function doorKind(o){return (o&&o.dtype&&DOORTYPE[o.dtype])?o.dtype:'hinged';}
function doorName(o){return DOORTYPE[doorKind(o)].n;}
const STAIR_W=1000,RISER=180,GOING=250,STAIR_TH=300;
function bgCol(){return state.style==='whiteout'?'#ffffff':prevOn()?PREV.ground:'#fbfaf7';}
function openingSym(o){
  if(o.type==='stairs')return stairsSym(o);
  {const F=opnWide()?opnFootprint(o):null;if(F)return opnSymWide(o,F);}
  const d=[Math.cos(o.ang),Math.sin(o.ang)],win=o.type==='window';
  const ww=o.w||(win?WIN_W:DOOR_W),wh=o.h||(win?WIN_H:DOOR_H),sill=(o.sill!=null?o.sill:(win?WIN_SILL:0)),hw=ww/2;
  const z0=dz(o.level,sill),z1=dz(o.level,sill+wh);
  const P=(u,zz)=>[o.x+d[0]*u,o.y+d[1]*u,zz];
  const q=[P(-hw,z0),P(hw,z0),P(hw,z1),P(-hw,z1)];
  let s=`<polygon points="${q.map(c=>bx(c)+','+by(c)).join(' ')}" fill="${bgCol()}" fill-opacity="0.95" stroke="#3a3a3a" stroke-width="${vsP(1.6)}" stroke-linejoin="round"/>`;
  if(win){const s0=dz(o.level,sill),sa=P(-hw,s0),sb=P(hw,s0),m0=P(0,z0),m1=P(0,z1);
    s+=`<line x1="${bx(sa)}" y1="${by(sa)}" x2="${bx(sb)}" y2="${by(sb)}" stroke="#2f6fb0" stroke-width="${vsP(1.4)}"/>`;
    s+=`<line x1="${bx(m0)}" y1="${by(m0)}" x2="${bx(m1)}" y2="${by(m1)}" stroke="#2f6fb0" stroke-width="${vsP(1)}"/>`;}
  else{const th=P(-hw,dz(o.level,0)),th2=P(hw,dz(o.level,0));
    s+=`<line x1="${bx(th)}" y1="${by(th)}" x2="${bx(th2)}" y2="${by(th2)}" stroke="#3a3a3a" stroke-width="${vsP(1)}"/>`;}
  return s;}
function stairsFaceList(o){const L=o.level,base=dz(L,0),Hlev=wallH(L);
  const d=[Math.cos(o.ang),Math.sin(o.ang)],p=[-Math.sin(o.ang),Math.cos(o.ang)],rev=(o.variant&1)?-1:1;
  const Wd=o.w||STAIR_W,riser=o.riser||RISER,going=o.going||GOING,th=o.th||STAIR_TH;
  const n=Math.max(3,Math.round(Hlev/riser)),run=n*going;
  const Pt=(u,v,z)=>[o.x+d[0]*u*rev+p[0]*v, o.y+d[1]*u*rev+p[1]*v, base+z];
  const prof=[[0,0]];for(let i=0;i<n;i++){prof.push([i*going,(i+1)*riser]);prof.push([(i+1)*going,(i+1)*riser]);}
  prof.push([run,n*riser-th]);
  const fl=[];
  function face(pt3,fill){let cx=0,cy=0,cz=0;pt3.forEach(q=>{cx+=q[0];cy+=q[1];cz+=q[2];});cx/=pt3.length;cy/=pt3.length;cz/=pt3.length;
    let nn=rotN(newell(pt3),state.rot);if(nn[2]<0&&pt3.length>4)nn=nn.map(k=>-k);
    fl.push({pts:pt3,fill:shade(hexToRgb(fill),nn),key:depthOf(cx,cy,cz)});}
  face(prof.map(q=>Pt(q[0],0,q[1])),'#9aa0a6');
  face(prof.map(q=>Pt(q[0],Wd,q[1])),'#9aa0a6');
  for(let i=0;i<n;i++){const z=(i+1)*riser,u0=i*going,u1=(i+1)*going;
    face([Pt(u0,0,z),Pt(u1,0,z),Pt(u1,Wd,z),Pt(u0,Wd,z)],'#c8ccd0');
    face([Pt(u0,0,z-riser),Pt(u0,0,z),Pt(u0,Wd,z),Pt(u0,Wd,z-riser)],'#aeb3b8');}
  face([Pt(0,0,0),Pt(run,0,n*riser-th),Pt(run,Wd,n*riser-th),Pt(0,Wd,0)],'#7f8489');
  const up=ORD[ORD.indexOf(L)+1];let hole=null;
  if(up&&state.levels[up]){const uz=dz(up,0);hole=[Pt(0,0,0),Pt(run,0,0),Pt(run,Wd,0),Pt(0,Wd,0)].map(q=>[q[0],q[1],uz]);}
  return {faces:fl,hole};}
function stairsSym(o){const {faces,hole}=stairsFaceList(o);faces.sort((a,b)=>a.key-b.key);
  let s=faces.map(f=>`<polygon points="${p2b(f.pts)}" fill="${f.fill}" fill-opacity="0.92" stroke="#5b5f63" stroke-width="${vsP(0.8)}"/>`).join('');
  if(hole)s+=`<polygon points="${p2b(hole)}" fill="${bgCol()}" stroke="#5b5f63" stroke-width="${vsP(0.9)}" stroke-dasharray="${vsDash('5 4')}"/>`;
  return s;}
// ---- wide doors and windows (round 2026-10-10, WP-G1) ----
// An opening used to be one zero-thickness quad on the wall centreline, so from above a door or a window was a line.
// 'wide' draws its footprint across the host wall: a door is a gap from face to face with its swing, a window a pale
// pane that stops short of both faces with a double glass line. No host wall → the old line look. 'line' is kept.
const OPN_DEFAULT='wide';   // 'line' until the goldens had proven the refactor pure (identical 70/70), then flipped once
const OPN_GLASS='#e3eef8';
function opnWide(){return (state.openingStyle||OPN_DEFAULT)==='wide';}
// the wall an opening sits in: same level and orientation, the opening's centre within its band (bpWallSpans' test)
function opnHost(o){if(!o||o.type==='stairs')return null;
  const oh=Math.abs(Math.cos(o.ang||0))>=Math.abs(Math.sin(o.ang||0));let best=null,bd=1e18;
  for(const r of (WALLS[o.level]||[])){const h=(r.x1-r.x0)>=(r.y1-r.y0);if(h!==oh)continue;
    const t=h?(r.y1-r.y0):(r.x1-r.x0),u=h?o.x:o.y,off=h?Math.abs(o.y-(r.y0+r.y1)/2):Math.abs(o.x-(r.x0+r.x1)/2);
    if(off>t/2+220||u<(h?r.x0:r.y0)-1||u>(h?r.x1:r.y1)+1)continue;
    if(off<bd){bd=off;best=r;}}
  return best;}
// the window pane's inset from each wall face: 12 % of the wall, 15–40 mm, and a pane never narrower than 10 mm
function opnInset(t){return Math.max(0,Math.min(Math.max(15,Math.min(40,0.12*t)),(t-10)/2));}
// {door,h,t,c,u0,u1,v0,v1,inset,host,P,corners} in plan mm: u along the wall, v across; P(u,v) → [x,y]
function opnFootprint(o){const r=opnHost(o);if(!r)return null;
  const h=(r.x1-r.x0)>=(r.y1-r.y0),t=h?(r.y1-r.y0):(r.x1-r.x0),c=h?(r.y0+r.y1)/2:(r.x0+r.x1)/2;
  const door=o.type!=='window',w=o.w||(door?DOOR_W:WIN_W),u=h?o.x:o.y,ins=door?0:opnInset(t),half=t/2-ins;
  const P=(uu,vv)=>h?[uu,vv]:[vv,uu],u0=u-w/2,u1=u+w/2,v0=c-half,v1=c+half;
  return {door,h,t,c,u0,u1,v0,v1,inset:ins,host:r,P,corners:[P(u0,v0),P(u1,v0),P(u1,v1),P(u0,v1)]};}
// the plan symbol at height z: the footprint, then a door's jambs + leaf + swing (the blueprint's own shapes with the
// modelling pens) or a window's double glass line. wo = white-out: ink only.
function opnTopSvg(o,F,z,wo){const pts=F.corners.map(p=>[p[0],p[1],z]),ink=wo?'#111':'#2b2822';
  let s=F.door?`<polygon points="${p2b(pts)}" fill="${bgCol()}" fill-opacity="${wo?1:0.96}" stroke="none"/>`
    :`<polygon points="${p2b(pts)}" fill="${wo?'#fff':OPN_GLASS}" fill-opacity="${wo?1:0.85}" stroke="${wo?ink:'#3a3a3a'}" stroke-width="${nvSW(NV_PEN.edge)}"/>`;
  if(F.door){const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),q={x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)};
    const a=[q.x0,q.y0],b2=F.h?[q.x1,q.y0]:[q.x0,q.y1],c2=[q.x1,q.y1],d2=F.h?[q.x0,q.y1]:[q.x1,q.y0];
    s+=bpDoorSymbol(q,{horiz:F.h},o,F.u1-F.u0,z,[a,b2,c2,d2],
      {c:ink,sw:nvSW,body:NV_PEN.thick,thin:NV_PEN.soft,wall:NV_PEN.thick,fill:bgCol(),arc:` stroke-dasharray="${vsDash('4 3')}"`});}
  else[-3,3].forEach(g=>{const A=F.P(F.u0,F.c+g),B=F.P(F.u1,F.c+g);
    s+=`<polyline points="${p2b([[A[0],A[1],z],[B[0],B[1],z]])}" fill="none" stroke="${wo?ink:'#2f6fb0'}" stroke-width="${nvSW(NV_PEN.soft)}"/>`;});
  return s;}
// white-out / ghost: the same footprint as ink — from above the plan symbol, at an angle the four faces as outlines
function opnSymWide(o,F){if(state.flat||state.pitch>=88)return opnTopSvg(o,F,opnTopZ(o,F),true);
  const [z0,z1]=opnZ(o),P3=(u,v,z)=>{const p=F.P(u,v);return [p[0],p[1],z];};let s='';
  [F.v0,F.v1].forEach(v=>{s+=`<polygon points="${p2b([P3(F.u0,v,z0),P3(F.u1,v,z0),P3(F.u1,v,z1),P3(F.u0,v,z1)])}" fill="none" stroke="${F.door?'#3a3a3a':'#2f6fb0'}" stroke-width="${vsP(1.2)}" stroke-linejoin="round"/>`;});
  [F.u0,F.u1].forEach(u=>{s+=`<polygon points="${p2b([P3(u,F.v0,z0),P3(u,F.v1,z0),P3(u,F.v1,z1),P3(u,F.v0,z1)])}" fill="none" stroke="#3a3a3a" stroke-width="${vsP(0.8)}"/>`;});
  return s;}
function opnZ(o){const win=o.type==='window',wh=o.h||(win?WIN_H:DOOR_H),sill=(o.sill!=null?o.sill:(win?WIN_SILL:0));return [dz(o.level,sill),dz(o.level,sill+wh)];}
function opnTopZ(o,F){const r=F.host;return dz(o.level,(r.z0||0)+(r.h||wallH(o.level)))+1;}
// 3D: the two long faces (door: the wall faces; window: the inset planes) and the two jambs; from above, the plan symbol
// at wall-top height, sorted above the wall's top face
function opnPushWide(faces,o,F){const win=!F.door,[z0,z1]=opnZ(o),P3=(u,v,z)=>{const p=F.P(u,v);return [p[0],p[1],z];};
  const cp=F.P((F.u0+F.u1)/2,F.c),key=depthOf(cp[0],cp[1],(z0+z1)/2)+40;
  [F.v0,F.v1].forEach(v=>faces.push({pts:[P3(F.u0,v,z0),P3(F.u1,v,z0),P3(F.u1,v,z1),P3(F.u0,v,z1)],
    fill:win?OPN_GLASS:bgCol(),op:win?0.35:0.96,stroke:win?'#2f6fb0':'#3a3a3a',sw:NV_PEN.edge,key}));
  [F.u0,F.u1].forEach(u=>faces.push({pts:[P3(u,F.v0,z0),P3(u,F.v1,z0),P3(u,F.v1,z1),P3(u,F.v0,z1)],
    fill:win?'#c9d8e6':bgCol(),op:win?0.9:0.96,stroke:'#3a3a3a',sw:NV_PEN.soft,key:key+1}));
  if(state.flat||state.pitch>=88){const zt=opnTopZ(o,F);faces.push({raw:opnTopSvg(o,F,zt,false),key:depthOf(cp[0],cp[1],zt)+80});}}
function pushOpening(faces,o){
  if(o.type==='stairs'){const {faces:sf,hole}=stairsFaceList(o);
    sf.forEach(f=>faces.push({pts:f.pts,fill:f.fill,op:0.92,stroke:'#5b5f63',sw:NV_PEN.soft,key:f.key}));
    if(hole){let cx=0,cy=0,cz=0;hole.forEach(q=>{cx+=q[0];cy+=q[1];cz+=q[2];});cx/=4;cy/=4;cz/=4;
      faces.push({pts:hole,fill:bgCol(),op:1,stroke:'#5b5f63',sw:NV_PEN.edge,dash:'5 4',key:depthOf(cx,cy,cz)});}return;}
  {const F=opnWide()?opnFootprint(o):null;if(F){opnPushWide(faces,o,F);return;}}
  const d=[Math.cos(o.ang),Math.sin(o.ang)],win=o.type==='window';
  const ww=o.w||(win?WIN_W:DOOR_W),wh=o.h||(win?WIN_H:DOOR_H),sill=(o.sill!=null?o.sill:(win?WIN_SILL:0)),hw=ww/2;
  const z0=dz(o.level,sill),z1=dz(o.level,sill+wh);
  const q=[[o.x-d[0]*hw,o.y-d[1]*hw,z0],[o.x+d[0]*hw,o.y+d[1]*hw,z0],[o.x+d[0]*hw,o.y+d[1]*hw,z1],[o.x-d[0]*hw,o.y-d[1]*hw,z1]];
  let cx=0,cy=0,cz=0;q.forEach(pp=>{cx+=pp[0];cy+=pp[1];cz+=pp[2];});cx/=4;cy/=4;cz/=4;
  faces.push({pts:q,fill:bgCol(),op:0.96,stroke:'#3a3a3a',sw:NV_PEN.thick,key:depthOf(cx,cy,cz)+40});}
function stairsSym_OLD(o){const L=o.level,base=dz(L,0),Hlev=wallH(L);
  const d=[Math.cos(o.ang),Math.sin(o.ang)],p=[-Math.sin(o.ang),Math.cos(o.ang)],rev=(o.variant&1)?-1:1;
  const Wd=o.w||STAIR_W,riser=o.riser||RISER,going=o.going||GOING,th=o.th||STAIR_TH;
  const n=Math.max(3,Math.round(Hlev/riser)),run=n*going;
  const Pt=(u,v,z)=>[o.x+d[0]*u*rev+p[0]*v, o.y+d[1]*u*rev+p[1]*v, base+z];
  const prof=[[0,0]];for(let i=0;i<n;i++){prof.push([i*going,(i+1)*riser]);prof.push([(i+1)*going,(i+1)*riser]);}
  prof.push([run,n*riser-th]);
  const faces=[];
  function face(pt3,fill){let cx=0,cy=0,cz=0;pt3.forEach(q=>{cx+=q[0];cy+=q[1];cz+=q[2];});cx/=pt3.length;cy/=pt3.length;cz/=pt3.length;
    let nn=rotN(newell(pt3),state.rot);if(nn[2]<0&&pt3.length>4)nn=nn.map(k=>-k);const [rx,ry]=rot(cx,cy,state.rot);
    faces.push({pts:pt3,fill:shade(hexToRgb(fill),nn),key:rx+ry+cz});}
  face(prof.map(q=>Pt(q[0],0,q[1])),'#9aa0a6');
  face(prof.map(q=>Pt(q[0],Wd,q[1])),'#9aa0a6');
  for(let i=0;i<n;i++){const z=(i+1)*riser,u0=i*going,u1=(i+1)*going;
    face([Pt(u0,0,z),Pt(u1,0,z),Pt(u1,Wd,z),Pt(u0,Wd,z)],'#c8ccd0');
    face([Pt(u0,0,z-riser),Pt(u0,0,z),Pt(u0,Wd,z),Pt(u0,Wd,z-riser)],'#aeb3b8');}
  face([Pt(0,0,0),Pt(run,0,n*riser-th),Pt(run,Wd,n*riser-th),Pt(0,Wd,0)],'#7f8489');
  faces.sort((a,b)=>a.key-b.key);
  let s='';for(const f of faces)s+=`<polygon points="${p2b(f.pts)}" fill="${f.fill}" fill-opacity="0.92" stroke="#5b5f63" stroke-width="${vsP(0.8)}"/>`;
  const up=ORD[ORD.indexOf(L)+1];
  if(up&&state.levels[up]){const uz=dz(up,0);
    const hole=[Pt(0,0,0),Pt(run,0,0),Pt(run,Wd,0),Pt(0,Wd,0)].map(q=>[q[0],q[1],uz]);
    s+=`<polygon points="${p2b(hole)}" fill="${bgCol()}" stroke="#5b5f63" stroke-width="${vsP(0.9)}" stroke-dasharray="${vsDash('5 4')}"/>`;}
  return s;}
function bx(P){return planToBase(P[0],P[1],P[2])[0].toFixed(1);}
function by(P){return planToBase(P[0],P[1],P[2])[1].toFixed(1);}

function cableLen(cb){let L=0;for(let i=1;i<cb.nodes.length;i++){const a=cb.nodes[i-1],b=cb.nodes[i];
  L+=Math.hypot(b.x-a.x,b.y-a.y)+Math.abs(wz(b.level,b.h)-wz(a.level,a.h));}return L/1000;}

// ---- the selection aura (round 2026-10-10, WP-U2) ----
// A discreet glow around the selected piece: a wide pale stroke under a thin bright one. No SVG filter — a blur is
// the first thing an exporter throws away (PRIMER). The widths and the gap are SCREEN pixels (C/state.zoom), so the
// glow reads the same at every zoom and view scale while the shape it hugs is the model's own. Overlay only: it
// must never reach the scene string (updateTotals caching, golden renders).
const SEL_AURA={c:'#2f8fff',wide:7,thin:1.6,op:0.22,gap:6};
function selAuraShape(h){const o=pieceRef(h);if(!o)return null;const L=pieceLevel(h),Z=state.zoom;
  const poly=(pts,z)=>({poly:pts.map(p=>planToBase(p[0],p[1],dz(L,z)))});
  const box=(cx,cy,w,d,ang)=>{const c=Math.cos(ang||0),s=Math.sin(ang||0);
    return [[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(p=>[cx+p[0]*c-p[1]*s,cy+p[0]*s+p[1]*c]);};
  const ring=(x,y,z,r)=>({c:planToBase(x,y,dz(L,z)),r});
  switch(h.t){
    case 'devices':return ring(o.x,o.y,o.h||0,icoBodyR(o,devK())+SEL_AURA.gap/Z);
    case 'wall':return poly([[o.x0,o.y0],[o.x1,o.y0],[o.x1,o.y1],[o.x0,o.y1]],o.z0||0);
    case 'roofs':return poly([[o.x0,o.y0],[o.x1,o.y0],[o.x1,o.y1],[o.x0,o.y1]],o.eave||0);
    case 'floors':return poly(o.poly,o.z||0);
    case 'objects':return poly(box(o.x,o.y,o.w||600,o.d||600,o.ang),o.z||0);
    case 'openings':{if(o.type==='stairs')return ring(o.x,o.y,0,14/Z);
      {const F=opnWide()?opnFootprint(o):null;if(F)return poly(F.corners,0);}   // G1: the glow traces the wide footprint
      // the line look: a face on the centreline, so the glow takes its host wall's thickness
      const host=(WALLS[L]||[]).find(r=>o.x>=r.x0-5&&o.x<=r.x1+5&&o.y>=r.y0-5&&o.y<=r.y1+5);
      return poly(box(o.x,o.y,pGetWD(h)[0],host?Math.min(host.x1-host.x0,host.y1-host.y0):200,o.ang),0);}
    case 'notes':return ring(o.x,o.y,0,12/Z);
    case 'measures':return {line:o.map(p=>planToBase(p.x,p.y,dz(p.level,0)))};
    case 'cables':return {line:o.nodes.filter(n=>state.levels[n.level]).map(n=>planToBase(n.x,n.y,dz(n.level,n.h)))};}
  return null;}
function selAuraSvg(h){const g=selAuraShape(h);if(!g||(g.line&&g.line.length<2))return '';const A=SEL_AURA,Z=state.zoom;
  const one=(w,op)=>{const st=`fill="none" stroke="${A.c}" stroke-width="${(w/Z).toFixed(3)}" stroke-opacity="${op}" stroke-linejoin="round" stroke-linecap="round"`;
    if(g.c)return `<circle cx="${g.c[0].toFixed(1)}" cy="${g.c[1].toFixed(1)}" r="${g.r.toFixed(2)}" ${st}/>`;
    const pts=(g.poly||g.line).map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
    return g.poly?`<polygon points="${pts}" ${st}/>`:`<polyline points="${pts}" ${st}/>`;};
  // pointer-events none: the glow sits over the piece and must never take its click
  return `<g data-sel-aura="${h.t}" pointer-events="none">`+one(A.wide,A.op)+one(A.thin,1)+`</g>`;}

// ---------------------------------------------------------------------------
// RENDER SCHEDULING
// The scene is written into two layers. Assigning innerHTML makes the browser
// parse the SVG, and that parse — not building the string — is what costs time
// (measured: ~107 ms of a 117 ms frame at 120 devices). So each layer is only
// re-assigned when its string actually changed, and transient chrome lives in
// its own layer that can be swapped without touching the drawing.
let _lyScene=null,_lyOverlay=null,_lastScene=null,_lastOverlay=null,_paints=0,_skips=0;
// Bumped whenever the drawn scene actually changes. The shell (status bar, stage rail,
// inspector) hangs its caches off this, so a pan or a hover no longer re-runs validation
// or rebuilds their DOM — which is what used to eat the focus out of the inspector inputs.
let sceneVer=0;
function paintLayers(scene,overlay){
  if(!_lyScene||_lyScene.parentNode!==vp){
    vp.innerHTML='<g id="lyScene"></g><g id="lyOverlay"></g>';
    _lyScene=vp.firstChild;_lyOverlay=vp.lastChild;_lastScene=_lastOverlay=null;}
  const cs=(scene!==_lastScene),co=(overlay!==_lastOverlay);
  if(cs){_lyScene.innerHTML=scene;_lastScene=scene;_paints++;sceneVer++;}else _skips++;
  if(co){_lyOverlay.innerHTML=overlay;_lastOverlay=overlay;_paints++;}else _skips++;
  return {scene:cs,overlay:co};}
function paintStats(){return {paints:_paints,skips:_skips};}
function invalidateLayers(){_lastScene=_lastOverlay=null;}   // force a repaint (theme/DOM changes)
// rAF-coalesced draw for high-frequency callers (pointermove). draw() itself stays
// synchronous so the other 200-odd call sites — and the tests — behave as before.
let _drawPending=false;
function drawSoon(){if(_drawPending)return;_drawPending=true;
  const run=()=>{_drawPending=false;draw();};
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(run);else run();}
function draw(){
  if(stage&&stage.classList){stage.classList.toggle('prev',prevOn());stage.classList.toggle('tiszta',tisztaOn());}   // the dark ground is CSS on the stage, not a rect inside the drawing
  let s = (alaprajzOn()&&!state.apAll?'':bgSvg()) + (tisztaOn()?drawTisztaGeom():alaprajzOn()?drawAlaprajzGeom():state.style==='whiteout'?drawWhiteout():state.style==='blueprint'?drawBlueprintGeom()
                    :prevOn()?drawPreviewGeom():drawNormalGeom());
  s+=drawGuides();
  // hovered / locked wall highlight
  if(state.hoverR){const r=state.hoverR,l=state.hoverL,fz=dz(l,0);
    const foot=[[r.x0,r.y0],[r.x1,r.y0],[r.x1,r.y1],[r.x0,r.y1]];
    s+=`<polygon points="${p2b(foot.map(p=>[p[0],p[1],fz]))}" fill="#ffcf3d" fill-opacity="0.20" stroke="#e0a200" stroke-width="${vsP(1.4)}"/>`;
    if(state.mode==='cable'){const wi=wallInfo(r),off=(state.side?1:-1)*wi.thick/2;
      const fa=[wi.seg[0][0]+wi.perp[0]*off,wi.seg[0][1]+wi.perp[1]*off,fz],fb=[wi.seg[1][0]+wi.perp[0]*off,wi.seg[1][1]+wi.perp[1]*off,fz];
      s+=`<polyline points="${p2b([fa,fb])}" fill="none" stroke="#e30613" stroke-width="${vsP(3.2)}" stroke-linecap="round"/>`;}}
  // wall-draw rubber band
  if(state.mode==='wall'&&wallStart&&cursor){const fz=dz(state.active,0);
    const a=planToBase(wallStart[0],wallStart[1],fz),b=planToBase(cursor.x,cursor.y,fz);
    const len=Math.hypot(cursor.x-wallStart[0],cursor.y-wallStart[1]);
    s+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#2c2c2c" stroke-width="${vsP(3)}" stroke-dasharray="${vsDash('7 4')}"/>`
      +`<circle cx="${a[0]}" cy="${a[1]}" r="${vsP(4)}" fill="#fff" stroke="#2c2c2c" stroke-width="${vsP(2)}"/>`
      +`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(4)}" fill="#e8641c" stroke="#fff" stroke-width="${vsP(1.5)}"/>`
      +`<text x="${(a[0]+b[0])/2}" y="${(a[1]+b[1])/2-vsP(6)}" font-size="${vsP(11)}" text-anchor="middle" fill="#2c2c2c" paint-order="stroke" stroke="#fff" stroke-width="${vsP(3)}">${(len/1000).toFixed(2)} m</text>`;}
  // also show a marker where the FIRST click will land (before wallStart is set) when hovering in wall mode
  if(state.mode==='wall'&&!wallStart&&cursor&&!state.wallErase){const fz=dz(state.active,0),c=planToBase(cursor.x,cursor.y,fz);
    s+=`<circle cx="${c[0]}" cy="${c[1]}" r="${vsP(4)}" fill="#fff" stroke="#e8641c" stroke-width="${vsP(2)}"/>`;}
  if(state.mode==='object'&&objGhost&&objPick&&!objPick.custom){
    const gang=(objGhost.gang!=null?objGhost.gang:0)+(state.objAng||0);
    const g={level:objGhost.level,x:objGhost.x,y:objGhost.y,z:objGhost.z||0,w:objPick.w,d:objPick.d,ht:objPick.h,ang:gang};
    const v=objCorners(g);const gf=[];
    FACES.forEach(fi=>{const pts=fi.map(i=>v[i]);if(!faceVisible(newell(pts)))return;
      let cx=0,cy=0,cz=0;pts.forEach(pp=>{cx+=pp[0];cy+=pp[1];cz+=pp[2];});cx/=4;cy/=4;cz/=4;gf.push({pts,key:depthOf(cx,cy,cz)});});
    gf.sort((a,b)=>a.key-b.key);
    const gc=objGhost.wall?'#3fae55':'#2f6fb0';
    gf.forEach(fc=>{s+=`<polygon points="${p2b(fc.pts)}" fill="${gc}" fill-opacity="0.18" stroke="${gc}" stroke-width="${vsP(1.2)}" stroke-dasharray="${vsDash('5 3')}"/>`;});
    const b=planToBase(objGhost.x,objGhost.y,dz(objGhost.level,(objGhost.z||0)+(objPick.h||0)));
    s+=`<text x="${b[0]}" y="${b[1]-vsP(6)}" font-size="${vsP(10)}" text-anchor="middle" fill="#2f6fb0" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(2.6)}">${esc(objPick.n)}${objGhost.wall?' · '+((objGhost.z||0)/1000).toFixed(2)+' m (fal)':''}</text>`;}
  // ghost of whatever Space would drop right now (path/cable drawing)
  if((state.mode==='path'||state.mode==='cable')&&cursor&&state.showPlaceGhost!==false){
    const it=placeItem(),probe=Object.assign({level:cursor.level,x:cursor.x,y:cursor.y,h:cursor.h||0},
      (it.id==='kdx'?{type:'junction',jbShape:'rect',jbSize:(state.lastJb||120)}:(it.id==='board'?{type:'board'}:it.mk()||{type:'box'})));
    const gb=planToBase(cursor.x,cursor.y,dz(cursor.level,cursor.h||0));
    s+=`<g opacity="0.45">${devSym(Object.assign({},probe,{ref:''}))}</g>`
      +`<text x="${gb[0]}" y="${gb[1]-vsP(16)}" font-size="${vsP(9.5)}" text-anchor="middle" fill="#2f6fb0" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(2.6)}">␣ ${esc(it.n)}</text>`;}
  // ghost of the build piece under the cursor (same idea as the object ghost)
  if(state.mode==='build'&&buildGhost){
    const g=Object.assign({},buildGhost);
    s+=`<g opacity="0.42">${openingSym(g)}</g>`;
    const gb=planToBase(g.x,g.y,dz(g.level,0));
    s+=`<text x="${gb[0]}" y="${gb[1]-vsP(10)}" font-size="${vsP(9.5)}" text-anchor="middle" fill="#3fae55" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(2.6)}">${esc(BUILDNAME[g.type]||g.type)}</text>`;}
  if(state.mode==='roof'&&roofStart&&cursor){const fz=dz(state.active,0),x0=Math.min(roofStart[0],cursor.x),x1=Math.max(roofStart[0],cursor.x),y0=Math.min(roofStart[1],cursor.y),y1=Math.max(roofStart[1],cursor.y);
    s+=`<polygon points="${p2b([[x0,y0,fz],[x1,y0,fz],[x1,y1,fz],[x0,y1,fz]])}" fill="#9a6b52" fill-opacity="0.25" stroke="#5d4235" stroke-width="${vsP(1.5)}" stroke-dasharray="${vsDash('6 4')}"/>`;}
  // floor-draw rubber band
  // floor outline being drawn: the points so far, the rubber-band edge, and live Terület / Kerület
  if(state.mode==='floor'&&floorDraft&&floorDraft.length&&cursor){const fz=dz(state.active,0);
    const pts=floorDraft.concat([[cursor.x,cursor.y]]);
    const closing=floorNearFirst([cursor.x,cursor.y])&&floorDraft.length>=3;
    if(pts.length>=3)s+=`<polygon points="${p2b(pts.map(p=>[p[0],p[1],fz]))}" fill="#e2ddd0" fill-opacity="${closing?0.5:0.3}" stroke="none"/>`;
    s+=`<polyline points="${p2b(floorDraft.map(p=>[p[0],p[1],fz]))}" fill="none" stroke="#2c2c2c" stroke-width="${vsP(1.6)}"/>`
      +`<polyline points="${p2b([[floorDraft[floorDraft.length-1][0],floorDraft[floorDraft.length-1][1],fz],[cursor.x,cursor.y,fz]])}" fill="none" stroke="#2c2c2c" stroke-width="${vsP(1.4)}" stroke-dasharray="${vsDash('6 4')}"/>`;
    if(floorDraft.length>=2)s+=`<polyline points="${p2b([[cursor.x,cursor.y,fz],[floorDraft[0][0],floorDraft[0][1],fz]])}" fill="none" stroke="#8a857b" stroke-width="${vsP(1)}" stroke-dasharray="${vsDash('3 5')}"/>`;
    floorDraft.forEach((p,i)=>{const b=planToBase(p[0],p[1],fz),first=i===0;
      s+=`<circle cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" r="${vsP(first?(closing?6:4.5):3)}" fill="${first?(closing?'#e8641c':'#fff'):'#fff'}" stroke="#2c2c2c" stroke-width="${vsP(1.4)}"/>`;});
    // the segment being drawn, then area + perimeter at the centroid
    const lastP=floorDraft[floorDraft.length-1],mid=planToBase((lastP[0]+cursor.x)/2,(lastP[1]+cursor.y)/2,fz);
    const segL=Math.hypot(cursor.x-lastP[0],cursor.y-lastP[1])/1000;
    s+=`<text x="${mid[0]}" y="${mid[1]-vsP(7)}" font-size="${vsP(11)}" text-anchor="middle" fill="#2c2c2c" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(3)}">${segL.toFixed(2)} m</text>`;
    if(pts.length>=3){let cx=0,cy=0;pts.forEach(p=>{cx+=p[0];cy+=p[1];});cx/=pts.length;cy/=pts.length;
      const c=planToBase(cx,cy,fz),A=polyAreaMM(pts)/1e6,P=polyPerimMM(pts,true)/1000;
      s+=`<text x="${c[0]}" y="${c[1]-vsP(3)}" font-size="${vsP(11.5)}" text-anchor="middle" fill="#2c2c2c" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(3.2)}">Terület ${A.toFixed(2)} m²</text>`
        +`<text x="${c[0]}" y="${c[1]+vsP(11)}" font-size="${vsP(10.5)}" text-anchor="middle" fill="#555" paint-order="stroke" stroke="#fff" stroke-width="${vsP(3)}">Kerület ${P.toFixed(2)} m</text>`;}
    if(closing)s+=`<text x="${planToBase(floorDraft[0][0],floorDraft[0][1],fz)[0]}" y="${planToBase(floorDraft[0][0],floorDraft[0][1],fz)[1]-vsP(12)}" font-size="${vsP(10.5)}" text-anchor="middle" fill="#e8641c" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(3)}">zárás</text>`;}
  const sTr=s.length;   // Tiszta (V4) keeps the scene up to here + the draft block below; the core draws labels and endpoints itself
  // floor labels (isometric, painted)
  if(state.style!=='blueprint')for(const l of ORD){if(!state.levels[l])continue;
    (ROOMSB[l]||[]).forEach((rm,i)=>{if(rm.noText||(state.soloRoom&&!soloRoomIs({src:'B',i,level:l})))return;s+=floorLabel(rm,l);});
    data.floors.forEach((fl,i)=>{if(fl.level!==l||!fl.name||fl.noText)return;if(state.soloRoom&&!soloRoomIs({src:'F',i,level:l}))return;s+=floorLabel(fl,l);});}
  // openings
  if(state.style==='whiteout')for(const o of data.openings){if(state.levels[o.level]&&layerShows(o,'build')&&soloOk(o.x,o.y,o.level))s+=lyrWrap(o,'build',openingSym(o));}
  // paths (primary conduits) — layered under cables
  for(const pa of data.paths){if(!layerShows(pa,'path'))continue;if(pa.nodes.filter(n=>state.levels[n.level]).length<2)continue;const lane=pa.lane||0,s0=s.length;
    for(let i=1;i<pa.nodes.length;i++){const a=pa.nodes[i-1],b=pa.nodes[i];
      if(!state.levels[a.level]||!state.levels[b.level])continue;
      const sec=(pa.sections&&pa.sections[i-1])||{build:'sull_gege'};
      const dx=b.x-a.x,dy=b.y-a.y,ln=Math.hypot(dx,dy)||1,px=-dy/ln*lane*PATHW,py=dx/ln*lane*PATHW;
      const A=[a.x+px,a.y+py,dz(a.level,a.h)],B=[b.x+px,b.y+py,dz(b.level,b.h)];
      const surf=buildSurface(sec.build),col=(pa.color||state.pathColor||(surf?'#c0761d':'#6f757d')),dash=surf?'':vsDash('7 4'),
        wdt=(sec.build.indexOf('szeles')>=0?4.0:2.4)*pathK();
      s+=`<polyline points="${p2b([A,B])}" fill="none" stroke="${col}" stroke-width="${wdt}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>`;
      const carried=(sec.circuit?[sec.circuit]:[]).concat(sec.circuits||[]);
      if(carried.length){const c0=sec.circuit||carried[0];const passing=c0.passing;
        const ckey=circuitKey(c0);
        if(state.circHidden&&state.circHidden[ckey]){/* hidden circuit — skip overlay */}
        else{
        const dim=(state.circHi&&state.circHi!==ckey);
        // circuit colour runs continuously along the whole path (straight AND diagonal) for consistent colour codes
        const ccol=circuitColor(c0);
        const op=dim?0.18:(passing?0.5:0.95);
        s+=`<polyline points="${p2b([A,B])}" fill="none" stroke="${ccol}" stroke-width="${vsP(state.circHi===ckey?3:2)}" opacity="${op}" ${passing?'stroke-dasharray="'+vsDash('2 4')+'"':''}/>`;
        const mb=planToBase((A[0]+B[0])/2,(A[1]+B[1])/2,(A[2]+B[2])/2);const nwires=carried.reduce((t,c)=>t+(c.count||1),0);
        const lbl=(sec.circuit?(sec.circuit.name||'')+(sec.circuit.num?' '+sec.circuit.num:''):carried.length+' kör')+' · '+nwires+'ér';
        if(!dim&&state.circHoverInfo!==false)s+=`<text x="${mb[0]}" y="${mb[1]-vsP(4)}" font-size="${vsP(8.5)}" text-anchor="middle" fill="${ccol}" paint-order="stroke" stroke="#fff" stroke-width="${vsP(2.6)}">${esc(lbl)}</text>`;}}}
    for(const n of pa.nodes){if(!state.levels[n.level])continue;const b=planToBase(n.x,n.y,dz(n.level,n.h));s+=`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(1.8)}" fill="#555"/>`;}
    s=lyrWrapFrom(s,s0,pa,'path');}
  const sDr0=s.length;
  if((state.mode==='path'||state.mode==='cable'||state.mode==='device')){const dr=state.mode==='path'?pathDraft:(state.mode==='cable'?draft:null);
    if(dr&&dr.nodes.length){const placed=dr.nodes.map(n=>[n.x,n.y,dz(n.level,n.h)]);
      // placed (committed) segments — solid
      s+=`<polyline points="${p2b(placed)}" fill="none" stroke="#6f757d" stroke-width="${vsP(3.6)}"/>`;
      // pending segment to cursor — dashed + amber
      if(cursor){const a=dr.nodes[dr.nodes.length-1],A=[a.x,a.y,dz(a.level,a.h)],C=[cursor.x,cursor.y,dz(cursor.level,cursor.h)];
        s+=`<polyline points="${p2b([A,C])}" fill="none" stroke="#e8641c" stroke-width="${vsP(3)}" stroke-dasharray="${vsDash('8 5')}"/>`
          +`<circle cx="${planToBase(...C)[0]}" cy="${planToBase(...C)[1]}" r="${vsP(3.4)}" fill="#fff" stroke="#e8641c" stroke-width="${vsP(2)}"/>`;}
      // a node put down on a box is green: it becomes that box's link when the path is finished
      for(const n of dr.nodes){const b=planToBase(n.x,n.y,dz(n.level,n.h));s+=`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(3)}" fill="#fff" stroke="${n.on?'#1d9e75':'#6f757d'}" stroke-width="${vsP(2)}"/>`;}}
    // the box the path cursor has snapped onto (05k placeSnap)
    if(cursor&&cursor.dev){const d=byId('devices',cursor.dev);if(d){const b=planToBase(d.x,d.y,dz(d.level,d.h||0));
      s+=`<circle cx="${b[0]}" cy="${b[1]}" r="${+(11*devK()).toFixed(2)}" fill="none" stroke="#1d9e75" stroke-width="${vsP(2)}"/>`;}}
    if(state.mode==='device'&&cursor){const gt=($('devType')||{}).value||'socket';
      // Shift: a dashed tie from the row it joins
      if(cursor.row){const a=byId('devices',cursor.row);if(a){const A=planToBase(a.x,a.y,dz(a.level,a.h||0)),C=planToBase(cursor.x,cursor.y,dz(cursor.level,cursor.h));
        s+=`<line x1="${A[0]}" y1="${A[1]}" x2="${C[0]}" y2="${C[1]}" stroke="#1d9e75" stroke-width="${vsP(1.6)}" stroke-dasharray="${vsDash('3 2')}"/>`;}}
      s+=`<g opacity="0.7">`+devSym({type:gt,level:cursor.level,x:cursor.x,y:cursor.y,h:cursor.h,ref:''})+`</g>`;}
    // hovering height mini-display (toggle: state.hDisp 'hover'|'side'|'off')
    if(state.hDisp==='hover'&&cursor){const c=planToBase(cursor.x,cursor.y,dz(cursor.level,cursor.h));
      const lastH=(dr&&dr.nodes.length)?dr.nodes[dr.nodes.length-1].h:null;
      const gd=GUIDES.find(x=>x.k===state.drawHKey),gc=gd?gd.c:'#111';
      const showSide=(state.mode==='device'&&cursor.wall);
      const pal=(state.mode==='path'||state.mode==='cable')?placeItem():null;   // what Space would drop
      const boxH=(showSide?56:40)+(pal?20:0);
      const bx0=c[0]+14,by0=c[1]-46;
      s+=`<line x1="${c[0]}" y1="${c[1]}" x2="${bx0}" y2="${by0+30}" stroke="#e8641c" stroke-width="${vsP(1)}"/>`
        +vsBadge(bx0,by0,`<g font-family="Arial" style="pointer-events:none">`
        +`<rect x="${bx0}" y="${by0}" width="150" height="${boxH}" rx="5" fill="#fffef8" stroke="#d8d2c4"/>`
        +`<rect x="${bx0}" y="${by0}" width="6" height="${boxH}" fill="${gc}"/>`
        +`<text x="${bx0+13}" y="${by0+16}" font-size="12" font-weight="700" fill="#111">↧ ${(cursor.h/1000).toFixed(2)} m</text>`
        +`<text x="${bx0+13}" y="${by0+31}" font-size="10" fill="#666">${esc(gd?guideLabel(gd):'')}</text>`
        +(lastH!=null&&Math.abs(lastH-cursor.h)>1?`<text x="${bx0+146}" y="${by0+16}" font-size="10" text-anchor="end" fill="#999">előző ${(lastH/1000).toFixed(2)}</text>`:'')
        +(showSide?`<text x="${bx0+13}" y="${by0+48}" font-size="9.5" fill="#2f6fb0">▣ ${state.side?'túloldal':'közeli oldal'} · Ctrl vált</text>`:'')
        +(pal?paletteBadge(bx0,by0+(showSide?56:40),pal):'')
        +`</g>`);}}
  const sDr1=s.length;
  // cables
  for(const cb of data.cables){if(!circOn[cb.type]||!layerShows(cb,'cable'))continue;const vis=cb.nodes.filter(n=>state.levels[n.level]);
    if(vis.length<2)continue;const cc=CIRC[cb.type],s0=s.length;
    s+=`<polyline points="${p2b(cb.nodes.map(n=>[n.x,n.y,dz(n.level,n.h)]))}" fill="none" stroke="${cc.c}" stroke-width="${vsP(2.3)}" stroke-dasharray="${cc.dash}" stroke-linejoin="round" stroke-linecap="round"/>`;
    for(const n of cb.nodes){if(!state.levels[n.level])continue;const b=planToBase(n.x,n.y,dz(n.level,n.h));s+=`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(2)}" fill="${cc.c}"/>`;}
    s=lyrWrapFrom(s,s0,cb,'cable');}
  if(draft&&draft.nodes.length){const cc=CIRC[draft.type];const pts=draft.nodes.map(n=>[n.x,n.y,dz(n.level,n.h)]);
    if(cursor)pts.push([cursor.x,cursor.y,dz(cursor.level,cursor.h)]);
    s+=`<polyline points="${p2b(pts)}" fill="none" stroke="${cc.c}" stroke-width="${vsP(2.3)}" stroke-dasharray="${vsDash('4 3')}"/>`;
    for(const n of draft.nodes){const b=planToBase(n.x,n.y,dz(n.level,n.h));s+=`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(3)}" fill="#fff" stroke="${cc.c}" stroke-width="${vsP(2)}"/>`;}}
  // devices
  // switch→device links (show what each switch controls)
  if(state.showSwitchLinks!==false)for(const sw of data.devices){if(sw.type!=='switch'||!sw.swMap||!state.levels[sw.level]||!layerShows(sw,'device'))continue;
    const a=planToBase(sw.x,sw.y,dz(sw.level,sw.h||0)),s0=s.length;
    Object.keys(sw.swMap).forEach(term=>{const tgt=devByRef(sw.swMap[term]);if(!tgt||!state.levels[tgt.level])return;
      const b=planToBase(tgt.x,tgt.y,dz(tgt.level,tgt.h||0));
      s+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#c43d8f" stroke-width="${vsP(1.1)}" stroke-dasharray="${vsDash('3 3')}" opacity="0.75"/>`
        +`<text x="${(a[0]*0.6+b[0]*0.4)}" y="${(a[1]*0.6+b[1]*0.4)-vsP(2)}" font-size="${vsP(7.5)}" fill="#c43d8f" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="${vsP(2)}">${esc(term)}</text>`;});
    s=lyrWrapFrom(s,s0,sw,'device');}
  // determine which devices are seen from BEHIND (through the wall) so devSym can dim them.
  // Robust method: a device is "behind" if, in the CURRENT projection, its host wall plane sits
  // between the camera and the device — i.e. the device's projected depth is GREATER (farther)
  // than the wall-face point in front of it. depthOf() is the same depth metric the face sorter uses.
  if(state.pitch<85){
    // Direction from a point TOWARD the camera, in plan mm (depth decreases toward the viewer).
    const towardCam=(x,y,z)=>{const e=50,gx=depthOf(x+e,y,z)-depthOf(x-e,y,z),gy=depthOf(x,y+e,z)-depthOf(x,y-e,z);
      const m=Math.hypot(gx,gy)||1;return [-gx/m,-gy/m];};
    // does the segment p→p+dir*len cross this axis-aligned wall rectangle? (slab test)
    const segHitsRect=(px,py,dx,dy,len,r)=>{let t0=0,t1=len;
      for(const [p0,d0,lo,hi] of [[px,dx,r.x0,r.x1],[py,dy,r.y0,r.y1]]){
        if(Math.abs(d0)<1e-9){if(p0<lo||p0>hi)return false;continue;}
        let a=(lo-p0)/d0,b=(hi-p0)/d0;if(a>b){const t=a;a=b;b=t;}
        t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return false;}
      return t1>1;};                                   // >1mm of travel inside the rect
    for(const d of data.devices){d.faceBack=false;
      const zc=dz(d.level,d.h||0);
      const walls=(WALLS[d.level]||[]).filter(r=>layerShows(r,'wall'));
      // host wall = the one whose centreline this device is closest to
      let wr=null,bd=1e9;walls.forEach(r=>{const wi=wallInfo(r);
        const nr=nearestOnSegPlain(d.x,d.y,wi.seg[0][0],wi.seg[0][1],wi.seg[1][0],wi.seg[1][1]);
        if(nr.d<bd){bd=nr.d;wr=r;}});
      if(bd>600)wr=null;                               // not mounted on anything → no host to exempt
      const v=towardCam(d.x,d.y,zc);
      // 1) the wall it is mounted ON: if its mounting face points away from the camera, we see its back.
      //    Uses the face NORMAL, not a depth comparison, so it can't flicker when the wall is edge-on.
      if(wr&&d.side!=null){const wi=wallInfo(wr);
        const nrm=[wi.perp[0]*(d.side?1:-1),wi.perp[1]*(d.side?1:-1)];
        if(nrm[0]*v[0]+nrm[1]*v[1] < -0.02)d.faceBack=true;}
      // 2) ANY other wall standing between the device and the camera also hides it — one wall is enough,
      //    and crossing several must not cancel out (the old parity-like depth test flipped it back).
      if(!d.faceBack){for(const r of walls){
        if(r===wr)continue;
        const z0=dz(d.level,0)+(r.z0||0),z1=z0+(r.h||wallH(d.level));
        if(zc<z0-1||zc>z1+1)continue;                  // the wall doesn't reach this height
        if(segHitsRect(d.x,d.y,v[0],v[1],20000,r)){d.faceBack=true;break;}}}
    }
  } else for(const d of data.devices)d.faceBack=false;
  const sDv0=s.length;
  // board connection rectangles (the whole rectangle is one connection point along the expected underside)
  for(const b of data.devices){if(b.type!=='board'||!state.levels[b.level]||!layerShows(b,'device'))continue;
    if(alaprajzOn()&&!state.apAll&&b.level!==state.active)continue;   // V9a: the plan shows the active level only
    const s0=s.length;
    const poly=boardRectPoly(b).map(p=>planToBase(p[0],p[1],dz(b.level,b.z||BOARD_DEFAULT_Z)));
    s+=`<polygon points="${poly.map(p=>p[0]+','+p[1]).join(' ')}" fill="#ffe9b0" fill-opacity="0.5" stroke="#b8901f" stroke-width="${vsP(1.3)}" stroke-dasharray="${vsDash('4 2')}"/>`;
    const c=planToBase(b.x,b.y,dz(b.level,b.z||BOARD_DEFAULT_Z));
    if(!alaprajzOn())s+=`<text x="${c[0]}" y="${c[1]+vsP(3)}" font-size="${vsP(8.5)}" text-anchor="middle" fill="#7a5c0a" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(2.4)}">${esc(b.ref||'EL')}</text>`;s=lyrWrapFrom(s,s0,b,'device');}
  for(const d of data.devices){if(state.levels[d.level]&&layerShows(d,'device')&&soloOk(d.x,d.y,d.level))s+=lyrWrap(d,'device',apDevWrap(d,devSym(d)));}   // V9a: above the Alaprajz cut → hidden (D-V9-5 3C)
  if(alaprajzOn())s+=apAnnotSvg();   // V9b: room tags, codes, dimensions, north — placed together
  const sDv1=s.length;
  // notes
  for(const [ni,n] of data.notes.entries()){if(!state.levels[n.level])continue;
    if(typeof ntVisible==='function'&&!ntVisible(n))continue;
    const b=planToBase(n.x,n.y,dz(n.level,0));
    const s0=s.length;
    s+=vsBadge(b[0],b[1],(typeof ntSym==='function')?ntSym(n,ni,b)
      :`<g><path d="M${b[0]} ${b[1]} l-6 -12 a6 6 0 1 1 12 0 z" fill="#d1493f" stroke="#7a2a24"/><text x="${b[0]+9}" y="${b[1]-9}" font-size="10.5" fill="#333" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(n.text)}</text></g>`);
    s=lyrWrapFrom(s,s0,n,'note');}  // measures
  const ms=data.measures.concat(measureDraft&&measureDraft.length===2?[measureDraft]:[]);
  for(const mz of ms){const a=planToBase(mz[0].x,mz[0].y,dz(mz[0].level,0)),b=planToBase(mz[1].x,mz[1].y,dz(mz[1].level,0));
    const L=(Math.hypot(mz[1].x-mz[0].x,mz[1].y-mz[0].y)/1000).toFixed(2);
    s+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#7a2a24" stroke-width="${vsP(1.6)}" stroke-dasharray="${vsDash('5 3')}"/><text x="${(a[0]+b[0])/2}" y="${(a[1]+b[1])/2-vsP(4)}" font-size="${vsP(11)}" text-anchor="middle" fill="#7a2a24" paint-order="stroke" stroke="#fff" stroke-width="${vsP(3)}">${L} m</text>`;}
  // ---- everything below is TRANSIENT chrome: rubber bands, ghosts, gizmo, selection.
  // It lives in its own layer so hovering or dragging a marquee never re-parses the drawing. ----
  let ov='';
  // live measure rubber-band (first point → cursor) before the 2nd click
  if(state.mode==='measure'&&measureDraft&&measureDraft.length===1&&cursor){
    const a=planToBase(measureDraft[0].x,measureDraft[0].y,dz(measureDraft[0].level,0)),b=planToBase(cursor.x,cursor.y,dz(cursor.level,0));
    const L=(Math.hypot(cursor.x-measureDraft[0].x,cursor.y-measureDraft[0].y)/1000).toFixed(3);
    ov+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#7a2a24" stroke-width="${vsP(1.6)}" stroke-dasharray="${vsDash('5 3')}"/>`
      +`<circle cx="${a[0]}" cy="${a[1]}" r="${vsP(3.5)}" fill="#fff" stroke="#7a2a24" stroke-width="${vsP(2)}"/>`
      +`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(3.5)}" fill="#e8641c" stroke="#fff" stroke-width="${vsP(1.5)}"/>`
      +`<text x="${(a[0]+b[0])/2}" y="${(a[1]+b[1])/2-vsP(5)}" font-size="${vsP(12)}" text-anchor="middle" fill="#7a2a24" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(3.5)}">${L} m</text>`;}
  if(selBox){const x0=Math.min(selBox.x0,selBox.x1),x1=Math.max(selBox.x0,selBox.x1),y0=Math.min(selBox.y0,selBox.y1),y1=Math.max(selBox.y0,selBox.y1);
    // client px → base coords (inverse of base*zoom+pan)
    const bx0=(x0-state.panX)/state.zoom,by0=(y0-state.panY)/state.zoom,bx1=(x1-state.panX)/state.zoom,by1=(y1-state.panY)/state.zoom;
    ov+=`<rect x="${bx0}" y="${by0}" width="${bx1-bx0}" height="${by1-by0}" fill="#2f6fb0" fill-opacity="0.08" stroke="#2f6fb0" stroke-width="${1.2/state.zoom}" stroke-dasharray="${6/state.zoom} ${4/state.zoom}"/>`;}
  const _sl=selList();
  if(state.mode==='grab'&&_sl.length>1){
    // highlight each selected piece + one group gizmo at the centroid
    _sl.forEach(h=>{const c=pGetC(h);if(!c)return;const b=planToBase(c[0],c[1],dz(pieceLevel(h),pGetZ(h)));
      ov+=`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(9)}" fill="#2f6fb0" fill-opacity="0.18" stroke="#2f6fb0" stroke-width="${vsP(2)}"/>`;});
    const gc=groupCentroid(_sl),gb=planToBase(gc[0],gc[1],dz(state.active,0));
    ov+=gizmoSvgAt(gb,_sl.length);
  } else if(state.mode==='grab'&&selected)ov+=selAuraSvg(selected)+gizmoSvg(selected);   // the same glow under the gizmo
  if(state.mode==='select'&&_sl.length===1)ov+=selAuraSvg(_sl[0]);   // U2: a single selection used to show nothing here
  if(state.mode==='select'&&_sl.length>1){_sl.forEach(h=>{const c=pGetC(h);if(!c)return;const b=planToBase(c[0],c[1],dz(pieceLevel(h),pGetZ(h)));
      ov+=`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(9)}" fill="#2f6fb0" fill-opacity="0.18" stroke="#2f6fb0" stroke-width="${vsP(2)}"/>`;});}
  if(state.mode==='format'&&fmtSource&&selected){const c=pGetC(selected),b=planToBase(c[0],c[1],dz(pieceLevel(selected),pGetZ(selected)));
    ov+=`<circle cx="${b[0]}" cy="${b[1]}" r="${vsP(13)}" fill="none" stroke="#e8641c" stroke-width="${vsP(2.5)}" stroke-dasharray="${vsDash('4 3')}"/>`
      +`<text x="${b[0]}" y="${b[1]-vsP(18)}" font-size="${vsP(10)}" text-anchor="middle" fill="#e8641c" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="${vsP(3)}">🖌 forrás</text>`;}
  if(tisztaOn())s=s.slice(0,sTr)+s.slice(sDr0,sDr1);   // a presentation look: no routes, notes, measures or stack scene layer
  const apClean=alaprajzOn()&&!state.apAll;   // V9a: the plan output = building, objects, room labels, endpoints (+ the draft)
  if(apClean)s=s.slice(0,sTr)+s.slice(sDr0,sDr1)+s.slice(sDv0,sDv1);   // no text yet: room tags + placed codes are V9b
  if(typeof stkHookSvg==='function'){if(!tisztaOn()&&!apClean)s+=stkHookSvg(STK_SCENE);ov+=stkHookSvg(STK_OVERLAY);}   // BRIDGE Stack layers (05m)
  if(typeof fnmInk==='function')s=fnmInk(s);   // 2026-11-06 Finom: re-inks the Alaprajz when state.apFinom (06f); a no-op otherwise
  const changed=paintLayers(s,ov);
  setTransform();
  if(typeof statusBar==='function')statusBar();
  if(typeof renderShell==='function')renderShell(true);   // per frame: cached checks (an explicit renderShell() recomputes)
  // totals derive from the model, and the model can't have changed if the scene string
  // is identical — so a camera move or a hover no longer recomputes the BOM.
  if(changed.scene)updateTotals();
  const hb=$('hBox');if(hb){if(state.hDisp==='side'&&(state.mode==='path'||state.mode==='cable'||state.mode==='device')){
    const dr=state.mode==='path'?pathDraft:(state.mode==='cable'?draft:null),gd=GUIDES.find(x=>x.k===state.drawHKey),gc=gd?gd.c:'#111';
    const nh=cursor?cursor.h:drawHmm(state.active),lastH=(dr&&dr.nodes.length)?dr.nodes[dr.nodes.length-1].h:null;
    hb.style.display='block';
    hb.innerHTML=`<div style="display:flex;align-items:center;gap:8px"><span style="width:12px;height:26px;border-radius:3px;background:${gc};display:inline-block"></span>`
      +`<div><div style="font-size:16px;font-weight:700">${(nh/1000).toFixed(2)} m</div><div style="font-size:11px;color:var(--pc-dim,#666)">${esc(gd?guideLabel(gd):'')}</div></div></div>`
      +(lastH!=null?`<div style="font-size:11px;color:var(--pc-mute,#888);margin-top:4px">előző pont: ${(lastH/1000).toFixed(2)} m${Math.abs(lastH-nh)>1?' → '+(nh>lastH?'emelkedik ↑':'süllyed ↓'):''}</div>`:'');
  }else hb.style.display='none';}
  scheduleSave();}
function setTransform(){vp.setAttribute('transform',`translate(${state.panX},${state.panY}) scale(${state.zoom})`);}
// Text → markup, for element content AND attribute values (value="${esc(…)}"): quotes too, or a name holding a "
// ends the attribute. A number is text as well (it used to throw: numbers have no .replace).
function esc(t){return String(t||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}


// test hooks
window.paintStats=paintStats;window.invalidateLayers=invalidateLayers;window.drawSoon=drawSoon;
