# Procedural sand for the Nooro dunes: no textures. Ported from nooro/index.html (v9), sand branch of the main shader.
# WebGL xz (metres) from UE world (cm): gl.x = UE.Y/100, gl.z = -UE.X/100.
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run

PATH, NAME = "/Game/Nooro/Materials", "M_NooroSand"
# ripple strength and scale (2026-12-09 tuning; py step3_material.py <Ripple> <RippleScale> to try other values)
RIPPLE, RIPPLE_SCALE = (float(sys.argv[1]), float(sys.argv[2])) if len(sys.argv) > 2 else (0.2, 4.0)
mel = unreal.MaterialEditingLibrary

LIB = r"""
struct NooroSandLib {
  float h21(float2 p){ p = frac(p*float2(123.34,456.21)); p += dot(p, p+45.32); return frac(p.x*p.y); }
  // n2's lattice hash in integers (2026-12-11): the float h21 above, fed lattice points in the hundreds, gave one
  // point two values in neighbouring cells (the compiler folds h21(i+1) as i*k+k and rounds otherwise), so the ripple
  // phase stepped along every 3.125 m lattice line: the faint straight seams in the sand. Integer maths is exact.
  float h21i(float2 p){ uint2 q = asuint(int2(p)); uint h = q.x*1597334677u ^ q.y*3812015801u;
    h ^= h>>16; h *= 0x7feb352du; h ^= h>>15; h *= 0x846ca68bu; h ^= h>>16; return float(h>>8) * (1./16777216.); }
  float n2(float2 x){ float2 i=floor(x), f=frac(x); f=f*f*(3.-2.*f);
    return lerp(lerp(h21i(i),h21i(i+float2(1,0)),f.x), lerp(h21i(i+float2(0,1)),h21i(i+float2(1,1)),f.x), f.y); }
  float rip(float2 p){ float ph = dot(p,float2(.93,.37))*5.2 + 1.8*sin(p.x*.045+p.y*.07) + .9*sin(p.y*.13-p.x*.05) + 1.2*n2(p*.08);
    float s = .5+.5*sin(ph); return s*s*s; }
};
NooroSandLib F;
float2 p = float2(WP.y, -WP.x) * 0.01;
"""

COLOR = LIB + r"""
float3 alb = lerp(float3(.95,.8,.62), float3(.8,.82,.88), F.n2(p*.015)*.55);   // pale sand mixed with grey-blue
return alb * Albedo;
"""

NORMAL = LIB + r"""
float t = Depth * 0.01;                                   // metres
float2 ps = p * RippleScale;                              // RippleScale 1 = the WebGL wavelength (~1.2 m)
float fl = smoothstep(.5, .92, VN.z);                     // ripples only on the gentler slopes
float fp = length(fwidth(ps)) * 5.2;                      // ripple phase per pixel (2*pi = one ripple)
float aa = smoothstep(1.6, .5, fp);                       // fade before a ripple gets under ~4 pixels: no moire
float A = .05 * Ripple * fl * aa * exp(-t*.01);
float ee = .03;
float2 g = float2(F.rip(ps+float2(ee,0)) - F.rip(ps-float2(ee,0)), F.rip(ps+float2(0,ee)) - F.rip(ps-float2(0,ee))) / (2.*ee);
return normalize(float3(g.y*A, -g.x*A, 1.));              // gl (g.x,0,g.y) -> UE (-g.y, g.x, 0)
"""

GLINT = LIB + r"""
float t = Depth * 0.01;
float2 q = p*7.; float2 c = floor(q); c = c - 4096.*floor(c/4096.);
float hv = F.h21(c);
float2 off = float2(F.h21(c+17.3), F.h21(c+41.9)) - .5;           // a grain somewhere in its cell
float dot_ = smoothstep(.16, .04, length(frac(q) - .5 - off*.6));  // small point, not the whole cell
// fade a grain out before it gets under a pixel (2026-12-11): sub-pixel HDR glints flickered and the temporal
// anti-aliasing turned them into dark specks on the far, shaded slopes
float fq = length(fwidth(q));                             // cells per pixel
float px = smoothstep(.5, .2, fq);
float3 rdU = -CamVec; float3 rd = float3(rdU.y, rdU.z, -rdU.x);
float tw = frac(hv*91.7 + dot(rd, float3(23.,11.,17.))*.12 + Time*.03*hv);
float3 Lsun = float3(.9397, -.3289, .0940);               // toward the low sun, UE axes
float dif = saturate(dot(VN, Lsun));
return max(0., float3(.85,.92,1.1) * smoothstep(.975,1.,tw) * step(.55,hv) * dot_ * px * exp(-t*.025) * (.6+2.5*dif) * Glint);
"""

def custom(mat, code, inputs, x, y, desc):
    e = mel.create_material_expression(mat, unreal.MaterialExpressionCustom, x, y)
    e.set_editor_property("code", code)
    e.set_editor_property("description", desc)
    e.set_editor_property("output_type", unreal.CustomMaterialOutputType.CMOT_FLOAT3)
    ins = []
    for n in inputs:
        ci = unreal.CustomInput(); ci.set_editor_property("input_name", n); ins.append(ci)
    e.set_editor_property("inputs", ins)
    return e

def scalar(mat, name, val, x, y):
    e = mel.create_material_expression(mat, unreal.MaterialExpressionScalarParameter, x, y)
    e.set_editor_property("parameter_name", name)
    e.set_editor_property("default_value", val)
    e.set_editor_property("group", "Nooro Sand")
    return e

def main():
    full = f"{PATH}/{NAME}"
    if unreal.EditorAssetLibrary.does_asset_exist(full):
        unreal.EditorAssetLibrary.delete_asset(full)
    mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset(NAME, PATH, unreal.Material, unreal.MaterialFactoryNew())

    wp = mel.create_material_expression(mat, unreal.MaterialExpressionWorldPosition, -1200, 0)
    vn = mel.create_material_expression(mat, unreal.MaterialExpressionVertexNormalWS, -1200, 150)
    dp = mel.create_material_expression(mat, unreal.MaterialExpressionPixelDepth, -1200, 250)
    cv = mel.create_material_expression(mat, unreal.MaterialExpressionCameraVectorWS, -1200, 350)
    tm = mel.create_material_expression(mat, unreal.MaterialExpressionTime, -1200, 450)
    alb = scalar(mat, "Albedo", 0.75, -1200, -200)
    rip = scalar(mat, "Ripple", RIPPLE, -1200, 550)
    rsc = scalar(mat, "RippleScale", RIPPLE_SCALE, -1200, 600)
    gl = scalar(mat, "Glint", 3.0, -1200, 650)
    rough = scalar(mat, "Roughness", 0.85, -400, 300)

    c = custom(mat, COLOR, ["WP", "Albedo"], -600, -100, "Sand colour")
    mel.connect_material_expressions(wp, "", c, "WP"); mel.connect_material_expressions(alb, "", c, "Albedo")
    n = custom(mat, NORMAL, ["WP", "VN", "Depth", "Ripple", "RippleScale"], -600, 150, "Ripples (normal)")
    for src, pin in ((wp, "WP"), (vn, "VN"), (dp, "Depth"), (rip, "Ripple"), (rsc, "RippleScale")):
        mel.connect_material_expressions(src, "", n, pin)
    g = custom(mat, GLINT, ["WP", "VN", "Depth", "CamVec", "Time", "Glint"], -600, 450, "Silver glints")
    for src, pin in ((wp, "WP"), (vn, "VN"), (dp, "Depth"), (cv, "CamVec"), (tm, "Time"), (gl, "Glint")):
        mel.connect_material_expressions(src, "", g, pin)

    mel.connect_material_property(c, "", unreal.MaterialProperty.MP_BASE_COLOR)
    mel.connect_material_property(n, "", unreal.MaterialProperty.MP_NORMAL)
    mel.connect_material_property(g, "", unreal.MaterialProperty.MP_EMISSIVE_COLOR)
    mel.connect_material_property(rough, "", unreal.MaterialProperty.MP_ROUGHNESS)
    mel.recompile_material(mat)
    unreal.EditorAssetLibrary.save_loaded_asset(mat)

    r = {"material": mat.get_path_name()}
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    ls = [a for a in eas.get_all_level_actors() if isinstance(a, unreal.Landscape)]
    if ls:
        ls[0].set_editor_property("landscape_material", mat)
        r["assigned_to"] = ls[0].get_actor_label()
    return r
run("step3_material", main)
