# P2: Access Point pillars, crowns and reaching arms, from the meshes make-pillars.js writes to Import/pillars.
#   py step8_pillars.py materials          M_NooroPillar, M_NooroArm, M_NooroCrown
#   py step8_pillars.py meshes <from> <to>  pillar meshes SM_AP_<from>..<to-1> (Nanite, vertex colours)
#   py step8_pillars.py parts              arm meshes and the two crown shapes
#   py step8_pillars.py crownbp            BP_NooroCrown (turns slowly)
#   py step8_pillars.py place              actors in the level, folder Nooro/AccessPoints (replaces what is there)
#   py step8_pillars.py prune              delete SM_AP / SM_APArm assets the manifest no longer lists
# Ported from nooro/index.html (thought(), arm(), the pillar branch of the main shader). Seepage is left out.
import sys, json, array, math; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run

SRC = "C:/Nooro-UE/Nooro/Import/pillars"
DST = "/Game/Nooro/AccessPoints"
MAT = "/Game/Nooro/Materials"
FOLDER = "Nooro/AccessPoints"
MPC = "/Game/Nooro/Ideas/NooroIdeas"
mel, eal = unreal.MaterialEditingLibrary, unreal.EditorAssetLibrary
MODE = sys.argv[1] if len(sys.argv) > 1 else "all"
RECOMPUTE = "fieldnormals" not in sys.argv   # Unreal computes the normals: the buffers' own normals came out dark (2026-12-11)
MAN = json.load(open(f"{SRC}/pillars.json"))

# ---------------------------------------------------------------- materials
LIB = r"""
struct NooroAPLib {
  uint hh(int3 c){ uint3 q = asuint(c); uint h = q.x*1597334677u ^ q.y*3812015801u ^ q.z*2798796415u;
    h ^= h>>16; h *= 0x7feb352du; h ^= h>>15; h *= 0x846ca68bu; h ^= h>>16; return h; }
  float h31(float3 c){ return float(hh(int3(floor(c)))>>8) * (1./16777216.); }
  float n3(float3 x){ float3 i = floor(x), f = frac(x); f = f*f*(3.-2.*f);
    return lerp(lerp(lerp(h31(i), h31(i+float3(1,0,0)), f.x), lerp(h31(i+float3(0,1,0)), h31(i+float3(1,1,0)), f.x), f.y),
                lerp(lerp(h31(i+float3(0,0,1)), h31(i+float3(1,0,1)), f.x), lerp(h31(i+float3(0,1,1)), h31(i+float3(1,1,1)), f.x), f.y), f.z); }
};
NooroAPLib F;
float3 g = float3(WP.y, WP.z, -WP.x) * 0.01;            // the page's coordinates, metres
"""
ALBEDO = LIB + r"""
float coh = VC.g;
float3 alb = lerp(float3(.6,.57,.55), float3(.74,.76,.82), coh) * (.8 + .35*F.n3(g*1.3));
return alb * lerp(.55, 1., coh) * Albedo;
"""
ROUGH = r"""return lerp(.55, .22, VC.g);"""
PILLAR_EMIT = LIB + r"""
float coh = VC.g, t = Depth * 0.01;
float3 rdU = -CamVec; float3 rd = float3(rdU.y, rdU.z, -rdU.x);
float3 e = 0;
float g3 = F.h31(g*3.);                                   // glints, one per third of a metre
e += float3(.9,.95,1.1) * step(.985, frac(g3*57. + dot(rd, float3(9.,13.,7.))*.1)) * exp(-t*.01) * .8 * coh;
if (VC.r > .5) {                                          // strands: light running up them
  float pulse = pow(.5 + .5*sin(g.y*.09 - Time*1.8 + VC.b*20.), 12.);
  e += float3(.5,.72,1.2) * (.05 + pulse*1.1) * coh;
}
return e * Glow;
"""
ARM_EMIT = LIB + r"""
float fl = pow(.5 + .5*sin(dot(g, float3(.08,.05,.08)) - Time*2.), 10.);
return float3(.55,.75,1.2) * (.06 + fl*.9) * Glow;
"""
ARM_WPO = r"""
float reachT = On * Op;                                   // how far the arm has reached, of its own reach
float kw = .4 + .6*Op;                                    // and how thick it is (the page's kw)
float f = kw * saturate((reachT - UV.x) / .04);
return -VN * UV.y * (1. - f);                             // beyond the reach the tube closes onto its axis
"""
CROWN_EMIT = r"""
float fr = .04 + .96*pow(1. - saturate(dot(VN, CamVec)), 5.);
return (float3(.65,.8,1.2)*1.3 + float3(.8,.9,1.)*fr) * Glow;
"""
CROWN_WPO = r"""
float ph = frac(dot(OP, float3(.00137, .00071, .00093))) * 6.2832;
return float3(0, 0, 300. * sin(Time*.7 + ph));          // 3 m bob, as on the page
"""

def custom(mat, code, inputs, x, y, desc, out=unreal.CustomMaterialOutputType.CMOT_FLOAT3):
    e = mel.create_material_expression(mat, unreal.MaterialExpressionCustom, x, y)
    e.set_editor_property("code", code); e.set_editor_property("description", desc); e.set_editor_property("output_type", out)
    ins = []
    for n in inputs:
        ci = unreal.CustomInput(); ci.set_editor_property("input_name", n); ins.append(ci)
    e.set_editor_property("inputs", ins)
    return e

def scalar(mat, name, val, x, y):
    e = mel.create_material_expression(mat, unreal.MaterialExpressionScalarParameter, x, y)
    e.set_editor_property("parameter_name", name); e.set_editor_property("default_value", val); e.set_editor_property("group", "Nooro")
    return e

def new_material(name):
    full = f"{MAT}/{name}"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    return unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, MAT, unreal.Material, unreal.MaterialFactoryNew())

def wire(mat, node, srcs):
    for pin, src in srcs.items(): mel.connect_material_expressions(src, "", node, pin)

def materials():
    r = {}
    # pillars
    m = new_material("M_NooroPillar")
    wp = mel.create_material_expression(m, unreal.MaterialExpressionWorldPosition, -1200, 0)
    vc = mel.create_material_expression(m, unreal.MaterialExpressionVertexColor, -1200, 150)
    cv = mel.create_material_expression(m, unreal.MaterialExpressionCameraVectorWS, -1200, 300)
    dp = mel.create_material_expression(m, unreal.MaterialExpressionPixelDepth, -1200, 400)
    tm = mel.create_material_expression(m, unreal.MaterialExpressionTime, -1200, 500)
    alb, glow = scalar(m, "Albedo", 1.0, -1200, -150), scalar(m, "Glow", 2.0, -1200, 600)
    c = custom(m, ALBEDO, ["WP", "VC", "Albedo"], -600, -100, "Silver compressed sand"); wire(m, c, {"WP": wp, "VC": vc, "Albedo": alb})
    ro = custom(m, ROUGH, ["VC"], -600, 100, "Smoother with cohesion", unreal.CustomMaterialOutputType.CMOT_FLOAT1); wire(m, ro, {"VC": vc})
    e = custom(m, PILLAR_EMIT, ["WP", "VC", "CamVec", "Depth", "Time", "Glow"], -600, 300, "Glints and strand light")
    wire(m, e, {"WP": wp, "VC": vc, "CamVec": cv, "Depth": dp, "Time": tm, "Glow": glow})
    mel.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    mel.connect_material_property(ro, "", unreal.MaterialProperty.MP_ROUGHNESS)
    mel.connect_material_property(e, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    m.set_editor_property("used_with_nanite", True)
    mel.recompile_material(m); eal.save_loaded_asset(m); r["pillar"] = m.get_path_name()

    # arms: reach and thickness follow NooroIdeas.arms_On / arms_Opacity
    m = new_material("M_NooroArm")
    wp = mel.create_material_expression(m, unreal.MaterialExpressionWorldPosition, -1200, 0)
    vc = mel.create_material_expression(m, unreal.MaterialExpressionVertexColor, -1200, 150)
    tm = mel.create_material_expression(m, unreal.MaterialExpressionTime, -1200, 300)
    uv = mel.create_material_expression(m, unreal.MaterialExpressionTextureCoordinate, -1200, 400)
    vn = mel.create_material_expression(m, unreal.MaterialExpressionVertexNormalWS, -1200, 500)
    mpc = unreal.load_asset(MPC)
    on = mel.create_material_expression(m, unreal.MaterialExpressionCollectionParameter, -1200, 600)
    on.set_editor_property("collection", mpc); on.set_editor_property("parameter_name", "arms_On")
    op = mel.create_material_expression(m, unreal.MaterialExpressionCollectionParameter, -1200, 700)
    op.set_editor_property("collection", mpc); op.set_editor_property("parameter_name", "arms_Opacity")
    alb, glow = scalar(m, "Albedo", 1.0, -1200, -150), scalar(m, "Glow", 2.0, -1200, 800)
    c = custom(m, ALBEDO, ["WP", "VC", "Albedo"], -600, -100, "Silver compressed sand"); wire(m, c, {"WP": wp, "VC": vc, "Albedo": alb})
    ro = custom(m, ROUGH, ["VC"], -600, 100, "Smoother with cohesion", unreal.CustomMaterialOutputType.CMOT_FLOAT1); wire(m, ro, {"VC": vc})
    e = custom(m, ARM_EMIT, ["WP", "Time", "Glow"], -600, 300, "Light flowing along the arm"); wire(m, e, {"WP": wp, "Time": tm, "Glow": glow})
    w = custom(m, ARM_WPO, ["UV", "VN", "On", "Op"], -600, 500, "Reach (arms idea)"); wire(m, w, {"UV": uv, "VN": vn, "On": on, "Op": op})
    mel.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    mel.connect_material_property(ro, "", unreal.MaterialProperty.MP_ROUGHNESS)
    mel.connect_material_property(e, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.connect_material_property(w, "", unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    mel.recompile_material(m); eal.save_loaded_asset(m); r["arm"] = m.get_path_name()

    # crowns: the glowing octahedra and rings that float above the most cohesive pillars
    m = new_material("M_NooroCrown")
    vn = mel.create_material_expression(m, unreal.MaterialExpressionVertexNormalWS, -1200, 0)
    cv = mel.create_material_expression(m, unreal.MaterialExpressionCameraVectorWS, -1200, 150)
    tm = mel.create_material_expression(m, unreal.MaterialExpressionTime, -1200, 300)
    ob = mel.create_material_expression(m, unreal.MaterialExpressionObjectPositionWS, -1200, 400)
    glow = scalar(m, "Glow", 2.0, -1200, 500)
    e = custom(m, CROWN_EMIT, ["VN", "CamVec", "Glow"], -600, 0, "Crown light"); wire(m, e, {"VN": vn, "CamVec": cv, "Glow": glow})
    w = custom(m, CROWN_WPO, ["OP", "Time"], -600, 300, "Bob"); wire(m, w, {"OP": ob, "Time": tm})
    bc = mel.create_material_expression(m, unreal.MaterialExpressionConstant3Vector, -600, -200)
    bc.set_editor_property("constant", unreal.LinearColor(.02, .02, .03, 1))
    mel.connect_material_property(bc, "", unreal.MaterialProperty.MP_BASE_COLOR)
    mel.connect_material_property(e, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.connect_material_property(w, "", unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    mel.recompile_material(m); eal.save_loaded_asset(m); r["crown"] = m.get_path_name()
    return r

# ---------------------------------------------------------------- meshes
def read_bin(name):
    b = open(f"{SRC}/{name}.bin", "rb").read()
    nv, nt = array.array("I", b[:8])
    o = 8
    def take(typ, n):
        nonlocal o
        a = array.array(typ); a.frombytes(b[o:o + 4 * n]); o += 4 * n; return a
    return nv, nt, take("f", nv * 3), take("f", nv * 3), take("f", nv * 4), take("f", nv * 2), take("I", nt * 3)

def build_mesh(name, material, nanite, collision):
    nv, nt, p, n, c, uv, t = read_bin(name)
    V, LC, V2, IV = unreal.Vector, unreal.LinearColor, unreal.Vector2D, unreal.IntVector
    buf = unreal.GeometryScriptSimpleMeshBuffers()
    buf.vertices = [V(p[i], p[i + 1], p[i + 2]) for i in range(0, 3 * nv, 3)]
    buf.normals = [V(n[i], n[i + 1], n[i + 2]) for i in range(0, 3 * nv, 3)]
    buf.vertex_colors = [LC(c[i], c[i + 1], c[i + 2], c[i + 3]) for i in range(0, 4 * nv, 4)]
    buf.uv0 = [V2(uv[i], uv[i + 1]) for i in range(0, 2 * nv, 2)]
    buf.triangles = [IV(t[i], t[i + 1], t[i + 2]) for i in range(0, 3 * nt, 3)]
    dm = unreal.DynamicMesh()
    unreal.GeometryScript_MeshEdits.append_buffers_to_mesh(dm, buf, 0)
    full = f"{DST}/{name}"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    o = unreal.GeometryScriptCreateNewStaticMeshAssetOptions()
    o.set_editor_property("enable_recompute_normals", RECOMPUTE)
    o.set_editor_property("enable_recompute_tangents", True)
    o.set_editor_property("enable_nanite", nanite)
    o.set_editor_property("enable_collision", collision)
    sm, outcome = unreal.GeometryScript_NewAssetUtils.create_new_static_mesh_asset_from_mesh(dm, full, o)
    if sm is None: raise RuntimeError(f"{name}: {outcome}")
    sm.set_material(0, unreal.load_asset(f"{MAT}/{material}"))
    if collision:
        bs = sm.get_editor_property("body_setup")
        bs.set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
    eal.save_loaded_asset(sm)
    return {"name": name, "tris": nt}

def meshes(a, b):
    out = [build_mesh(p["name"], "M_NooroPillar", True, True) for p in MAN["pillars"][a:b]]
    return {"built": len(out), "tris": sum(x["tris"] for x in out)}

def parts():
    out = [build_mesh(a["name"], "M_NooroArm", False, False) for a in MAN["arms"]]
    out += [build_mesh(f"SM_APCrown_{k}", "M_NooroCrown", False, False) for k in ("octa", "torus")]
    return [x["name"] for x in out]

# ---------------------------------------------------------------- the crown Blueprint
def crownbp():
    full = f"{DST}/BP_NooroCrown"
    if eal.does_asset_exist(full): eal.delete_asset(full)
    f = unreal.BlueprintFactory(); f.set_editor_property("parent_class", unreal.Actor)
    bp = unreal.AssetToolsHelpers.get_asset_tools().create_asset("BP_NooroCrown", DST, unreal.Blueprint, f)
    sds = unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem); lib = unreal.SubobjectDataBlueprintFunctionLibrary
    root = sds.k2_gather_subobject_data_for_blueprint(bp)[0]
    h, _ = sds.add_new_subobject(unreal.AddNewSubobjectParams(parent_handle=root, new_class=unreal.StaticMeshComponent, blueprint_context=bp))
    sds.rename_subobject(h, "Crown")
    mc = lib.get_object(lib.get_data(h))
    mc.set_editor_property("static_mesh", unreal.load_asset(f"{DST}/SM_APCrown_octa"))
    mc.set_editor_property("mobility", unreal.ComponentMobility.MOVABLE)
    mc.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    h2, _ = sds.add_new_subobject(unreal.AddNewSubobjectParams(parent_handle=root, new_class=unreal.RotatingMovementComponent, blueprint_context=bp))
    sds.rename_subobject(h2, "Turn")
    rm = lib.get_object(lib.get_data(h2))
    rm.set_editor_property("rotation_rate", unreal.Rotator(roll=0, pitch=0, yaw=17.19))   # .3 rad/s, as on the page
    unreal.BlueprintEditorLibrary.compile_blueprint(bp)
    eal.save_loaded_asset(bp)
    return bp.get_path_name()

# ---------------------------------------------------------------- placement
def place():
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    old = [a for a in eas.get_all_level_actors() if str(a.get_folder_path()).startswith(FOLDER)]
    for a in old: eas.destroy_actor(a)
    V = lambda l: unreal.Vector(*l)
    n = {"removed": len(old), "pillars": 0, "arms": 0, "crowns": 0}
    def mesh_actor(name, loc, sub):
        a = eas.spawn_actor_from_class(unreal.StaticMeshActor, V(loc))
        a.static_mesh_component.set_static_mesh(unreal.load_asset(f"{DST}/{name}"))
        a.set_actor_label(name.replace("SM_", "")); a.set_folder_path(f"{FOLDER}/{sub}")
        return a
    for p in MAN["pillars"]:
        mesh_actor(p["name"], p["location_cm"], "Pillars"); n["pillars"] += 1
    for r in MAN["arms"]:
        a = mesh_actor(r["name"], r["location_cm"], "Arms"); a.static_mesh_component.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION); n["arms"] += 1
    cls = unreal.load_asset(f"{DST}/BP_NooroCrown").generated_class()
    for i, c in enumerate(MAN["crowns"]):
        a = eas.spawn_actor_from_class(cls, V(c["location_cm"]), unreal.Rotator(roll=0, pitch=0, yaw=c["yaw_deg"]))
        comp = a.get_component_by_class(unreal.StaticMeshComponent)
        comp.set_static_mesh(unreal.load_asset(f"{DST}/SM_APCrown_{c['kind']}"))
        a.set_actor_label(f"APCrown_{c['pillar'][6:]}"); a.set_folder_path(f"{FOLDER}/Crowns"); n["crowns"] += 1
    return n

def main():
    if MODE == "materials": return materials()
    if MODE == "meshes": return meshes(int(sys.argv[2]), int(sys.argv[3]))
    if MODE == "parts": return parts()
    if MODE == "crownbp": return crownbp()
    if MODE == "place": return place()
    if MODE == "prune":
        keep = {p["name"] for p in MAN["pillars"]} | {a["name"] for a in MAN["arms"]}
        gone = []
        for path in eal.list_assets(DST, recursive=False):
            n = path.split("/")[-1].split(".")[0]
            if (n.startswith("SM_AP_") or n.startswith("SM_APArm_")) and n not in keep:
                eal.delete_asset(f"{DST}/{n}"); gone.append(n)
        return {"deleted": gone}
    if MODE == "one":                                       # one pillar alone, to look at it (place replaces it)
        p = MAN["pillars"][int(sys.argv[2])]
        eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
        a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(*p["location_cm"]))
        a.static_mesh_component.set_static_mesh(unreal.load_asset(f"{DST}/{p['name']}"))
        a.set_actor_label(p["name"].replace("SM_", "")); a.set_folder_path(f"{FOLDER}/Pillars")
        return {"placed": p["name"], "at_m": [v / 100 for v in p["location_cm"]]}
    raise ValueError(MODE)
run("step8_pillars", main)
