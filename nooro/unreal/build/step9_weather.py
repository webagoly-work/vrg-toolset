# P3: fleeting wisps, mind-weather storms and gravity knots, ported from nooro/index.html (wisp(), storms(), the
# knot lens at the top of main()). The page draws these as fields, not particles, so here they are small meshes whose
# materials run the page's formulas: no Niagara, nothing ticking, everything driven by time and a seed.
#   py step9_weather.py materials   M_NooroWisp, M_NooroStorm, M_NooroKnot
#   py step9_weather.py meshes      SM_Wisp (a box ribbon), SM_StormVolume (open cylinder seen from inside), SM_KnotQuad
#   py step9_weather.py place       folder Nooro/Weather: one wisp actor with ~2600 instances, storms and knots along the walk
# Wisp seeds come from Import/pillar-layout.json (the page's GLSL run on a GPU; see make-pillars.js / pillar-layout.html).
import sys, json, array, math, random; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run

DST, MAT, FOLDER = "/Game/Nooro/Weather", "/Game/Nooro/Materials", "Nooro/Weather"
MPC = "/Game/Nooro/Ideas/NooroIdeas"
IMPORT = "C:/Nooro-UE/Nooro/Import"
MODE = sys.argv[1] if len(sys.argv) > 1 else "all"
mel, eal = unreal.MaterialEditingLibrary, unreal.EditorAssetLibrary

LIB = r"""
struct P3Lib {
  float h1(uint n){ n ^= n>>16; n *= 0x7feb352du; n ^= n>>15; n *= 0x846ca68bu; n ^= n>>16; return float(n>>8) * (1./16777216.); }
  float h2(float2 p){ uint2 q = asuint(int2(floor(p))); return h1(q.x*1597334677u ^ q.y*3812015801u); }
  float h3(float3 p){ uint3 q = asuint(int3(floor(p))); return h1(q.x*1597334677u ^ q.y*3812015801u ^ q.z*2654435761u); }
  float n2(float2 x){ float2 i = floor(x), f = frac(x); f = f*f*(3.-2.*f);
    return lerp(lerp(h2(i), h2(i+float2(1,0)), f.x), lerp(h2(i+float2(0,1)), h2(i+float2(1,1)), f.x), f.y); }
  float n3(float3 x){ float3 i = floor(x), f = frac(x); f = f*f*(3.-2.*f);
    return lerp(lerp(lerp(h3(i), h3(i+float3(1,0,0)), f.x), lerp(h3(i+float3(0,1,0)), h3(i+float3(1,1,0)), f.x), f.y),
                lerp(lerp(h3(i+float3(0,0,1)), h3(i+float3(1,0,1)), f.x), lerp(h3(i+float3(0,1,1)), h3(i+float3(1,1,1)), f.x), f.y), f.z); }
  // the k-th random number of cycle n of the thing with this seed
  float hc(float n, float seed, float k){ return h2(float2(n * 7. + k, floor(seed * 100000.))); }
  float3 rotAx(float3 v, float3 a, float g){ float c = cos(g), s = sin(g); return v*c + cross(a, v)*s + a*dot(a, v)*(1.-c); }
  // a knot's state: the page spawns one every 16..30 s ahead of you, 22..44 m up, and it unravels over 9 s
  void knot(float Time, float Seed, float Phase, float3 OP, out float3 C, out float R, out float ph, out float s){
    float P = 16. + 14. * frac(Seed * 7.13);
    float T = Time + Phase; float n = floor(T / P); float age = T - n * P;
    C = OP + float3((hc(n, Seed, 1.) - .5) * 60., (hc(n, Seed, 2.) - .5) * 90., 22. + 22. * hc(n, Seed, 3.)) * 100.;
    R = 10. + 6. * hc(n, Seed, 4.);
    ph = saturate((age - .8) / (9. - .8));
    s = age < 9. ? min(1., age / .8) * pow(1. - ph, 1.4) : 0.;
  }
};
P3Lib F;
"""

# ---------------------------------------------------------------- wisps
WISP_WPO = LIB + r"""
float s = S;
float3 Ctr = WP - LP;                                    // the instance's foot (instances are not rotated or scaled)
float life = .5 + .5*sin(Time*(.12 + .25*frac(s*9.1)) + s*60.);
float sc = smoothstep(.3, .85, life) * WOn * WOp;
if (frac(s*23.7) < .25) {                                // antimemetic: fades when looked at straight
  float3 dc = normalize(Ctr - Cam);
  sc *= lerp(1., smoothstep(.992, .95, dot(dc, normalize(Fwd))), AOn * AOp);
}
if (sc < .03) return -LP;                                // gone: collapse to the foot
float H = (5. + 18.*frac(s*5.9)) * sc;
float t = saturate(LP.z / 2500.);
float y = t * H;
float2 ax = float2(cos(s*50.), sin(s*50.)) * H * .55 * t * t;
float a = y*.3*(frac(s*4.) - .5) + s*9.;
float2 dm = float2(2.4, .5) * (1. - t*.75) * sc * (.6 + .9*frac(s*2.3));
float2 xz = float2(LP.x/100. * dm.x, LP.y/100. * dm.y);
float c = cos(a), sn = sin(a);
float2 q = ax + float2(c*xz.x - sn*xz.y, sn*xz.x + c*xz.y);
float wob = .45 * sin(q.x*1.3 + Time*.8) * sin(y*1.1 - Time*.5) * .5;   // the page's surface wobble, as a sway
return float3(-q.y + wob, q.x, y) * 100. - LP;          // page (x, y, z) -> UE (-z, x, y)
"""
WISP_EMIT = r"""
float k = frac(S*13.1);
float3 hue = k < .25 ? float3(.9,.45,.55) : k < .5 ? float3(.95,.78,.45) : k < .75 ? float3(.4,.85,.8) : float3(.62,.5,1.);
float fl = .55 + .45*sin(Time*3.1 + S*80.)*sin(Time*1.7 + S*30.);
return (hue*(.18 + .4*fl) + float3(.05,.05,.07)) * Glow;
"""

# ---------------------------------------------------------------- storms
STORM = LIB + r"""
// one storm site: every 54 s a new storm (type, place, drift, size from the cycle's hashes) lives 32..46 s
float P = 54.;
float T = Time + Phase; float n = floor(T / P); float age = T - n * P;
float life = 32. + 14.*F.hc(n, Seed, 1.);
float ty = floor(F.hc(n, Seed, 2.) * 3.);                    // 0 fear, 1 passion, 2 dream
float ang = F.hc(n, Seed, 3.) * 6.2832, sp = 3. + 4.*F.hc(n, Seed, 4.);
float r = 26. + 18.*F.hc(n, Seed, 5.);
float Hh = ty > 1.5 ? 80. + 60.*F.hc(n, Seed, 6.) : 120. + 100.*F.hc(n, Seed, 6.);
float sdd = F.hc(n, Seed, 9.) * 10.;
float I = age < life ? min(1., age/5.) * saturate((life - age)/7.) : 0.;
if (I < .01) return float4(0,0,0,0);
{ // the volume is drawn two-sided: keep only the face where the view ray leaves it, so the march runs once a pixel
  float3 rv = normalize(WP - Cam); float3 nv = WP.z > OP.z + 31900. ? float3(0,0,1) : float3(normalize((WP - OP).xy), 0);
  if (dot(rv, nv) < 0.) return float4(0,0,0,0); }
float3 c = OP/100. + float3((F.hc(n, Seed, 7.) - .5)*240. + cos(ang)*sp*age, (F.hc(n, Seed, 8.) - .5)*240. + sin(ang)*sp*age, -4.);
float3 ro = Cam/100.; float3 v = WP - Cam; float3 rd = normalize(v);
float tMax = SD * length(v) / max(PD, 1.) / 100.;          // to whatever the scene has in front
float R = r * 1.25;
float2 oc = ro.xy - c.xy; float a = dot(rd.xy, rd.xy) + 1e-6; float b = dot(oc, rd.xy); float cc = dot(oc, oc) - R*R;
float disc = b*b - a*cc;
if (disc < 0.) return float4(0,0,0,0);
disc = sqrt(disc);
float t0 = max((-b - disc)/a, 0.), t1 = min((-b + disc)/a, tMax);
if (t1 <= t0) return float4(0,0,0,0);
float dt = (t1 - t0) / 22.;
float3 em = ty < .5 ? float3(.55,.05,.18) : (ty < 1.5 ? float3(1.2,.42,.1) : float3(.45,.8,1.05));
float flash = ty < .5 ? step(.93, F.h2(float2(floor(Time*9.), sdd*1000.))) : 0.;
float jit = F.h2(SV + frac(Time)*61.);
float3 acc = 0; float Tr = 1.;
for (int i = 0; i < 22; i++) {
  float t = t0 + dt*(float(i) + jit);
  float3 lp = ro + rd*t - c;
  float y = lp.z; if (y < -3. || y > Hh) continue;
  float rr = length(lp.xy), an = atan2(lp.y, lp.x);
  float yn = saturate(y / Hh);
  float fr = ty > 1.5 ? r*(.55 + .35*sin(y*.04 + Time*.4 + sdd)) : r*(.18 + .82*pow(yn, .8));
  float spin = (ty < 1.5 ? 1.4 : .5) * Time * (14. / (rr + 10.));
  float an2 = an + spin + y*.025;
  float3 np = float3(cos(an2)*rr, y*.55 - Time*(ty > 1.5 ? 1. : 4.), sin(an2)*rr) * .05 + sdd*7.;
  float nz = F.n3(np)*.62 + F.n3(np*2.4)*.38;
  float den = max(nz - .42, 0.) * smoothstep(fr, fr*.25, rr) * smoothstep(Hh, Hh*.6, y) * smoothstep(-3., 8., y) * I;
  if (den <= 0.) continue;
  float3 e = em;
  if (ty > .5 && ty < 1.5) e *= 1. + 2.5*exp(-rr*.08);
  if (ty > 1.5) e += float3(1,1,1) * smoothstep(.975, 1., F.h3(floor(lp*.32 + float3(0, 0, Time*.6)))) * 1.6;
  e += flash * float3(.9,.6,1.2) * 3.;
  float dd = den * dt * .09 * Dens;
  acc += Tr * e * dd * 2.2;
  Tr *= exp(-dd * (ty < .5 ? 4.8 : 1.8));
}
return float4(acc * Glow, 1. - Tr);
"""

# ---------------------------------------------------------------- knots
KNOT_WPO = LIB + r"""
float3 C; float R, ph, s; F.knot(Time, Seed, Phase, OP, C, R, ph, s);
if (s < .005) return -LP;
float3 ax = normalize(C - Cam); float3 u = normalize(cross(ax, float3(0,0,1))); float3 v = cross(u, ax);
float3 target = C + (LP.x/100. * u + LP.y/100. * v) * R * 300.;   // a camera-facing square, 3 R each way
return target - (OP + LP);
"""
KNOT = LIB + r"""
// returns rgb = the rings' light, a unused; Lens gets the bend of the view behind, as a world-space vector
float3 C; float R, ph, s; F.knot(Time, Seed, Phase, OP, C, R, ph, s);
if (s < .005) { Lens = 0; return 0; }
float3 ro = Cam/100., Cm = C/100.; float3 rd = normalize(WP - Cam);
float3 oc = Cm - ro; float tc = dot(oc, rd);
float3 b = oc - rd*tc; float bl = length(b);
float3 ax = normalize(oc); float q = bl / R;
float3 u = normalize(cross(ax, float3(0,0,1))); float3 v = cross(u, ax);
float an = atan2(dot(b, v), dot(b, u));
float amp = .22*(1. + ph*2.2);
float r1 = R*(.6 + amp*sin(3.*an + Time*1.5)), r2 = R*(.6 + amp*sin(3.*an + Time*1.5 + 3.1416));
float wd = R*.022*(1. + ph*3.);
float g = exp(-abs(bl - r1)/wd) + exp(-abs(bl - r2)/wd);
float brk = smoothstep(ph - .15, ph + .15, F.n2(float2(an*4., ph*3. + frac(Seed*3.)*9.)));
float3 kg = float3(.82,.88,1.)*g*s*brk*1.3 + float3(.55,.68,1.)*exp(-q*1.6)*s*.22;
float3 rd2 = normalize(rd + (b/max(bl, 1e-3))*s*.35*q*exp(-q*q));
rd2 = F.rotAx(rd2, ax, s*2.2*exp(-q*q*.7)*(1. + ph*2.));
Lens = (rd2 - rd) * LensScale;
return kg * Glow;
"""

def custom(mat, code, inputs, x, y, desc, out=unreal.CustomMaterialOutputType.CMOT_FLOAT3, extra=()):
    e = mel.create_material_expression(mat, unreal.MaterialExpressionCustom, x, y)
    e.set_editor_property("code", code); e.set_editor_property("description", desc); e.set_editor_property("output_type", out)
    ins = []
    for n in inputs:
        ci = unreal.CustomInput(); ci.set_editor_property("input_name", n); ins.append(ci)
    e.set_editor_property("inputs", ins)
    if extra:
        outs = []
        for n, t in extra:
            co = unreal.CustomOutput(); co.set_editor_property("output_name", n); co.set_editor_property("output_type", t); outs.append(co)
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

def new_material(name):
    full = f"{MAT}/{name}"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    return unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, MAT, unreal.Material, unreal.MaterialFactoryNew())

def wire(mat, node, srcs):
    for pin, src in srcs.items():
        if isinstance(src, tuple): mel.connect_material_expressions(src[0], src[1], node, pin)
        else: mel.connect_material_expressions(src, "", node, pin)

def mpc(mat, name, x, y):
    return expr(mat, unreal.MaterialExpressionCollectionParameter, x, y, collection=unreal.load_asset(MPC), parameter_name=name)

def common(m):
    return (expr(m, unreal.MaterialExpressionWorldPosition, -1400, 0), expr(m, unreal.MaterialExpressionLocalPosition, -1400, 100),
            expr(m, unreal.MaterialExpressionCameraPositionWS, -1400, 200), expr(m, unreal.MaterialExpressionTime, -1400, 300),
            # the actor's pivot: Object Position is the centre of the bounds (150 m up for the storm volume)
            expr(m, unreal.MaterialExpressionActorPositionWS, -1400, 400))

def materials():
    r = {}
    FL1 = unreal.CustomMaterialOutputType.CMOT_FLOAT1
    # wisps: unlit, shaped in the vertex shader from the instance's seed
    m = new_material("M_NooroWisp")
    m.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("two_sided", True)
    m.set_editor_property("used_with_instanced_static_meshes", True)
    wp, lp, cam, tm, op = common(m)
    sd = expr(m, unreal.MaterialExpressionPerInstanceCustomData, -1400, 500, data_index=0)
    one = expr(m, unreal.MaterialExpressionConstant3Vector, -1600, 600, constant=unreal.LinearColor(1, 0, 0, 0))
    fwd = expr(m, unreal.MaterialExpressionTransform, -1400, 600)
    fwd.set_editor_property("transform_source_type", unreal.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_VIEW)
    fwd.set_editor_property("transform_type", unreal.MaterialVectorCoordTransform.TRANSFORM_WORLD)
    one.set_editor_property("constant", unreal.LinearColor(0, 0, 1, 0))      # view space z = forward
    mel.connect_material_expressions(one, "", fwd, "")
    w = custom(m, WISP_WPO, ["WP", "LP", "S", "Time", "Cam", "Fwd", "WOn", "WOp", "AOn", "AOp"], -800, 300, "Wisp shape")
    wire(m, w, {"WP": wp, "LP": lp, "S": sd, "Time": tm, "Cam": cam, "Fwd": fwd, "WOn": mpc(m, "wisps_On", -1400, 700),
                "WOp": mpc(m, "wisps_Opacity", -1400, 800), "AOn": mpc(m, "anti_On", -1400, 900), "AOp": mpc(m, "anti_Opacity", -1400, 1000)})
    e = custom(m, WISP_EMIT, ["S", "Time", "Glow"], -800, 0, "Wisp light"); wire(m, e, {"S": sd, "Time": tm, "Glow": scalar(m, "Glow", 0.7, -1400, -150)})
    mel.connect_material_property(e, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.connect_material_property(w, "", unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    mel.recompile_material(m); eal.save_loaded_asset(m); r["wisp"] = m.get_path_name()

    # storms: a translucent volume marched through the page's noise; premultiplied (colour * T + glow)
    m = new_material("M_NooroStorm")
    m.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("blend_mode", unreal.BlendMode.BLEND_ALPHA_COMPOSITE)
    m.set_editor_property("disable_depth_test", True)
    m.set_editor_property("two_sided", True)
    wp, lp, cam, tm, op = common(m)
    sd = expr(m, unreal.MaterialExpressionSceneDepth, -1400, 500)
    pd = expr(m, unreal.MaterialExpressionPixelDepth, -1400, 600)
    sv = custom(m, "return Parameters.SvPosition.xy;", [], -1400, 700, "Pixel", unreal.CustomMaterialOutputType.CMOT_FLOAT2)
    st = custom(m, STORM, ["WP", "Cam", "OP", "SD", "PD", "SV", "Time", "Seed", "Phase", "Glow", "Dens"], -800, 200, "Storm", unreal.CustomMaterialOutputType.CMOT_FLOAT4)
    wire(m, st, {"WP": wp, "Cam": cam, "OP": op, "SD": sd, "PD": pd, "SV": sv, "Time": tm,
                 "Seed": scalar(m, "Seed", .5, -1400, 800, 0), "Phase": scalar(m, "Phase", 0, -1400, 900, 1),
                 "Glow": scalar(m, "Glow", 1.0, -1400, 1000), "Dens": scalar(m, "Density", 1.0, -1400, 1100)})
    rgb = expr(m, unreal.MaterialExpressionComponentMask, -400, 100, r=True, g=True, b=True, a=False)
    al = expr(m, unreal.MaterialExpressionComponentMask, -400, 300, r=False, g=False, b=False, a=True)
    mel.connect_material_expressions(st, "", rgb, ""); mel.connect_material_expressions(st, "", al, "")
    mel.connect_material_property(rgb, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.connect_material_property(al, "", unreal.MaterialProperty.MP_OPACITY)
    mel.recompile_material(m); eal.save_loaded_asset(m); r["storm"] = m.get_path_name()

    # knots: rings of light on a camera-facing square, and the view behind it bent and swirled
    m = new_material("M_NooroKnot")
    m.set_editor_property("shading_model", unreal.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("blend_mode", unreal.BlendMode.BLEND_ALPHA_COMPOSITE)
    m.set_editor_property("two_sided", True)
    wp, lp, cam, tm, op = common(m)
    seed, phase = scalar(m, "Seed", .5, -1400, 500, 0), scalar(m, "Phase", 0, -1400, 600, 1)
    w = custom(m, KNOT_WPO, ["LP", "OP", "Cam", "Time", "Seed", "Phase"], -800, 400, "Knot square")
    wire(m, w, {"LP": lp, "OP": op, "Cam": cam, "Time": tm, "Seed": seed, "Phase": phase})
    k = custom(m, KNOT, ["WP", "OP", "Cam", "Time", "Seed", "Phase", "Glow", "LensScale"], -800, 0, "Knot",
               extra=[("Lens", unreal.CustomMaterialOutputType.CMOT_FLOAT3)])
    wire(m, k, {"WP": wp, "OP": op, "Cam": cam, "Time": tm, "Seed": seed, "Phase": phase,
                "Glow": scalar(m, "Glow", 2.0, -1400, 700), "LensScale": scalar(m, "LensScale", 1.0, -1400, 800)})
    zero = expr(m, unreal.MaterialExpressionConstant, -400, 200, r=0.0)
    mel.connect_material_property(k, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.connect_material_property(zero, "", unreal.MaterialProperty.MP_OPACITY)
    mel.connect_material_property(w, "", unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    lens = "none"
    try:   # the bend: 2D-offset refraction from the world-space vector, turned into view space
        m.set_editor_property("refraction_method", unreal.RefractionMode.RM_2D_OFFSET)
        tv = expr(m, unreal.MaterialExpressionTransform, -400, 400)
        tv.set_editor_property("transform_source_type", unreal.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_WORLD)
        tv.set_editor_property("transform_type", unreal.MaterialVectorCoordTransform.TRANSFORM_VIEW)
        mel.connect_material_expressions(k, "Lens", tv, "")
        xy = expr(m, unreal.MaterialExpressionComponentMask, -200, 400, r=True, g=True, b=False, a=False)
        mel.connect_material_expressions(tv, "", xy, "")
        mel.connect_material_property(xy, "", unreal.MaterialProperty.MP_REFRACTION)
        lens = "2D offset"
    except Exception as ex:
        lens = f"skipped: {ex}"
    mel.recompile_material(m); eal.save_loaded_asset(m); r["knot"] = m.get_path_name(); r["knot_lens"] = lens
    return r

# ---------------------------------------------------------------- meshes
def make_mesh(name, verts, tris, material, ext=None):
    V, IV = unreal.Vector, unreal.IntVector
    buf = unreal.GeometryScriptSimpleMeshBuffers()
    buf.vertices = [V(*p) for p in verts]
    # a UV channel is required: without one the static mesh build asserts (NumUVs > 0) and takes the editor down
    buf.uv0 = [unreal.Vector2D(p[0] / 200. + .5, p[2] / 2500.) for p in verts]
    buf.normals = [V(0, 0, 1) for p in verts]
    buf.triangles = [IV(*t) for t in tris]
    dm = unreal.DynamicMesh()
    unreal.GeometryScript_MeshEdits.append_buffers_to_mesh(dm, buf, 0)
    full = f"{DST}/{name}"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    o = unreal.GeometryScriptCreateNewStaticMeshAssetOptions()
    o.set_editor_property("enable_recompute_normals", True); o.set_editor_property("enable_recompute_tangents", True)
    o.set_editor_property("enable_nanite", False); o.set_editor_property("enable_collision", False)
    sm, outcome = unreal.GeometryScript_NewAssetUtils.create_new_static_mesh_asset_from_mesh(dm, full, o)
    if sm is None: raise RuntimeError(f"{name}: {outcome}")
    sm.set_material(0, unreal.load_asset(f"{MAT}/{material}"))
    no_df(sm)
    if ext:   # the material moves the vertices far beyond the mesh: widen the bounds so it is not culled
        sm.set_editor_property("positive_bounds_extension", unreal.Vector(*ext[0]))
        sm.set_editor_property("negative_bounds_extension", unreal.Vector(*ext[1]))
    eal.save_loaded_asset(sm)
    return {"name": name, "verts": len(verts), "tris": len(tris)}

def no_df(sm):
    """No mesh distance field: the material reshapes these meshes, the field cannot follow, and Lumen and distance-field
    occlusion would darken the sand around the rest shape (noisy dark specks round every wisp's foot, 2026-12-11)."""
    sub = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    bs = sub.get_lod_build_settings(sm, 0)
    bs.set_editor_property("distance_field_resolution_scale", 0.0); bs.set_editor_property("max_lumen_mesh_cards", 0)
    sub.set_lod_build_settings(sm, 0, bs)

def meshes():
    out = []
    # wisp: a box ribbon, x, y in -100..100 (the material's unit), z 0..2500 in 24 rings; the material reshapes it
    ring = [(-100, -100), (100, -100), (100, 100), (-100, 100)]
    N = 24
    vs = [(x, y, 2500. * k / N) for k in range(N + 1) for (x, y) in ring]
    ts = []
    for k in range(N):
        for i in range(4):
            a, b = k * 4 + i, k * 4 + (i + 1) % 4
            ts += [(a, a + 4, b), (b, a + 4, b + 4)]
    bot, top = len(vs), len(vs) + 1
    vs += [(0, 0, 0), (0, 0, 2500)]
    for i in range(4):
        ts += [(bot, (i + 1) % 4, i), (top, N * 4 + i, N * 4 + (i + 1) % 4)]
    out.append(make_mesh("SM_Wisp", vs, ts, "M_NooroWisp", ((1700, 1700, 0), (1700, 1700, 0))))
    # storm volume: a capped cylinder (radius 500 m, -15..320 m); the material keeps only the face the view ray leaves by
    S, Rr, Hc = 48, 50000., 32000.
    vs = [(Rr * math.cos(2 * math.pi * i / S), Rr * math.sin(2 * math.pi * i / S), z) for z in (-1500., Hc) for i in range(S)]
    vs.append((0., 0., Hc)); top = len(vs) - 1
    ts = []
    for i in range(S):
        a, b = i, (i + 1) % S
        ts += [(a, b, a + S), (b, b + S, a + S), (top, b + S, a + S)]
    out.append(make_mesh("SM_StormVolume", vs, ts, "M_NooroStorm"))
    # knot square: -100..100 in x, y; the material turns it to the camera and sizes it
    out.append(make_mesh("SM_KnotQuad", [(-100, -100, 0), (100, -100, 0), (100, 100, 0), (-100, 100, 0)], [(0, 1, 2), (0, 2, 3)],
                         "M_NooroKnot", ((10000, 10000, 10000), (10000, 10000, 10000))))
    return out

# ---------------------------------------------------------------- placement
class Ground:
    """The Landscape's heights from the heightmap it was imported from (1 m per sample, at the .json's location)."""
    def __init__(self):
        meta = json.load(open(f"{IMPORT}/nooro-dunes-4033.json"))
        self.n = meta["width"]; self.x0, self.y0, self.z0 = [v / 100. for v in meta["import"]["location_cm"]]
        self.walk = meta["walk_ueXY_m"]
        a = array.array("H"); a.frombytes(open(f"{IMPORT}/nooro-dunes-4033.r16", "rb").read()); self.h = a
    def z(self, X, Y):   # metres
        i, j = X - self.x0, Y - self.y0
        i0, j0 = max(0, min(self.n - 2, int(i))), max(0, min(self.n - 2, int(j)))
        fi, fj = min(1, max(0, i - i0)), min(1, max(0, j - j0))
        g = lambda a, b: (self.h[b * self.n + a] - 32768) / 128.
        return self.z0 + (g(i0, j0) * (1 - fi) + g(i0 + 1, j0) * fi) * (1 - fj) + (g(i0, j0 + 1) * (1 - fi) + g(i0 + 1, j0 + 1) * fi) * fj
    def inside(self, X, Y, m=0):
        return self.x0 + m < X < self.x0 + self.n - 1 - m and self.y0 + m < Y < self.y0 + self.n - 1 - m

def pathX(z): return 60 * math.sin(z * .0021) + 25 * math.sin(z * .0057 + 1)
fr = lambda x: x - math.floor(x)

def set_cpd(c, values):
    """Custom primitive data that is saved with the level: set_custom_primitive_data_float alone only changes the
    component's runtime copy (drawn in the editor, but lost on save and in PIE)."""
    cpd = unreal.CustomPrimitiveData(); cpd.set_editor_property("data", [float(v) for v in values])
    c.set_editor_property("custom_primitive_data", cpd)
    for i, v in enumerate(values): c.set_custom_primitive_data_float(i, float(v))

def place():
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    old = [a for a in eas.get_all_level_actors() if str(a.get_folder_path()).startswith(FOLDER)]
    for a in old: eas.destroy_actor(a)
    G = Ground(); n = {"removed": len(old)}
    # wisps
    L = json.load(open(f"{IMPORT}/pillar-layout.json"))["wisps"]
    CW = L["cell"]; ws = []
    for r in range(L["h"]):
        for q in range(L["w"]):
            s = L["seeds"][r * L["w"] + q]
            if s > .34: continue
            ix, iz = L["ix0"] + q, L["iz0"] + r
            cx = (ix + .5) * CW + (fr(s * 7.7) - .5) * CW * .4
            cz = (iz + .5) * CW + (fr(s * 3.3) - .5) * CW * .4
            if abs(cx - pathX(cz)) < 14: continue
            X, Y = -cz, cx
            if not G.inside(X, Y, 10): continue
            ws.append((X, Y, G.z(X, Y) - 1.5, s))
    a = eas.spawn_actor_from_class(unreal.Actor, unreal.Vector(0, 0, 0))
    a.set_actor_label("Wisps"); a.set_folder_path(f"{FOLDER}")
    sds = unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem); lib = unreal.SubobjectDataBlueprintFunctionLibrary
    root = sds.k2_gather_subobject_data_for_instance(a)[0]
    h, why = sds.add_new_subobject(unreal.AddNewSubobjectParams(parent_handle=root, new_class=unreal.InstancedStaticMeshComponent))
    ism = lib.get_object(lib.get_data(h))
    if ism is None: raise RuntimeError(f"no ISM component: {why}")
    ism.set_static_mesh(unreal.load_asset(f"{DST}/SM_Wisp"))
    ism.set_editor_property("num_custom_data_floats", 1)
    ism.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    # bright emissive in Lumen's scene made noisy dark crosses on the sand around them: keep them out of it
    # and no shadows: the animated ribbons cast a noisy speckled shadow in the virtual shadow maps (the dark specks
    # round every wisp's foot, found 2026-12-11 by switching it off)
    ism.set_editor_property("cast_shadow", False)
    for p in ("affect_dynamic_indirect_lighting", "affect_distance_field_lighting"):
        try: ism.set_editor_property(p, False)
        except Exception: pass
    xs = [unreal.Transform(location=unreal.Vector(X * 100, Y * 100, Z * 100)) for X, Y, Z, s in ws]
    ism.add_instances(xs, False, True)
    for i, w in enumerate(ws): ism.set_custom_data_value(i, 0, w[3], i == len(ws) - 1)
    n["wisps"] = ism.get_instance_count()
    # storms and knots: sites along the walk, on alternating sides
    rnd = random.Random(1550)
    def site(mesh, X, Y, Z, label, sub):
        b = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(X * 100, Y * 100, Z * 100))
        c = b.static_mesh_component
        c.set_static_mesh(unreal.load_asset(f"{DST}/{mesh}")); c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
        c.set_editor_property("cast_shadow", False)
        set_cpd(c, [rnd.random(), rnd.uniform(0, 60)])
        b.set_actor_label(label); b.set_folder_path(f"{FOLDER}/{sub}")
        return b
    walk = G.walk; ns = nk = 0
    for k in range(4, len(walk), 12):          # storms every 300 m, 100..220 m to the side
        X, Y = walk[k]; side = 1 if ns % 2 == 0 else -1; Y += side * rnd.uniform(100, 220)
        if not G.inside(X, Y, 30): continue
        site("SM_StormVolume", X, Y, G.z(X, Y), f"Storm_{ns:02d}", "Storms"); ns += 1
    for k in range(2, len(walk), 10):          # knots every 250 m, ahead and a little to the side
        X, Y = walk[k]; Y += rnd.uniform(-30, 30)
        site("SM_KnotQuad", X, Y, G.z(X, Y), f"Knot_{nk:02d}", "Knots"); nk += 1
    n["storms"], n["knots"] = ns, nk
    return n

def main():
    if MODE == "materials": return materials()
    if MODE == "meshes": return meshes()
    if MODE == "place": return place()
    if MODE == "nodf":
        out = []
        for n in (f"{DST}/SM_Wisp", f"{DST}/SM_StormVolume", f"{DST}/SM_KnotQuad", "/Game/Nooro/Chroma/SM_ChromaGrains"):
            sm = unreal.load_asset(n)
            if sm: no_df(sm); eal.save_loaded_asset(sm); out.append(n)
        return {"no_distance_field": out}
    raise ValueError(MODE)
run("step9_weather", main)
