# P3c: chroma scenes and ghosts (bundles 2 and 3 of nooro/CHROMA-SCENES-AND-GHOSTS.md). The page has not built these
# yet, so here Unreal goes first; the data is shared: nooro/data/chroma-scenes.json (scenes as primitives + keyframes)
# and nooro/data/ghost-motion.json (a 15-joint body and gesture clips as joint-angle keyframes), copied to Import/.
# As in P3b every grain is placed by the material from four random numbers and the time, on the same mesh
# (SM_ChromaGrains, 14 000 squares); this script turns the two files into HLSL tables inside the materials.
#   py step11_scenes.py materials   M_NooroScene, M_NooroGhost (and the scenes/ghosts switches in NooroIdeas)
#   py step11_scenes.py place       sites along the walk, folder Nooro/Scenes
import sys, json, math, random; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run, OUT

MAT, FOLDER = "/Game/Nooro/Materials", "Nooro/Scenes"
MPC = "/Game/Nooro/Ideas/NooroIdeas"
IMPORT = "C:/Nooro-UE/Nooro/Import"
MODE = sys.argv[1] if len(sys.argv) > 1 else "all"
mel, eal = unreal.MaterialEditingLibrary, unreal.EditorAssetLibrary
FL1, FL2, FL3 = (unreal.CustomMaterialOutputType.CMOT_FLOAT1, unreal.CustomMaterialOutputType.CMOT_FLOAT2,
                 unreal.CustomMaterialOutputType.CMOT_FLOAT3)
GROUPS = {"big": 0, "soft": 1, "mould": 2, "moving": 3}
TYPES = {"box": 1, "cyl": 2, "sphere": 3, "plane": 4, "figure": 5, "drape": 6}   # drape: a plane lying on the dunes
LIVE_LOOPS = {1: 2, 2: 3}          # imagined scenes play their motion twice, remembered ones three times
DISSOLVE = {1: 12.0, 2: 18.0}      # falling apart (imagined); details fading, then sifting back (remembered)

def f(v): return f"{float(v):.6g}"
def f3(v): return f"float3({f(v[0])},{f(v[1])},{f(v[2])})"
def f4(v): return f"float4({f(v[0])},{f(v[1])},{f(v[2])},{f(v[3])})"
def arr(kind, name, items): return f"static const {kind} {name}[{len(items)}] = {{{','.join(items)}}};\n"

# ---------------------------------------------------------------- the data, as tables
def body_tables(gm):
    J = gm["joints"]; names = [j["name"] for j in J]
    w = []
    for j in J:
        L = math.dist(j["a"], j["b"]); r = j["r"]
        w.append(2 * math.pi * r * L + 4 * math.pi * r * r)
    w[names.index("head")] *= 1.6; w[names.index("chest")] *= 1.3     # a little more of what is read first
    tot, cum, c = sum(w), [], 0
    for x in w: c += x; cum.append(c / tot)
    cum[-1] = 1.0001
    clips, keys = list(gm["clips"]), []
    crow = []
    for cn in clips:
        cl = gm["clips"][cn]; ks = len(keys) // 16
        for k in cl["keys"]:
            root = k.get("root", [0, 0])
            keys.append(f4([k["t"], root[0], root[1], 0]))
            for jn in names:
                a = k["j"].get(jn, [0, 0, 0]); keys.append(f4([a[0], a[1], a[2], 0]))
        crow.append(f4([ks, len(cl["keys"]), cl["keys"][-1]["t"], 1 if cl.get("loop") else 0]))
    cid = {n: i for i, n in enumerate(clips)}
    s = "static const int NJ = 15;\n"
    s += arr("int", "JPAR", [str(j["parent"]) for j in J])
    s += arr("float3", "JOFF", [f3(j["offset"]) for j in J])
    s += arr("float3", "JCA", [f3(j["a"]) for j in J])
    s += arr("float3", "JCB", [f3(j["b"]) for j in J])
    s += arr("float", "JCR", [f(j["r"]) for j in J])
    s += arr("float", "JCUM", [f(x) for x in cum])
    s += arr("float4", "CLIP", crow)
    s += arr("float4", "KEY", keys)
    pers = [str(cid[n]) for n in gm["snippets"]["personal"]]; crs = [str(cid[n]) for n in gm["snippets"]["crossing"]]
    s += arr("int", "PERS", pers) + f"static const int NPERS = {len(pers)};\n"
    s += arr("int", "CROSS", crs) + f"static const int NCROSS = {len(crs)};\n"
    s += f"static const int C_EMBRACE = {cid['embrace']};\nstatic const int C_WAVE = {cid['wave']};\n"
    durs = {n: gm["clips"][n]["keys"][-1]["t"] for n in clips}
    return s, cid, durs

def area(p):
    t, s = p["type"], p["size"]
    if t == "box": a = 2 * (s[0] * s[1] + s[1] * s[2] + s[0] * s[2])
    elif t == "cyl": a = math.pi * s[0] * s[1] + math.pi * s[0] * s[0] / 2
    elif t == "sphere":
        a = 4 * math.pi * ((((s[0] * s[1]) ** 1.6 + (s[1] * s[2]) ** 1.6 + (s[0] * s[2]) ** 1.6) / 3) ** (1 / 1.6)) / 4
        if p.get("hemi"): a /= 2
    elif t in ("plane", "drape"): a = s[0] * s[2] * .5
    else: a = 1.8 * (s[1] / 1.8) ** 2
    return a

def scene_tables(cs, cid):
    PR, KP, SC, info = [], [], [], []
    for sc in cs["scenes"]:
        parts = sc["parts"]; first = len(PR) // 9; n = len(parts)
        # the 25% rule: the top quarter by importance stays whole and takes its colour in focus
        ntop = max(1, math.ceil(n * .25))
        rank = sorted(range(n), key=lambda i: -parts[i]["importance"])
        top = {i: k + 1 for k, i in enumerate(rank[:ntop])}
        w = [area(p) ** .75 * (1 if i in top else .8) for i, p in enumerate(parts)]
        tot, cum, c = sum(w), [], 0
        for x in w: c += x; cum.append(c / tot)
        cum[-1] = 1.0001
        # forming order: big, soft, the moulds (in 'order' when imagined), the moving things
        orders = sorted({p.get("order", 0) for p in parts if p["group"] == "mould"})
        sched = []
        nsoft = nmov = 0
        for p in parts:
            g = p["group"]
            if g == "big": si, di, sr, dr = 0, 7, 0, 3
            elif g == "soft": si, di, sr, dr = 5 + 1.5 * nsoft, 6, 1 + .4 * nsoft, 3; nsoft += 1
            elif g == "mould":
                k = orders.index(p.get("order", 0)) / max(1, len(orders))
                si, di, sr, dr = 10 + 15 * k, 5, 2 + 3 * k, 3
            else: si, di, sr, dr = 26 + 1.5 * nmov, 7, 4 + .3 * nmov, 3.5; nmov += 1
            sched.append((si, di, sr, dr))
        tf_i = max(a + b for a, b, _, _ in sched) + 1
        drafts = []
        rad = max(math.hypot(p["at"][0], p["at"][2]) + max(p["size"][0], p["size"][2]) * .5 for p in parts)
        for i, p in enumerate(parts):
            si, di, sr, dr = sched[i]
            until = move_at = -1
            didx = -1
            if "draft" in p:
                until = max(p["draft"]["until"], si + di + 2); didx = first + n + len(drafts); drafts.append(p["draft"])
                tf_i = max(tf_i, until + 4)
            if "move" in p:
                move_at = max(p["move"]["at"], si + di + 2); tf_i = max(tf_i, move_at + 4)
            ks = len(KP) // 2; keys = p.get("keys", [])
            for k in keys: KP += [f4(k[0:4]), f4([k[4], k[5], k[6], 0])]
            mv = p.get("move", {}).get("by", [0, 0, 0])
            PR += [f4([TYPES[p["type"]], GROUPS[p["group"]], p["importance"], top.get(i, 0)]),
                   f4(p["at"] + [p.get("hemi", 0)]),
                   f4(p["size"] + [p.get("ripple", 0)]),
                   f4(p.get("rot", [0, 0, 0]) + [cid[p["clip"]] if "clip" in p else -1]),
                   f4(p["colour"] + [cum[i]]),
                   f4(p.get("pivot", p["at"]) + [ks]),
                   f4([len(keys), didx, until, move_at]),
                   f4(mv + [random.Random(len(PR)).random()]),
                   f4([si, di, sr, dr])]
        for d in drafts:
            PR += [f4([TYPES[d["type"]], 0, 0, 0]), f4(d["at"] + [d.get("hemi", 0)]), f4(d["size"] + [0]),
                   f4(d.get("rot", [0, 0, 0]) + [-1])] + [f4([0, 0, 0, 0])] * 5
        tf_r = max(a + b for _, _, a, b in sched) + 1
        e_i = tf_i + LIVE_LOOPS[1] * sc["loop"] + DISSOLVE[1]
        e_r = tf_r + LIVE_LOOPS[2] * sc["loop"] + DISSOLVE[2]
        SC += [f4([first, n, sc["loop"], rad]), f4([tf_i, tf_r, e_i, e_r]), f4([ntop, 0, 0, 0])]
        info.append({"name": sc["name"], "parts": n, "top": [parts[i]["name"] for i in rank[:ntop]],
                     "form_imagined": round(tf_i, 1), "form_remembered": round(tf_r, 1), "end": [round(e_i, 1), round(e_r, 1)]})
    if not KP: KP = [f4([0, 0, 0, 0])] * 2
    s = arr("float4", "PR", PR) + arr("float4", "KP", KP) + arr("float4", "SC", SC)
    s += f"static const float LIVE_I = {LIVE_LOOPS[1]}.;\nstatic const float LIVE_R = {LIVE_LOOPS[2]}.;\n"
    return s, info

# ---------------------------------------------------------------- shader code
LIB = r"""
float N_d0(float2 p){ float2 q = p*.011; q += .55*float2(sin(q.y*1.3 + 1.7), sin(q.x*1.1 + .4));
  float a = 1. - abs(sin(q.x*.9 + q.y*.42)), b = 1. - abs(sin(q.x*1.7 - q.y*.95 + 2.1)), c = sin(q.x*.37 + q.y*.21 + .5);
  return 18.*pow(a, 1.6) + 7.*pow(b, 1.6) + 10.*c; }
float3 N_hue(float h){ return .5 + .5*cos(6.2832*(h + float3(0., .33, .67))); }
float N_h1(uint n){ n ^= n>>16; n *= 0x7feb352du; n ^= n>>15; n *= 0x846ca68bu; n ^= n>>16; return float(n>>8) * (1./16777216.); }
float N_hc(float n, float seed, float k){ uint2 q = asuint(int2(floor(float2(n*7. + k, seed*100000.)))); return N_h1(q.x*1597334677u ^ q.y*3812015801u); }
float N_vn(float x){ float i = floor(x), t = x - i; t = t*t*(3. - 2.*t); return lerp(N_hc(i, .37, 5.), N_hc(i + 1., .37, 5.), t); }
float3 N_wob(float3 p, float t, float s){ return float3(sin(p.y*.11 + t*1.3 + s*40.), sin(p.x*.09 - t*1.1 + s*17.), cos(p.z*.1 + t*.9 + s*29.)); }
float3 N_strand(float3 root, float3 tip, float s, float id, float t, float amp){
  float3 ax = tip - root; float len = length(ax); float3 dir = ax/max(len, 1e-3);
  float3 up = abs(dir.y) > .9 ? float3(1,0,0) : float3(0,1,0); float3 a = normalize(cross(dir, up)), b = cross(dir, a);
  float ang = id*6.2832 + s*(2. + 3.*id), br = min(len*.05, 4.)*(1. - s*.7), w = amp*len*.1*pow(max(s, 0.), 1.4);
  return root + ax*s + a*(cos(ang)*br + w*sin(s*7. - t*5. + id*9.)) + b*(sin(ang)*br + w*.7*cos(s*5. - t*4.3 + id*5.)); }
// degrees [rx, ry, rz]: roll, then pitch, then yaw (the ghost-motion.json convention)
float3x3 N_rot(float3 d){ float3 a = d*.01745329; float cx = cos(a.x), sx = sin(a.x), cy = cos(a.y), sy = sin(a.y), cz = cos(a.z), sz = sin(a.z);
  float3x3 RX = float3x3(1,0,0, 0,cx,sx, 0,-sx,cx);
  float3x3 RY = float3x3(cy,0,sy, 0,1,0, -sy,0,cy);
  float3x3 RZ = float3x3(cz,-sz,0, sz,cz,0, 0,0,1);
  return mul(RY, mul(RX, RZ)); }
struct NPose { int k0; int k1; float w; };
NPose N_clip(int c, float t){
  NPose P; float4 C = CLIP[c]; int ks = (int)C.x, nk = (int)C.y; float dur = C.z;
  t = C.w > .5 ? t - dur*floor(t/dur) : clamp(t, 0., dur);
  P.k0 = ks + nk - 1; P.k1 = P.k0; P.w = 0.;
  [loop] for (int i = nk - 2; i >= 0; i--) {
    float ta = KEY[(ks + i)*16].x, tb = KEY[(ks + i + 1)*16].x;
    if (t <= tb) { P.k0 = ks + i; P.k1 = ks + i + 1; float x = saturate((t - ta)/max(tb - ta, 1e-3)); P.w = x*x*(3. - 2.*x); } }
  return P; }
float3 N_ang(NPose P, int j){ return lerp(KEY[P.k0*16 + 1 + j].xyz, KEY[P.k1*16 + 1 + j].xyz, P.w); }
float2 N_root(NPose P){ return lerp(KEY[P.k0*16].yz, KEY[P.k1*16].yz, P.w); }
// the walk, made in the shader: hips, knees, a counter-swing of the arms, a slight forward lean
float3 N_gait(int j, float ph){
  float s = sin(ph);
  if (j == 11) return float3(26.*s, 0, 0);
  if (j == 13) return float3(-26.*s, 0, 0);
  if (j == 12) return float3(-(5. + 45.*pow(saturate(cos(ph)), 1.5)), 0, 0);
  if (j == 14) return float3(-(5. + 45.*pow(saturate(-cos(ph)), 1.5)), 0, 0);
  if (j == 5) return float3(-16.*s, 0, 4);
  if (j == 8) return float3(16.*s, 0, -4);
  if (j == 6 || j == 9) return float3(14., 0, 0);
  if (j == 2) return float3(0, 6.*s, 0);
  if (j == 1) return float3(-4., 0, 0);
  return 0; }
// joint b of a body standing on 'base', facing yaw (degrees), scaled by sc: its place and its frame
float3 N_joint(int b, float3 base, float yaw, float sc, int clip, float ct, float cw, float ph, float ga, float hx, out float3x3 Rb){
  int ch[6] = {0, 0, 0, 0, 0, 0}; int n = 0; int j = b;
  [unroll] for (int i = 0; i < 6; i++) { if (j >= 0) { ch[n] = j; n++; j = JPAR[j]; } }
  NPose P; P.k0 = 0; P.k1 = 0; P.w = 0.; float2 rt = 0;
  if (clip >= 0) { P = N_clip(clip, ct); rt = N_root(P)*cw; }
  float dy = rt.x + ga*(.025*cos(2.*ph) - .02);
  float3x3 R = N_rot(float3(0, yaw + rt.y, 0));
  float3 pos = base + float3(0, 1. + dy, 0)*sc;
  [loop] for (int k = n - 1; k >= 0; k--) {
    int jj = ch[k];
    if (k < n - 1) pos += mul(R, JOFF[jj])*sc;
    float3 an = ga*N_gait(jj, ph);
    if (clip >= 0) an += cw*N_ang(P, jj);
    if (jj == 4) an.y += hx; if (jj == 3) an.y += hx*.4;
    R = mul(R, N_rot(an)); }
  Rb = R; return pos; }
// a grain on the body's capsules: g picks the bone (by surface), u along it, v round it
float3 N_bodyGrain(float g, float u, float v, float w, float3 base, float yaw, float sc, int clip, float ct, float cw, float ph, float ga, float hx, out float fy){
  int b = 14; [loop] for (int i = 14; i >= 0; i--) if (g < JCUM[i]) b = i;
  float3x3 R; float3 jp = N_joint(b, base, yaw, sc, clip, ct, cw, ph, ga, hx, R);
  float3 A = JCA[b], B = JCB[b]; float r = JCR[b]; float3 ax = B - A; float L = max(length(ax), 1e-3); float3 d = ax/L;
  float3 up = abs(d.y) > .9 ? float3(1,0,0) : float3(0,1,0); float3 e1 = normalize(cross(d, up)), e2 = cross(d, e1);
  float ext = r/L; float t = lerp(-ext, 1. + ext, u);
  float o = t < 0. ? -t*L : (t > 1. ? (t - 1.)*L : 0.); float k = sqrt(saturate(1. - o*o/(r*r)));
  float a = v*6.2832; float rr = r*k*(.82 + .18*w);
  float3 q = A + ax*saturate(t) + d*(t < 0. ? -o : o) + (e1*cos(a) + e2*sin(a))*rr;
  float3 P = jp + mul(R, q)*sc;
  fy = saturate((P.y - base.y)/(1.8*sc));
  return P; }
// a grain drawn as the page's chroma point: turned to the camera, 1.2..7 pixels, silver at rest, oil-on-water in motion
float3 N_draw(float3 P, float A, float ch, float sz, float3 pc, float pk, float3 LP, float3 AP, float3 Cam, float3 Fwd, float Time, float4 aS, out float3 Col, out float Alp){
  float3 camG = float3(Cam.y, Cam.z, -Cam.x)/100.;
  float3 fw = normalize(float3(Fwd.y, Fwd.z, -Fwd.x));
  float3 p = P - camG; float vD = length(p); float wz = dot(p, fw);
  Col = 0; Alp = 0;
  if (wz < .3 || A < .003) return -LP;
  float foc = ResolvedView.ViewToClip[1][1] * ResolvedView.ViewSizeAndInvSize.y * .5;
  float px = clamp(sz*.55*foc/wz, 1.2, 7.); float dm = px*wz/foc;
  float tw = .7 + .3*sin(Time*7. + aS.w*90.);
  float3 col = lerp(float3(.82, .86, .95), N_hue(frac(aS.w*.7 + dot(normalize(p), float3(.3, .5, .2))*.8 + Time*.06))*1.25, ch);
  col = lerp(col, pc, pk);
  Col = col*tw; Alp = A*smoothstep(450., 220., vD);
  float3 PU = float3(-P.z, P.x, P.y)*100.;
  float3 dir = normalize(PU - Cam); float3 ux = normalize(cross(dir, float3(0,0,1))); float3 vy = cross(ux, dir);
  return PU + (LP.x*ux + LP.y*vy)*(dm*50.) - (AP + LP); }
"""

GHOST = r"""
float3 NGhostMain(float3 LP, float3 AP, float3 Cam, float3 Fwd, float Time, float2 S1, float2 S2, float Kind, float Seed, float Phase,
                  float Scale, float ClipO, float DirO, float Op, out float3 Col, out float Alp){
  Col = 0; Alp = 0;
  float3 camG = float3(Cam.y, Cam.z, -Cam.x)/100.;
  float2 cc = float2(AP.y, -AP.x)/100.;
  if (Op < .01 || length(camG.xz - cc) > 450.) return -LP;
  float4 aS = float4(S1, S2);
  float sc = max(Scale, .2), v = .9*sc;
  float Pd = 80. + 40.*frac(Seed*7.3), T = Time + Phase, n = floor(T/Pd), age = T - n*Pd;
  float r1 = N_hc(n, Seed, 1.), r2 = N_hc(n, Seed, 2.), r3 = N_hc(n, Seed, 3.), r4 = N_hc(n, Seed, 4.);
  int forced = (int)(ClipO + .5) - 1;          /* for checking: a chosen clip (index + 1) and direction (degrees) */
  if (forced >= 0) r1 = frac(DirO/360.);
  float2 D = float2(sin(r1*6.2832), cos(r1*6.2832)), Nn = float2(D.y, -D.x);
  bool crossing = Kind > 1.5;
  float gi = (crossing && aS.x >= .5) ? 1. : 0.;
  float g = crossing ? frac(aS.x*2.) : aS.x;
  float2 pos = cc, head = D, trailP = cc; float yaw = 0., ga = 0., cw = 0., ct = 0., vis = 0., walking = 0., sw = 0., trailOk = 0.;
  int clip = -1; float spark = 0., tEnd = 0.;
  float lagS = aS.y*3.*v;
  if (!crossing) {   /* a wanderer: walks, stops for a personal snippet, walks on */
    float L = 34.*sc, h = L*.5; int ci = forced >= 0 ? forced : PERS[min((int)floor(r3*NPERS), NPERS - 1)]; float cd = CLIP[ci].z;
    float t1 = h/v, t2 = t1 + cd, t3 = t2 + h/v; tEnd = t3;
    if (age < t1) { sw = age*v; walking = 1.; } else if (age < t2) { sw = h; clip = ci; ct = age - t1; cw = 1.; } else { sw = h + (age - t2)*v; walking = 1.; }
    ga = age < t1 ? smoothstep(0., .7, t1 - age) : (age < t2 ? 0. : smoothstep(0., .7, age - t2));
    float m = forced >= 0 ? 0. : 1.6*sc, kf = .17/sc;
    pos = cc - D*h + D*sw + Nn*(m*sin(sw*kf + r2*6.));
    head = D + Nn*(m*kf*cos(sw*kf + r2*6.));
    float sp = sw - lagS; trailOk = sp > 0. ? walking : 0.; trailP = cc - D*h + D*sp + Nn*(m*sin(sp*kf + r2*6.));
    vis = smoothstep(0., 2.5, age)*(1. - smoothstep(t3 - 3., t3, age));
  } else {           /* a crossing: two come toward each other, share one gesture, and part */
    int ci = forced >= 0 ? forced : CROSS[min((int)floor(r3*NCROSS), NCROSS - 1)]; float cd = CLIP[ci].z;
    float gap = (ci == C_EMBRACE ? .3 : (ci == C_WAVE ? 2.5 : .75))*sc, Dd = 20.*sc;
    float t1 = (Dd - gap)/v, t2 = t1 + cd, dep = 22.*sc, t3 = t2 + dep/v; tEnd = t3;
    float sg = gi < .5 ? -1. : 1.;
    float2 din = -sg*D;
    float th = (40. + 40.*r4)*.01745329; float2 dout = float2(din.x*cos(th) + din.y*sin(th), -din.x*sin(th) + din.y*cos(th));
    float lat = gi*1.4*sc;
    if (age < t1) { sw = age*v; walking = 1.; pos = cc + sg*D*(Dd - sw) + Nn*lat*(1. - sw/(Dd - gap)); head = din;
      float sp = sw - lagS; trailOk = sp > 0. ? 1. : 0.; trailP = cc + sg*D*(Dd - sp) + Nn*lat*(1. - sp/(Dd - gap)); }
    else if (age < t2) { pos = cc + sg*D*gap; head = din; clip = ci; ct = age - t1; cw = 1.; }
    else { float sd = (age - t2)*v; walking = 1.; pos = cc + sg*D*gap + dout*sd; head = lerp(din, dout, smoothstep(0., 1.2, age - t2)); }
    ga = age < t1 ? smoothstep(0., .7, t1 - age) : (age < t2 ? 0. : smoothstep(0., .7, age - t2));
    vis = smoothstep(0., 2.5, age)*(1. - smoothstep(t3 - 3., t3, age));
    /* an embrace leaves a hearth's spark where they met */
    if (ci == C_EMBRACE && gi < .5 && frac(aS.w*53.1) < .015 && age > t2 - 1.) {
      float st = age - (t2 - 1.); if (st > 62.) return -LP;
      float3 sp3 = float3(cc.x, N_d0(cc) + lerp(1.1*sc, .15*sc, smoothstep(0., 6., st)), cc.y);
      sp3 += float3(sin(aS.y*40. + Time*.7), .3*sin(Time*1.3 + aS.z*20.), cos(aS.y*31. + Time*.6))*(.06 + .12*aS.z)*sc;
      float fl = .65 + .35*sin(Time*9. + aS.z*50.)*sin(Time*3.1 + aS.y*20.);
      return N_draw(sp3, fl*(1. - smoothstep(50., 62., st))*Op, 0., .55, float3(1.7, .9, .4), 1., LP, AP, Cam, Fwd, Time, aS, Col, Alp);
    }
  }
  yaw = degrees(atan2(head.x, head.y));
  if (vis <= 0.) return -LP;
  /* corporeal (dense, silver) <-> faded (sparse, chroma-tinted), on a slow cycle */
  float cor = smoothstep(.15, .85, .5 + .5*sin(Time*6.2832/(15. + 9.*frac(Seed*3.7)) + Seed*9. + gi*2.1));
  float kd = frac(aS.w*3.17);
  if (kd > (crossing ? .86 : .45)*(.3 + .7*cor)) return -LP;
  /* they never look at you: a head that would face the traveller turns aside */
  float2 dc = camG.xz - pos; float hx = walking*22.*sin(Time*.45 + Seed*20. + gi*3.);
  if (length(dc) < 150.) { float dl = degrees(atan2(dc.x, dc.y)) - yaw; dl -= 360.*floor((dl + 180.)/360.);
    if (abs(dl + hx) < 50.) hx += (dl + hx >= 0. ? -1. : 1.)*(50. - abs(dl + hx)); }
  float3 base = float3(pos.x, N_d0(pos), pos.y);
  float ph = sw/(1.4*sc)*6.2832, fy;
  float3 P; float A, ch, sz = .2;
  if (frac(aS.w*31.7) < .06) {   /* the faint strand trail behind a walking ghost */
    if (trailOk < .5) return -LP;
    P = float3(trailP.x, N_d0(trailP) + (.3 + 1.1*aS.z)*sc, trailP.y) + N_wob(float3(trailP.x, aS.z*20., trailP.y)*3., Time, aS.w)*.22*sc;
    A = vis*.28*(1. - aS.y)*walking; ch = .7; sz = .16;
  } else {
    P = N_bodyGrain(g, aS.y, aS.z, frac(aS.w*7.1), base, yaw, sc, clip, ct, cw, ph, ga, hx, fy);
    P += N_wob(P*3., Time, aS.w)*(1. - cor)*.07*sc + float3(0, (1. - cor)*.18*sc*frac(aS.w*9.1), 0);
    A = vis*(.3 + .7*cor)*.75; ch = .1 + .75*(1. - cor);
  }
  return N_draw(P, A*Op, ch, sz, 0, 0., LP, AP, Cam, Fwd, Time, aS, Col, Alp);
}
"""

SCENE = r"""
float3 N_shape(int ri, float gl, float u, float v, float t, out float fy){
  float4 R0 = PR[ri*9], R1 = PR[ri*9 + 1], R2 = PR[ri*9 + 2], R3 = PR[ri*9 + 3];
  float ty = R0.x; float3 s = R2.xyz; float3 p = 0; fy = u;
  if (ty > 4.5 && ty < 5.5) {   /* a figure: a ghost's body, posed */
    float sc = s.y/1.8;
    return N_bodyGrain(gl, u, v, frac(gl*7.31 + u), R1.xyz, R3.y, sc, (int)R3.w, t, 1., 0., 0., 0., fy); }
  if (ty < 1.5) {   /* box */
    float3 h = s*.5; float Axy = s.x*s.y, Ayz = s.y*s.z, Axz = s.x*s.z, tot = Axy + Ayz + Axz, x = gl*tot*2., sg = 1.;
    if (x >= tot) { x -= tot; sg = -1.; }
    if (x < Axy) p = float3((u - .5)*s.x, (v - .5)*s.y, sg*h.z);
    else if (x < Axy + Ayz) p = float3(sg*h.x, (u - .5)*s.y, (v - .5)*s.z);
    else p = float3((u - .5)*s.x, sg*h.y, (v - .5)*s.z);
    fy = saturate(p.y/max(s.y, 1e-3) + .5);
  } else if (ty < 2.5) {   /* cylinder */
    float r = s.x*.5, side = 6.2832*r*s.y, caps = 6.2832*r*r, a = v*6.2832;
    if (gl*(side + caps) < side) p = float3(cos(a)*r, (u - .5)*s.y, sin(a)*r);
    else { float rr = sqrt(u)*r; p = float3(cos(a)*rr, (frac(gl*13.7) < .5 ? -.5 : .5)*s.y, sin(a)*rr); }
    fy = saturate(p.y/max(s.y, 1e-3) + .5);
  } else if (ty < 3.5) {   /* sphere, or half of one */
    float z = 2.*u - 1., a = v*6.2832, q = sqrt(saturate(1. - z*z)); float3 d = float3(q*cos(a), z, q*sin(a));
    if (abs(R1.w) > .5) d.y = abs(d.y)*sign(R1.w);
    p = d*s*.5; fy = d.y*.5 + .5;
    p += d*R2.w*sin(p.x*5.1 + t*1.9 + gl*3.)*cos(p.z*4.3 + t*1.4);
  } else {   /* a sheet */
    p = float3((u - .5)*s.x, 0, (v - .5)*s.z); fy = v;
    p.y += R2.w*sin(p.x*2.1 + t*1.7)*cos(p.z*1.7 + t*1.3);
  }
  return mul(N_rot(R3.xyz), p) + R1.xyz; }

float3 NSceneMain(float3 LP, float3 AP, float3 Cam, float3 Fwd, float Time, float2 S1, float2 S2, float Scene, float Mode, float Seed,
                  float Phase, float Scale, float Yaw, float Op, out float3 Col, out float Alp){
  Col = 0; Alp = 0;
  float3 camG = float3(Cam.y, Cam.z, -Cam.x)/100.;
  float2 cc = float2(AP.y, -AP.x)/100.;
  if (Op < .01 || length(camG.xz - cc) > 450.) return -LP;
  float4 aS = float4(S1, S2);
  int si = (int)(Scene + .5); float4 H0 = SC[si*3], H1 = SC[si*3 + 1], H2 = SC[si*3 + 2];
  int first = (int)H0.x, np = (int)H0.y; float loopT = H0.z, rad = H0.w;
  bool im = Mode < 1.5;
  float Tf = im ? H1.x : H1.y, E = im ? H1.z : H1.w;
  float Pd = max(H1.z, H1.w) + 60. + 80.*frac(Seed*7.3), T = Time + Phase, n = floor(T/Pd), age = T - n*Pd;
  if (age > E) return -LP;
  float sc = max(Scale, .2);
  /* which part this grain belongs to (by surface), and where in that part */
  int pi = first + np - 1; [loop] for (int i = np - 1; i >= 0; i--) if (aS.x < PR[(first + i)*9 + 4].w) pi = first + i;
  float c0 = pi > first ? PR[(pi - 1)*9 + 4].w : 0., c1 = PR[pi*9 + 4].w;
  float gl = saturate((aS.x - c0)/max(c1 - c0, 1e-5));
  float4 R0 = PR[pi*9], R4 = PR[pi*9 + 4], R5 = PR[pi*9 + 5], R6 = PR[pi*9 + 6], R7 = PR[pi*9 + 7], R8 = PR[pi*9 + 8];
  float grp = R0.y, imp = R0.z; int top = (int)R0.w; float psd = R7.w;
  /* the 25% rule: outside the top quarter each part decays by its own wandering amount */
  float decay = top > 0 ? 0. : .2 + .7*N_vn(psd*31. + Seed*7. + Time/23.);
  if (frac(aS.w*17.3) < decay*.65) return -LP;
  float st = im ? R8.x : R8.z, du = im ? R8.y : R8.w;
  /* the motion it replays */
  float lt = 0., err = 0.;
  if (age > Tf) { float la = age - Tf; float li = floor(la/loopT); lt = la - li*loopT;
    if (!im) { err = li*.15; lt += err*loopT*.4*(N_hc(psd*100., Seed + n*.13, li) - .5); } }
  float fy; float3 p = N_shape(pi, gl, aS.y, aS.z, Time, fy);
  float trans = 0.;
  if (im && R6.y >= 0. && age < R6.z + 3.) {   /* imagined first as something else, then replaced */
    float fd; float3 pd = N_shape((int)R6.y, gl, aS.y, aS.z, Time, fd); float k = smoothstep(R6.z, R6.z + 3., age - aS.w*.8);
    p = lerp(pd, p, k); trans = sin(3.14159*k); }
  if (im && R6.w > 0.) { float k = smoothstep(R6.w, R6.w + 3., age - aS.w*.6); p += R7.xyz*(1. - k); trans = max(trans, sin(3.14159*k)); }
  int nk = (int)R6.x;
  if (nk > 0) { int ks = (int)R5.w; float3 dd = KP[ks*2].yzw, aa = KP[ks*2 + 1].xyz;
    [loop] for (int k = 0; k < nk - 1; k++) { float ta = KP[(ks + k)*2].x, tb = KP[(ks + k + 1)*2].x;
      if (lt >= ta && lt <= tb) { float x = saturate((lt - ta)/max(tb - ta, 1e-3)); x = x*x*(3. - 2.*x);
        dd = lerp(KP[(ks + k)*2].yzw, KP[(ks + k + 1)*2].yzw, x); aa = lerp(KP[(ks + k)*2 + 1].xyz, KP[(ks + k + 1)*2 + 1].xyz, x); } }
    p = R5.xyz + mul(N_rot(aa), p - R5.xyz) + dd; }
  /* into the world: scaled, turned to face the walk, standing on the sand at the scene's centre */
  float cy = cos(Yaw*.01745329), sy = sin(Yaw*.01745329);
  float y0 = N_d0(cc);
  float3 q = p*sc; float3 Tw = float3(cc.x + q.x*cy + q.z*sy, y0 + q.y, cc.y - q.x*sy + q.z*cy);
  if (R0.x > 5.5) Tw.y = N_d0(Tw.xz) + q.y;   /* a draped sheet follows the dunes */
  float3 C = float3(cc.x, y0, cc.y);
  float2 Wd = normalize(float2(.83, -.56)), Wz = float2(-Wd.y, Wd.x);
  Tw += N_wob(Tw*1.7, Time*.6, psd)*(decay*.12 + err*.25)*sc + float3(sin(Time*.13 + psd*20.), 0, cos(Time*.11 + psd*7.))*decay*.15*sc;
  /* forming, in the order of the lake example */
  float3 P = Tw; float A = 1., ch = 0.; float e = 1.;
  if (grp < .5) {          /* the big movement: swirled in */
    float dl = aS.w*.35*du; e = saturate((age - st - dl)/(du*.65));
    float rr = rad*sc*1.3*sqrt(frac(aS.w*5.3)), an = aS.z*6.2832 + 1.;
    float2 r0 = float2(cos(an), sin(an))*rr; float2 t0 = Tw.xz - cc;
    float2 hz = lerp(r0, t0, e); float sa = (1. - e)*2.8, ca = cos(sa), sn = sin(sa);
    hz = float2(hz.x*ca - hz.y*sn, hz.x*sn + hz.y*ca);
    float yr = N_d0(cc + r0);
    P = float3(cc.x + hz.x, lerp(yr, Tw.y, e) + sin(3.14159*e)*2.*sc, cc.y + hz.y);
  } else if (grp < 1.5) {  /* soft surroundings rise */
    float dl = aS.w*.3*du; e = saturate((age - st - dl)/(du*.7));
    float3 s0 = float3(Tw.x, N_d0(Tw.xz) - .3, Tw.z);
    P = lerp(s0, Tw, e) + N_wob(Tw, Time, aS.w)*sin(3.14159*e)*.4*sc;
  } else if (grp < 2.5) {  /* a mould filled from the bottom up by the wind */
    float dl = fy*.6*du + aS.w*.1*du; e = saturate((age - st - dl)/(du*.35));
    float2 s2 = Tw.xz - Wd*(5. + 7.*aS.w)*sc; float3 s0 = float3(s2.x, N_d0(s2) + .2, s2.y);
    P = lerp(s0, Tw, e) + float3(0, sin(3.14159*e)*(1. + 1.5*aS.z)*sc, 0) + N_wob(Tw, Time, aS.w)*sin(3.14159*e)*.3*sc;
  } else {                 /* the moving things: strands dig across the sand, then become them */
    float pr = saturate((age - st)/du);
    float side = frac(psd*7.) < .5 ? -1. : 1.;
    float2 r2 = cc + Wz*side*rad*sc*1.4 - Wd*rad*sc*.4; float3 root = float3(r2.x, N_d0(r2) + .15, r2.y);
    float2 b2 = float2(cc.x + R5.x*sc*cy + R5.z*sc*sy, cc.y - R5.x*sc*sy + R5.z*sc*cy); float3 tb = float3(b2.x, N_d0(b2) + .15, b2.y);
    float spos = frac(aS.w*5.)*saturate(pr/.65), id = floor(aS.z*4.)/4.;
    float3 Ps = N_strand(root, tb, spos, id, Time*1.4, .4); Ps.y = max(Ps.y, N_d0(Ps.xz) + .1);
    float m = smoothstep(.65, .95, pr - aS.y*.05);
    P = lerp(Ps, Tw, m) + N_wob(Tw, Time, aS.w)*sin(3.14159*m)*.3*sc;
    e = m; ch = max(ch, .55*(1. - m)*step(.001, pr));
  }
  A = age < st ? 0. : smoothstep(0., .06, e + (grp > 2.5 ? .5*step(.001, (age - st)/du) : 0.));
  ch = max(ch, sin(3.14159*e)*(im ? 1. : .7));
  ch = max(ch, trans*.9);
  /* colour follows focus: only the top parts take their true colour, and only while in focus */
  float fo = 0.;
  if (top > 0) {
    if (age < Tf) { if (im) { float x = (age - (st + du*.8))/2.5; fo = exp(-x*x); } }
    else { float lf = (age - Tf)/5.; float cur = floor(lf) - H2.x*floor(floor(lf)/H2.x);
      if (abs(cur - (top - 1)) < .5) fo = sin(3.14159*frac(lf)); } }
  float pk = lerp(.6*(1. - .6*decay), 1., fo)*(im ? 1. : .85)*(1. - ch);
  float3 pc = R4.xyz*(1. + .25*fo);
  /* the end: imagined scenes fall apart; remembered ones lose their details first, then sift back into the dunes */
  float Tl = Tf + loopT*(im ? LIVE_I : LIVE_R), e2 = 0.;
  if (im) e2 = saturate((age - Tl - (1. - fy)*4. - aS.w*2.)/5.);
  else e2 = max(smoothstep(Tl + 7.*imp, Tl + 7.*imp + 2.5, age - aS.w), saturate((age - Tl - 8. - aS.w*2.)/6.));
  if (e2 > 0.) { float2 d2 = Tw.xz + Wd*(2. + 8.*aS.w)*sc; float3 de = float3(d2.x, N_d0(d2) + .1, d2.y);
    P = lerp(P, de, e2*e2) + float3(0, sin(3.14159*e2)*.8*sc, 0) + N_wob(P, Time, aS.w)*sin(3.14159*e2)*.4*sc;
    ch = max(ch, sin(3.14159*e2)*.8); A *= 1. - smoothstep(.7, 1., e2); pk *= 1. - e2; }
  float sz = .17*(1. + .8*decay);
  return N_draw(P, A*.6*Op, ch, sz, pc, pk, LP, AP, Cam, Fwd, Time, aS, Col, Alp);
}
"""

DOT = r"""
float r = length(Crn)*.5;
return Col * smoothstep(.5, .08, r) * Alp * .7 * Glow;
"""

def tables_code(globals_):
    # The tables and functions must be global: this node closes its own function, defines them, and opens a dummy one
    # that the editor's closing brace ends. Guarded, since the editor may emit a node more than once.
    return ("return 0.;\n}\n#ifndef NOORO_P3C_GLOBALS\n#define NOORO_P3C_GLOBALS\n" + globals_ +
            "\n#endif\n#define NOORO_CAT2(a, b) a##b\n#define NOORO_CAT(a, b) NOORO_CAT2(a, b)\n"
            "float NOORO_CAT(NooroP3cDummy, __LINE__)() {\nreturn 0.;")

# ---------------------------------------------------------------- material building (as step10)
def custom(mat, code, inputs, x, y, desc, out=FL3, extra=()):
    e = mel.create_material_expression(mat, unreal.MaterialExpressionCustom, x, y)
    e.set_editor_property("code", code); e.set_editor_property("description", desc); e.set_editor_property("output_type", out)
    ins = []
    for nm in inputs:
        ci = unreal.CustomInput(); ci.set_editor_property("input_name", nm); ins.append(ci)
    e.set_editor_property("inputs", ins)
    if extra:
        outs = []
        for nm, t in extra:
            co = unreal.CustomOutput(); co.set_editor_property("output_name", nm); co.set_editor_property("output_type", t); outs.append(co)
        e.set_editor_property("additional_outputs", outs)
    return e

def expr(mat, cls, x, y, **props):
    e = mel.create_material_expression(mat, cls, x, y)
    for k, v in props.items(): e.set_editor_property(k, v)
    return e

def scalar(mat, name, val, x, y, prim=None):
    e = expr(mat, unreal.MaterialExpressionScalarParameter, x, y, parameter_name=name, default_value=val, group="Nooro")
    if prim is not None:
        e.set_editor_property("use_custom_primitive_data", True); e.set_editor_property("primitive_data_index", prim)
    return e

def idea(mat, i, x, y):
    m = expr(mat, unreal.MaterialExpressionMultiply, x + 200, y)
    for pin, suf, dy in (("A", "On", 0), ("B", "Opacity", 50)):
        c = expr(mat, unreal.MaterialExpressionCollectionParameter, x, y + dy, collection=unreal.load_asset(MPC), parameter_name=f"{i}_{suf}")
        mel.connect_material_expressions(c, "", m, pin)
    return m

def wire(mat, node, srcs):
    for pin, src in srcs.items(): mel.connect_material_expressions(src, "", node, pin)

def grain_material(name, globals_, main_code, params, ideaname, glow):
    full = f"{MAT}/{name}"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    m = unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, MAT, unreal.Material, unreal.MaterialFactoryNew())
    m.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("blend_mode", unreal.BlendMode.BLEND_ADDITIVE)
    m.set_editor_property("two_sided", True)
    tb = custom(m, tables_code(globals_), [], -1300, -200, "Tables and functions (from nooro/data)", FL1)
    pins = {"Tbl": tb,
            "LP": expr(m, unreal.MaterialExpressionLocalPosition, -1600, 0),
            "AP": expr(m, unreal.MaterialExpressionActorPositionWS, -1600, 80),
            "Cam": expr(m, unreal.MaterialExpressionCameraPositionWS, -1600, 160),
            "Time": expr(m, unreal.MaterialExpressionTime, -1600, 240),
            "S1": expr(m, unreal.MaterialExpressionTextureCoordinate, -1600, 320, coordinate_index=0),
            "S2": expr(m, unreal.MaterialExpressionTextureCoordinate, -1600, 400, coordinate_index=1)}
    one = expr(m, unreal.MaterialExpressionConstant3Vector, -1800, 480, constant=unreal.LinearColor(0, 0, 1, 0))
    fwd = expr(m, unreal.MaterialExpressionTransform, -1600, 480)
    fwd.set_editor_property("transform_source_type", unreal.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_VIEW)
    fwd.set_editor_property("transform_type", unreal.MaterialVectorCoordTransform.TRANSFORM_WORLD)
    mel.connect_material_expressions(one, "", fwd, ""); pins["Fwd"] = fwd
    for i, (pn, dv) in enumerate(params): pins[pn] = scalar(m, pn, dv, -1600, 560 + 60 * i, i)
    pins["Op"] = idea(m, ideaname, -1800, 560 + 60 * len(params))
    g = custom(m, main_code, list(pins), -900, 300, f"{name}: grains", FL3, [("Col", FL3), ("Alp", FL1), ("Crn", FL2)])
    wire(m, g, pins)
    vc = expr(m, unreal.MaterialExpressionVertexInterpolator, -500, 100); mel.connect_material_expressions(g, "Col", vc, "")
    va = expr(m, unreal.MaterialExpressionVertexInterpolator, -500, 200); mel.connect_material_expressions(g, "Alp", va, "")
    vr = expr(m, unreal.MaterialExpressionVertexInterpolator, -500, 300); mel.connect_material_expressions(g, "Crn", vr, "")
    d = custom(m, DOT, ["Col", "Alp", "Crn", "Glow"], -250, 100, "Grain light (fsChroma)")
    wire(m, d, {"Col": vc, "Alp": va, "Crn": vr, "Glow": scalar(m, "Glow", glow, -500, 400)})
    mel.connect_material_property(d, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.connect_material_property(g, "", unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    mel.recompile_material(m); eal.save_loaded_asset(m)
    return m.get_path_name()

def ideas_switches():
    """scenes_* and ghosts_* in NooroIdeas (appended, so the existing parameters keep their ids). Rerun this after
    step5a_ideas.py, which rewrites the collection from nooro-ideas.json."""
    mpc = unreal.load_asset(MPC); sc = list(mpc.get_editor_property("scalar_parameters"))
    have = {str(p.get_editor_property("parameter_name")) for p in sc}; added = []
    for i in ("scenes", "ghosts"):
        for suf in ("On", "Opacity"):
            nm = f"{i}_{suf}"
            if nm in have: continue
            p = unreal.CollectionScalarParameter(); p.set_editor_property("parameter_name", nm); p.set_editor_property("default_value", 1.0)
            sc.append(p); added.append(nm)
    if added: mpc.set_editor_property("scalar_parameters", sc); eal.save_loaded_asset(mpc)
    return added

def load_data():
    gm = json.load(open(f"{IMPORT}/ghost-motion.json")); cs = json.load(open(f"{IMPORT}/chroma-scenes.json"))
    return gm, cs

def materials():
    gm, cs = load_data()
    btab, cid, durs = body_tables(gm)
    stab, info = scene_tables(cs, cid)
    r = {"ideas_added": ideas_switches()}
    # the main functions live with the tables (global); the grain node only calls them
    r["ghost"] = grain_material("M_NooroGhost", btab + LIB + GHOST,
                                "float _t = Tbl;\nreturn NGhostMain(LP, AP, Cam, Fwd, Time, S1, S2, Kind, Seed, Phase, Scale, ClipO, DirO, Op, Col, Alp);",
                                [("Kind", 1), ("Seed", .5), ("Phase", 0), ("Scale", 1), ("ClipO", 0), ("DirO", 0)], "ghosts", .14)
    r["scene"] = grain_material("M_NooroScene", btab + stab + LIB + SCENE,
                                "float _t = Tbl;\nreturn NSceneMain(LP, AP, Cam, Fwd, Time, S1, S2, Scene, Mode, Seed, Phase, Scale, Yaw, Op, Col, Alp);",
                                [("Scene", 0), ("Mode", 1), ("Seed", .5), ("Phase", 0), ("Scale", 1.5), ("Yaw", 0)], "scenes", .18)
    r["scenes"] = info; r["clips"] = durs
    json.dump({"scenes": info, "clips": durs}, open(f"{OUT}/p3c_tables.json", "w"), indent=1)
    return r

# ---------------------------------------------------------------- placing
def set_cpd(c, values):
    cpd = unreal.CustomPrimitiveData(); cpd.set_editor_property("data", [float(v) for v in values])
    c.set_editor_property("custom_primitive_data", cpd)
    for i, v in enumerate(values): c.set_custom_primitive_data_float(i, float(v))

def place():
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    old = [a for a in eas.get_all_level_actors() if str(a.get_folder_path()).startswith(FOLDER)]
    for a in old: eas.destroy_actor(a)
    walk = json.load(open(f"{IMPORT}/nooro-dunes-4033.json"))["walk_ueXY_m"]
    _, cs = load_data()
    grains = unreal.load_asset("/Game/Nooro/Chroma/SM_ChromaGrains")
    mscene, mghost = unreal.load_asset(f"{MAT}/M_NooroScene"), unreal.load_asset(f"{MAT}/M_NooroGhost")
    rnd = random.Random(3125)
    def spawn(X, Y, label, mat, data, sub):
        b = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(X * 100, Y * 100, 0))
        c = b.static_mesh_component
        c.set_static_mesh(grains); c.set_material(0, mat)
        c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION); c.set_editor_property("cast_shadow", False)
        set_cpd(c, data); b.set_actor_label(label); b.set_folder_path(f"{FOLDER}/{sub}")
    def beside(i, lo, hi, side):
        (x0, y0), (x1, y1) = walk[i], walk[min(i + 1, len(walk) - 1)]
        dx, dy = x1 - x0, y1 - y0; l = math.hypot(dx, dy) or 1
        nx, ny = -dy / l, dx / l; d = rnd.uniform(lo, hi) * side
        return x0 + nx * d, y0 + ny * d, (x0, y0)
    sites = []
    # scenes: every library scene twice, once imagined, once remembered, every ~400 m, 22..40 m to the side
    k = 0
    for j in range(len(cs["scenes"]) * 2):
        si = j % len(cs["scenes"]); mode = 1 + (j // len(cs["scenes"]) + si) % 2
        i = 10 + 15 * j
        if i >= len(walk): break
        X, Y, (wx, wy) = beside(i, 22, 40, 1 if j % 2 == 0 else -1)
        # the scene's +z toward the walk, in the page's x, z (x = UE Y, z = -UE X)
        dpx, dpz = wy - Y, -(wx - X); yaw = math.degrees(math.atan2(dpx, dpz))
        label = f"Scene_{j:02d}_{cs['scenes'][si]['name'].replace(' ', '_')}_{'imagined' if mode == 1 else 'remembered'}"
        yaw += cs["scenes"][si].get("facing", 0)
        spawn(X, Y, label, mscene, [si, mode, rnd.random(), rnd.uniform(0, 300), 1.5, yaw], "Scenes"); sites.append(label); k += 1
    # ghosts: wanderers and crossings between the scenes, 15..45 m to the side
    nw = nx = 0
    for j, i in enumerate(range(4, len(walk), 12)):
        kind = 2 if j % 3 == 2 else 1
        X, Y, _ = beside(i, 15, 45, -1 if j % 2 == 0 else 1)
        label = f"Ghost_{'Crossing' if kind == 2 else 'Wanderer'}_{(nx if kind == 2 else nw):02d}"
        if kind == 2: nx += 1
        else: nw += 1
        spawn(X, Y, label, mghost, [kind, rnd.random(), rnd.uniform(0, 200), 1.0], "Ghosts"); sites.append(label)
    return {"removed": len(old), "scenes": k, "wanderers": nw, "crossings": nx, "sites": sites}

def main():
    if MODE == "materials": return materials()
    if MODE == "place": return place()
    raise ValueError(MODE)
run("step11_scenes", main)
