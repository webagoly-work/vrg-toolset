# P3b: chroma sand and strands, the lives of a thought (drift, ascension, fulgurite, sandfall), ported from
# nooro/index.html (vsChroma / fsChroma, strand(), stepChroma). As on the page, every grain is a point whose place is
# computed in the vertex shader from four random numbers and the event's phase: here a mesh of 14 000 tiny squares
# (the numbers in UV0/UV1, the corner in the local position) whose material moves each square to its grain and turns it
# to the camera. Events run on a cycle per site, like the storms; the three that change a real pillar (ascension,
# fulgurite, sandfall) give that pillar M_NooroPillarLife, which lowers or hides it in step with its grains.
#   py step10_chroma.py materials   M_NooroChroma (additive grains), M_NooroPillarLife (M_NooroPillar + the event's height)
#   py step10_chroma.py mesh        SM_ChromaGrains
#   py step10_chroma.py place       sites in folder Nooro/Chroma; the pillars they use get the life material
#                                   (run it again after step8_pillars.py place, which replaces the pillars)
import sys, json, array, math, random; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run

DST, MAT, FOLDER = "/Game/Nooro/Chroma", "/Game/Nooro/Materials", "Nooro/Chroma"
MPC = "/Game/Nooro/Ideas/NooroIdeas"
IMPORT = "C:/Nooro-UE/Nooro/Import"
N_GRAINS = 14000
MODE = sys.argv[1] if len(sys.argv) > 1 else "all"
mel, eal = unreal.MaterialEditingLibrary, unreal.EditorAssetLibrary
FL1, FL3 = unreal.CustomMaterialOutputType.CMOT_FLOAT1, unreal.CustomMaterialOutputType.CMOT_FLOAT3

LIB = r"""
struct Pil { float2 c; float H, sd, coh; };
struct ChLib {
  float dunes0(float2 p){ float2 q = p*.011; q += .55*float2(sin(q.y*1.3 + 1.7), sin(q.x*1.1 + .4));
    float a = 1. - abs(sin(q.x*.9 + q.y*.42)), b = 1. - abs(sin(q.x*1.7 - q.y*.95 + 2.1)), c = sin(q.x*.37 + q.y*.21 + .5);
    return 18.*pow(a, 1.6) + 7.*pow(b, 1.6) + 10.*c; }
  float2 axOff(Pil P, float y){ float t = saturate(y/P.H); float2 bd = float2(cos(P.sd*40.), sin(P.sd*40.));
    return bd*(22.*(1. - P.coh*.6)*frac(P.sd*5.3))*t*t + float2(sin(y*.05 + P.sd*9.), cos(y*.043 + P.sd*3.))*(1. - P.coh)*5.; }
  float radAt(Pil P, float y){ float t = saturate(y/P.H);
    return lerp(6., 16., P.coh)*(.75 + .5*frac(P.sd*17.3))*lerp(1., .08, pow(t, lerp(.45, 1.4, frac(P.sd*29.1)))); }
  float3 onPil(Pil P, float u, float v, float k){ float y = P.H*u; float2 o = axOff(P, y); float r = radAt(P, y)*k, a = 6.2832*v;
    return float3(P.c.x + o.x + cos(a)*r, y - 14., P.c.y + o.y + sin(a)*r); }
  float3 wob(float3 p, float t, float s){ return float3(sin(p.y*.11 + t*1.3 + s*40.), sin(p.x*.09 - t*1.1 + s*17.), cos(p.z*.1 + t*.9 + s*29.)); }
  float3 hue(float h){ return .5 + .5*cos(6.2832*(h + float3(0., .33, .67))); }
  // a strand of a procedural bundle (after the Mimics' tentacle bundles): twisting round one axis, thinning to the tip,
  // a whip travelling outward and growing as it goes
  float3 strand(float3 root, float3 tip, float s, float id, float t, float amp){
    float3 ax = tip - root; float len = length(ax); float3 dir = ax/max(len, 1e-3);
    float3 up = abs(dir.y) > .9 ? float3(1,0,0) : float3(0,1,0); float3 a = normalize(cross(dir, up)), b = cross(dir, a);
    float ang = id*6.2832 + s*(2. + 3.*id), br = min(len*.05, 4.)*(1. - s*.7), w = amp*len*.1*pow(max(s, 0.), 1.4);
    return root + ax*s + a*(cos(ang)*br + w*sin(s*7. - t*5. + id*9.)) + b*(sin(ang)*br + w*.7*cos(s*5. - t*4.3 + id*5.)); }
  float h1(uint n){ n ^= n>>16; n *= 0x7feb352du; n ^= n>>15; n *= 0x846ca68bu; n ^= n>>16; return float(n>>8) * (1./16777216.); }
  float hc(float n, float seed, float k){ uint2 q = asuint(int2(floor(float2(n*7. + k, seed*100000.)))); return h1(q.x*1597334677u ^ q.y*3812015801u); }
  // the site's cycle: the event (its page duration), 40 s in which what it left stays, 20 s in which a lost pillar
  // grows back from the sand, then a pause like the page's gap between events
  void cyc(float Time, float K, float Seed, float Phase, out float age, out float dur, out float n){
    dur = K < 1.5 ? 70. : K < 2.5 ? 60. : K < 3.5 ? 45. : 95.;
    float P = dur + 60. + (K < 1.5 ? 50. + 60.*frac(Seed*7.3) : 110. + 110.*frac(Seed*7.3));
    float T = Time + Phase; n = floor(T/P); age = T - n*P; }
  // the solid pillar's height scale (the page's chScale), then its regrowth
  float pscale(float K, float age, float dur){
    float p = age/dur, s = 1.;
    if (K > 1.5 && K < 2.5) s = 1. - smoothstep(.14, .2, p);
    else if (K > 2.5 && K < 3.5) s = age < .4 ? 1. : 0.;
    else if (K > 3.5) s = 1. - .82*smoothstep(0., 1., p);
    float e = dur + 40.;
    return lerp(s, 1., smoothstep(e, e + 20., age)); }
};
ChLib F;
"""

GRAIN = LIB + r"""
float age, dur, n; F.cyc(Time, Kind, Seed, Phase, age, dur, n);
float uK = Kind;
float uOp = uK < 1.5 ? Op1 : uK < 2.5 ? Op2 : uK < 3.5 ? Op3 : Op4;
float fade = 1. - smoothstep(dur + 34., dur + 40., age);
Crn = LP.xy; Col = 0; Alp = 0;
if (uOp < .01 || fade <= 0.) return -LP;
float uPh = age/dur, uAge = age, uT = Time;
float2 cc = float2(AP.y, -AP.x)/100.;                    // the site, in the page's x, z
float2 uWd = float2(.83, -.56);                          // the page's wind
float r1 = F.hc(n, Seed, 1.), r2 = F.hc(n, Seed, 2.), r3 = F.hc(n, Seed, 3.);
if (uK < 1.5) { float a = r1*6.283; uWd = float2(cos(a), sin(a)); cc += (float2(r2, r3) - .5)*50.; }
else if (uK < 2.5) { float a = (r1 - .5)*1.2; uWd = float2(sin(a), -cos(a)); }
float4 aS = float4(S1, S2);
float3 P = 0; float A = 0., ch = 0., glass = 0., sz = 1., br = 1.; float3 gcol = 0;
float u = aS.x, v = aS.y, st = aS.z*.08;
const float PI = 3.14159265;
float2 X = normalize(uWd), Z = float2(-X.y, X.x);
if (uK < 1.5) { /* drift: a recurring wisp settles to ripples, heaps to a ridge, stands up as a young pillar */
  float2 c = cc; float gy = F.dunes0(c); float3 c3 = float3(c.x, gy, c.y);
  float an = v*6.2832 + uAge*(.5 + .5*aS.z), rd = 8. + 12.*aS.w;
  float3 W = c3 + float3(cos(an)*rd, 10. + 12.*u + 3.*sin(uAge*.7 + v*12.), sin(an)*rd);
  float lx = (u - .5)*50., ln = floor(v*9.), lz = (ln - 4.)*3. + .7*sin(lx*.2 + ln); float2 q = c + X*lx + Z*lz;
  float3 B = float3(q.x, F.dunes0(q) + .12, q.y);
  lx = (u - .5)*54.; lz = (v - .5)*24.; q = c + X*lx + Z*lz;
  float3 C = float3(q.x, F.dunes0(q) + 9.*max(0., 1. - lx*lx/729.)*exp(-lz*lz/40.)*(.8 + .2*aS.w), q.y);
  float r = (6.5 - 4.4*u)*(.75 + .3*aS.w), a = v*6.2832; float2 lean = X*(u*u*8. + u*2.5*sin(uAge*.5 + u*2.));
  float3 D = float3(c.x + lean.x + cos(a)*r, gy - 1. + u*44., c.y + lean.y + sin(a)*r);
  float e1 = smoothstep(.12 + st, .3 + st, uPh), e2 = smoothstep(.42 + st, .55 + st, uPh), e3 = smoothstep(.64 + st, .84 + st, uPh);
  P = lerp(lerp(lerp(W, B, e1), C, e2), D, e3);
  float m = sin(PI*e1) + sin(PI*e2) + sin(PI*e3);
  P.y += 4.*(sin(PI*e1) + sin(PI*e2)) + 2.*sin(PI*e3); P += F.wob(P, uAge, aS.w)*(m*1.2 + .12);
  ch = .2 + .8*min(1., m + (1. - e1)*.7); A = smoothstep(0., .05, uPh)*(.55 + .45*e1);
} else {
  Pil Q; Q.c = cc; Q.H = Hh * (uK > 3.5 ? F.pscale(uK, age, dur) : 1.); Q.sd = Sd; Q.coh = Coh;
  if (uK < 2.5) { /* ascension: the pillar comes apart into its sand, tears free in whipping strands, rises as a calf */
    float L = smoothstep(.2, .62, uPh), lift = L*L*70.;
    float3 body = F.onPil(Q, u, v, aS.w < .7 ? 1.04 : aS.w*1.3); body.y += lift;
    float m2 = smoothstep(.5 + st, .8 + st, uPh), fly = max(0., uPh - .8);
    float3 c0 = float3(Q.c.x, -14. + Q.H*.5 + 70., Q.c.y) + float3(X.x, 0., X.y)*fly*160. + float3(0., fly*fly*260., 0.);
    float Lc = Q.H*.55, rr = Lc*.13*pow(max(sin(PI*min(u*1.05, 1.)), 0.), .8)*(1. - .55*u), a = v*6.2832;
    float3 hd = float3(X.x, 0., X.y), sd3 = float3(Z.x, 0., Z.y);
    float lx = (.5 - u)*Lc, ly = sin(a)*rr + sin(u*4. - uAge*1.6)*Lc*.04*u, lat = cos(a)*rr;
    if (u > .86) { float sp = (u - .86)/.14; lat = (v < .5 ? -1. : 1.)*Lc*.2*sp*(.4 + .6*frac(aS.w*7.)); ly *= .25; }
    float3 calf = c0 + hd*lx + sd3*lat + float3(0., ly, 0.);
    P = lerp(body, calf, m2) + F.wob(body, uAge, aS.w)*(sin(PI*m2)*3. + .15);
    ch = .25 + .75*max(sin(PI*m2), smoothstep(.1, .25, uPh)*(1. - m2)*.6);
    A = smoothstep(.02, .12, uPh)*(1. - smoothstep(1., 1.4, uPh));
    if (aS.z < .28) { /* the roots */
      float3 root = float3(Q.c.x + cos(v*6.2832)*F.radAt(Q, 0.)*1.3, 0., Q.c.y + sin(v*6.2832)*F.radAt(Q, 0.)*1.3); root.y = F.dunes0(root.xz);
      float3 att = F.onPil(Q, 0., v, .8); att.y += lift;
      float snap = smoothstep(.38, .5, uPh); root = lerp(root, att, snap);
      float3 sp = F.strand(root, att, u, frac(aS.y*5.), uAge*1.6, .6 + 2.4*snap);
      P = lerp(P, sp, smoothstep(.16, .24, uPh)*(1. - smoothstep(.52, .62, uPh)));
      ch = max(ch, smoothstep(.16, .3, uPh)*(1. - smoothstep(.5, .62, uPh)));
    }
    if (aS.z > .92) { /* the ring it leaves */
      float a2 = v*6.2832, rg = F.radAt(Q, 0.)*(1.05 + .08*sin(a2*5. + Q.sd*20.)) + (aS.w - .5)*1.2; float2 q = Q.c + float2(cos(a2), sin(a2))*rg;
      P = float3(q.x, F.dunes0(q) + .1, q.y); A = smoothstep(.3, .45, uPh); ch = .12; sz = .8;
    }
  } else if (uK < 3.5) { /* fulgurite: lightning, the old sand bursts, a tube of glass stands where it was */
    float tS = .4, tau = uAge - tS;
    if (aS.z < .22) {
      float id = floor(aS.y*5.)/5.; float3 top = F.onPil(Q, 1., 0., 0.); float3 sky = top + float3(sin(Q.sd*50.)*60., 430., cos(Q.sd*50.)*60.);
      float3 r0 = sky, t0 = top; if (id > .1) { r0 = lerp(sky, top, .25 + .5*id); t0 = r0 + float3(sin(id*40.)*70., -80. - 60.*id, cos(id*40.)*70.); }
      float grow = smoothstep(0., .32, uAge); if (u > grow) A = 0.; else A = (1. - smoothstep(.9, 1.6, uAge))*(.5 + .5*step(.35, frac(uAge*13. + id*3.)));
      P = F.strand(r0, t0, u, id, uAge*3., .3) + float3(sin(u*47. + id*13.), sin(u*31. + id*7.), cos(u*41.))*3.5;
      gcol = float3(.85, .8, 1.25)*2.2; glass = -1.; sz = 1.8;
    } else if (aS.z < .72) {
      float3 p0 = F.onPil(Q, u, v, 1.02); float2 o = F.axOff(Q, Q.H*u);
      float3 rad = normalize(float3(p0.x - Q.c.x - o.x, 0., p0.z - Q.c.y - o.y) + float3(0., .6, 0.));
      float spd = 14. + 26.*aS.w, t = max(tau, 0.); float3 vel = rad*spd;
      P = p0 + float3(vel.x, 0., vel.z)*(1. - exp(-t*.6))/.6 + float3(0., vel.y*t - 4.9*t*t, 0.);
      P.y = max(P.y, F.dunes0(P.xz) + .1);
      A = step(0., tau)*(1. - .7*smoothstep(2., 25., tau)); ch = .3 + .7*exp(-t*.35);
    } else {
      float Ht = Q.H*.55 + 10., gy = F.dunes0(Q.c); float y = u*Ht;
      float2 o = Q.c + F.axOff(Q, y)*.3 + float2(sin(u*7. + Q.sd*20.), cos(u*6. + Q.sd*13.))*2.5*u;
      float rt = (1.7 - .6*u)*(1. + .3*frac(aS.y*13.)), a = v*6.2832; float3 nn = float3(cos(a), 0., sin(a));
      P = float3(o.x, gy - 2. + y, o.y) + nn*rt;
      if (aS.w > .75) { float b = frac(aS.w*7.), u0 = .25 + .45*b; float3 bo = float3(Q.c.x, gy - 2. + u0*Ht, Q.c.y);
        float3 bd = normalize(float3(cos(b*40.), .7, sin(b*40.))); P = bo + bd*u*14. + nn*rt*.6*(1. - u); }
      float grow = saturate(tau/.6); A = u < grow ? 1. : 0.;
      float3 camG = float3(Cam.y, Cam.z, -Cam.x)/100.;
      float f = pow(1. - abs(dot(nn, normalize(camG - P))), 3.); float hot = exp(-max(tau, 0.)*.35);
      gcol = lerp(float3(.55, .75, .9)*(.25 + 1.4*f), float3(1.6, .75, .3), hot); glass = 1.; sz = .9;
    }
  } else { /* sandfall: a disproven form wears away; its sand streams downwind and settles as new ripples */
    if (aS.z < .6) {
      float tau = frac(uAge/14. + aS.x); float3 p0 = F.onPil(Q, .72 + .28*frac(aS.y*3.1), v, 1.03);
      float id = floor(aS.y*6.)/6., d = tau*(70. + 50.*aS.w);
      float2 q = p0.xz + X*d + Z*((id - .42)*6.*(1. + d*.06) + sin(d*.15 - uAge*2. + id*9.)*(1.5 + d*.08));
      P = float3(q.x, lerp(p0.y, F.dunes0(q) + .15, smoothstep(0., .75, tau)) + sin(d*.2 - uAge*3. + id*5.)*tau*2., q.y);
      A = smoothstep(0., .08, tau)*smoothstep(1., .8, tau)*(1. - smoothstep(.85, 1., uPh))*smoothstep(0., .04, uPh); ch = .35 + .65*sin(PI*tau);
    } else {
      float lx = 20. + 100.*aS.x, lz = (aS.y - .5)*30.*(.4 + lx/120.); lx = floor(lx/2.2)*2.2 + .35*sin(lz*.4);
      float2 q = Q.c + X*(lx + F.radAt(Q, 0.)) + Z*lz;
      P = float3(q.x, F.dunes0(q) + .1 + 1.6*uPh*exp(-lz*lz/(64. + lx*lx*.02)), q.y);
      A = step(aS.w, uPh*1.1)*.8; ch = .15; sz = .8;
    }
  }
}
float3 camG = float3(Cam.y, Cam.z, -Cam.x)/100.;          // UE cm -> page metres
float3 fw = normalize(float3(Fwd.y, Fwd.z, -Fwd.x));
float3 p = P - camG; float vD = length(p); float wz = dot(p, fw);
if (wz < .5 || A*uOp < .003) return -LP;
float foc = ResolvedView.ViewToClip[1][1] * ResolvedView.ViewSizeAndInvSize.y * .5;   // focal length in pixels
float px = clamp(sz*.55*foc/wz, 1.2, 7.);                 // the page's point size, in pixels
float dm = px*wz/foc;                                     // ... as metres at the grain
float tw = .6 + .4*sin(uT*7. + aS.w*90.);
float3 col = lerp(float3(.82, .86, .95), F.hue(frac(aS.w*.7 + dot(normalize(p), float3(.3, .5, .2))*.8 + uT*.06 + uPh*.5))*1.25, ch);
if (glass != 0.) col = gcol;
Col = col*tw*br; Alp = A*uOp*smoothstep(1400., 700., vD)*fade;
float3 PU = float3(-P.z, P.x, P.y)*100.;
float3 dir = normalize(PU - Cam); float3 ux = normalize(cross(dir, float3(0,0,1))); float3 vy = cross(ux, dir);
return PU + (LP.x*ux + LP.y*vy)*(dm*50.) - (AP + LP);
"""
DOT = r"""
float r = length(Crn)*.5;
return Col * smoothstep(.5, .08, r) * Alp * .7 * Glow;
"""
PILLAR_LIFE = LIB + r"""
float age, dur, n; F.cyc(Time, Kind, Seed, Phase, age, dur, n);
float op = Kind < 2.5 ? Op2 : Kind < 3.5 ? Op3 : Op4;
if (Kind < 1.5 || op < .01) return 0;
float s = F.pscale(Kind, age, dur);
return float3(0, 0, LP.z*(s - 1.));                       // lowered toward its foot, 14 m under the sand
"""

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

def mpc(mat, name, x, y):
    return expr(mat, unreal.MaterialExpressionCollectionParameter, x, y, collection=unreal.load_asset(MPC), parameter_name=name)

def idea(mat, i, x, y):     # an idea's strength: On x Opacity, as the page's iv()
    m = expr(mat, unreal.MaterialExpressionMultiply, x + 200, y)
    mel.connect_material_expressions(mpc(mat, f"{i}_On", x, y), "", m, "A")
    mel.connect_material_expressions(mpc(mat, f"{i}_Opacity", x, y + 50), "", m, "B")
    return m

def wire(mat, node, srcs):
    for pin, src in srcs.items():
        if isinstance(src, tuple): mel.connect_material_expressions(src[0], src[1], node, pin)
        else: mel.connect_material_expressions(src, "", node, pin)

def new_material(name):
    full = f"{MAT}/{name}"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    return unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, MAT, unreal.Material, unreal.MaterialFactoryNew())

def site_params(m, x, y):
    return {"Kind": scalar(m, "Kind", 1, x, y, 0), "Seed": scalar(m, "Seed", .5, x, y + 60, 1), "Phase": scalar(m, "Phase", 0, x, y + 120, 2)}

def materials():
    r = {}
    m = new_material("M_NooroChroma")
    m.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("blend_mode", unreal.BlendMode.BLEND_ADDITIVE)
    m.set_editor_property("two_sided", True)
    lp = expr(m, unreal.MaterialExpressionLocalPosition, -1600, 0)
    ap = expr(m, unreal.MaterialExpressionActorPositionWS, -1600, 80)
    cam = expr(m, unreal.MaterialExpressionCameraPositionWS, -1600, 160)
    tm = expr(m, unreal.MaterialExpressionTime, -1600, 240)
    s1 = expr(m, unreal.MaterialExpressionTextureCoordinate, -1600, 320, coordinate_index=0)
    s2 = expr(m, unreal.MaterialExpressionTextureCoordinate, -1600, 400, coordinate_index=1)
    one = expr(m, unreal.MaterialExpressionConstant3Vector, -1800, 480, constant=unreal.LinearColor(0, 0, 1, 0))
    fwd = expr(m, unreal.MaterialExpressionTransform, -1600, 480)
    fwd.set_editor_property("transform_source_type", unreal.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_VIEW)
    fwd.set_editor_property("transform_type", unreal.MaterialVectorCoordTransform.TRANSFORM_WORLD)
    mel.connect_material_expressions(one, "", fwd, "")
    sp = site_params(m, -1600, 560)
    pins = {"LP": lp, "AP": ap, "Cam": cam, "Fwd": fwd, "Time": tm, "S1": s1, "S2": s2, **sp,
            "Sd": scalar(m, "Sd", .5, -1600, 760, 3), "Coh": scalar(m, "Coh", .5, -1600, 820, 4), "Hh": scalar(m, "H", 80, -1600, 880, 5),
            "Op1": idea(m, "drift", -1800, 960), "Op2": idea(m, "asc", -1800, 1060), "Op3": idea(m, "fulg", -1800, 1160), "Op4": idea(m, "sfall", -1800, 1260)}
    g = custom(m, GRAIN, list(pins), -900, 300, "Grain (vsChroma)", FL3, [("Col", FL3), ("Alp", FL1), ("Crn", unreal.CustomMaterialOutputType.CMOT_FLOAT2)])
    wire(m, g, pins)
    vc = expr(m, unreal.MaterialExpressionVertexInterpolator, -500, 100); mel.connect_material_expressions(g, "Col", vc, "")
    va = expr(m, unreal.MaterialExpressionVertexInterpolator, -500, 200); mel.connect_material_expressions(g, "Alp", va, "")
    vr = expr(m, unreal.MaterialExpressionVertexInterpolator, -500, 300); mel.connect_material_expressions(g, "Crn", vr, "")
    d = custom(m, DOT, ["Col", "Alp", "Crn", "Glow"], -250, 100, "Grain light (fsChroma)")
    wire(m, d, {"Col": vc, "Alp": va, "Crn": vr, "Glow": scalar(m, "Glow", 1.5, -500, 400)})
    mel.connect_material_property(d, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.connect_material_property(g, "", unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    mel.recompile_material(m); eal.save_loaded_asset(m); r["chroma"] = m.get_path_name()

    # the pillar's own material plus the event's height: a copy of M_NooroPillar (step8) with a World Position Offset
    full = f"{MAT}/M_NooroPillarLife"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    m = eal.duplicate_asset(f"{MAT}/M_NooroPillar", full)
    lp = expr(m, unreal.MaterialExpressionLocalPosition, -1600, 1000)
    tm = expr(m, unreal.MaterialExpressionTime, -1600, 1080)
    sp = site_params(m, -1600, 1160)
    pins = {"LP": lp, "Time": tm, **sp, "Op2": idea(m, "asc", -1800, 1400), "Op3": idea(m, "fulg", -1800, 1500), "Op4": idea(m, "sfall", -1800, 1600)}
    w = custom(m, PILLAR_LIFE, list(pins), -900, 1100, "Life of the pillar (height)")
    wire(m, w, pins)
    mel.connect_material_property(w, "", unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    mel.recompile_material(m); eal.save_loaded_asset(m); r["pillar_life"] = m.get_path_name()
    return r

def mesh():
    rnd = random.Random(9)
    V, V2, IV = unreal.Vector, unreal.Vector2D, unreal.IntVector
    vs, uv0, uv1, ts = [], [], [], []
    for i in range(N_GRAINS):
        a = [rnd.random() for _ in range(4)]          # the page's aS
        b = len(vs)
        for cx, cy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vs.append(V(cx, cy, 0)); uv0.append(V2(a[0], a[1])); uv1.append(V2(a[2], a[3]))
        ts += [IV(b, b + 1, b + 2), IV(b, b + 2, b + 3)]
    buf = unreal.GeometryScriptSimpleMeshBuffers()
    buf.vertices = vs; buf.uv0 = uv0; buf.uv1 = uv1; buf.normals = [V(0, 0, 1)] * len(vs); buf.triangles = ts
    dm = unreal.DynamicMesh()
    unreal.GeometryScript_MeshEdits.append_buffers_to_mesh(dm, buf, 0)
    full = f"{DST}/SM_ChromaGrains"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    o = unreal.GeometryScriptCreateNewStaticMeshAssetOptions()
    o.set_editor_property("enable_recompute_normals", False); o.set_editor_property("enable_recompute_tangents", False)
    o.set_editor_property("enable_nanite", False); o.set_editor_property("enable_collision", False)
    o.set_editor_property("use_original_vertex_order", True)
    sm, outcome = unreal.GeometryScript_NewAssetUtils.create_new_static_mesh_asset_from_mesh(dm, full, o)
    if sm is None: raise RuntimeError(f"SM_ChromaGrains: {outcome}")
    sm.set_material(0, unreal.load_asset(f"{MAT}/M_NooroChroma"))
    full_uv = "no"
    try:   # the grains' numbers want full-precision UVs (half floats would band them into layers)
        sub = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
        bs = sub.get_lod_build_settings(sm, 0); bs.set_editor_property("use_full_precision_u_vs", True)
        bs.set_editor_property("distance_field_resolution_scale", 0.0)   # the grains move: no distance field
        bs.set_editor_property("max_lumen_mesh_cards", 0)
        sub.set_lod_build_settings(sm, 0, bs); full_uv = "yes"
    except Exception as ex:
        full_uv = f"no: {ex}"
    # the grains go far from the actor (lightning 430 m up, sand streaming 170 m downwind): widen the bounds
    sm.set_editor_property("positive_bounds_extension", unreal.Vector(60000, 60000, 90000))
    sm.set_editor_property("negative_bounds_extension", unreal.Vector(60000, 60000, 3000))
    eal.save_loaded_asset(sm)
    return {"grains": N_GRAINS, **info(), "full_precision_uvs": full_uv}

def info():
    sm = unreal.load_asset(f"{DST}/SM_ChromaGrains"); sub = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    bs = sub.get_lod_build_settings(sm, 0)
    return {"uv_channels": sub.get_num_uv_channels(sm, 0), "verts": sub.get_number_verts(sm, 0),
            "full_precision_uvs": bs.get_editor_property("use_full_precision_u_vs")}

def set_cpd(c, values):
    """Custom primitive data that is saved with the level: set_custom_primitive_data_float alone only changes the
    component's runtime copy (drawn in the editor, but lost on save and in PIE)."""
    cpd = unreal.CustomPrimitiveData(); cpd.set_editor_property("data", [float(v) for v in values])
    c.set_editor_property("custom_primitive_data", cpd)
    for i, v in enumerate(values): c.set_custom_primitive_data_float(i, float(v))

def place():
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    acts = eas.get_all_level_actors()
    old = [a for a in acts if str(a.get_folder_path()).startswith(FOLDER)]
    for a in old: eas.destroy_actor(a)
    man = json.load(open(f"{IMPORT}/pillars/pillars.json"))
    meta = json.load(open(f"{IMPORT}/nooro-dunes-4033.json")); walk = meta["walk_ueXY_m"]
    pil = {str(a.get_actor_label()): a for a in acts if str(a.get_folder_path()).startswith("Nooro/AccessPoints/Pillars")}
    life = unreal.load_asset(f"{MAT}/M_NooroPillarLife"); plain = unreal.load_asset(f"{MAT}/M_NooroPillar")
    for a in pil.values():     # back to the plain material first (a previous run may have chosen other pillars)
        a.static_mesh_component.set_material(0, plain); set_cpd(a.static_mesh_component, [])
    def walk_at(X, Y):         # (index along the walk, distance from it)
        return min(((i, math.hypot(X - wx, Y - wy)) for i, (wx, wy) in enumerate(walk)), key=lambda t: t[1])
    rnd = random.Random(1550)
    grains = unreal.load_asset(f"{DST}/SM_ChromaGrains")
    def site(kind, X, Y, Z, label, data):
        b = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(X, Y, Z))
        c = b.static_mesh_component
        c.set_static_mesh(grains); c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION); c.set_editor_property("cast_shadow", False)
        set_cpd(c, data)
        b.set_actor_label(label); b.set_folder_path(f"{FOLDER}"); return b
    # the pillar events: like the page's findPillar, forms 70..460 m from the walk, spread along it
    cands = []
    for p in man["pillars"]:
        X, Y, Z = p["location_cm"]; i, d = walk_at(X / 100, Y / 100)
        if 70 <= d <= 460: cands.append((i, p))
    cands.sort(key=lambda t: t[0])
    rules = {2: lambda p: p["coh"] > .6, 3: lambda p: True, 4: lambda p: p["coh"] < .62}
    names = {2: "Ascension", 3: "Fulgurite", 4: "Sandfall"}
    used, count, last_i = set(), {2: 0, 3: 0, 4: 0}, -99
    order = [2, 3, 4]; k = 0
    for i, p in cands:
        if i - last_i < 8: continue                  # one event site every 200 m of the walk at most
        for j in range(3):
            kind = order[(k + j) % 3]
            if count[kind] < 4 and rules[kind](p) and p["name"] not in used: break
        else: continue
        k += 1; last_i = i; used.add(p["name"]); count[kind] += 1
        seed, phase = rnd.random(), rnd.uniform(0, 200)
        X, Y, Z = p["location_cm"]
        site(kind, X, Y, Z, f"{names[kind]}_{p['name'][6:]}", [kind, seed, phase, p["seed"], p["coh"], p["height_m"]])
        a = pil.get(p["name"].replace("SM_", ""))
        if a:
            c = a.static_mesh_component; c.set_material(0, life)
            set_cpd(c, [kind, seed, phase])
    # drift: near the walk, 30..55 m to the side, every ~500 m
    nd = 0
    for i in range(6, len(walk), 20):
        X, Y = walk[i]; Y += (1 if nd % 2 == 0 else -1) * rnd.uniform(30, 55)
        site(1, X * 100, Y * 100, 0, f"Drift_{nd:02d}", [1, rnd.random(), rnd.uniform(0, 200), 0, 0, 0]); nd += 1
    return {"removed": len(old), "drift": nd, **{names[k]: count[k] for k in count}, "pillars_with_life": len(used)}

def main():
    if MODE == "materials": return materials()
    if MODE == "mesh": return mesh()
    if MODE == "place": return place()
    if MODE == "info": return info()
    raise ValueError(MODE)
run("step10_chroma", main)
