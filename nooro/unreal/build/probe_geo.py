# py probe_geo.py : fields of the Geometry Script structs the pillar build uses
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def props(cls):
    out = []
    for n in dir(cls):
        if n.startswith("_"): continue
        try:
            v = getattr(cls(), n)
            if not callable(v): out.append(n)
        except Exception:
            pass
    return out
def main():
    r = {}
    for n in ("GeometryScriptSimpleMeshBuffers", "GeometryScriptCreateNewStaticMeshAssetOptions", "GeometryScriptNaniteOptions",
              "RotatingMovementComponent", "MeshNaniteSettings"):
        if hasattr(unreal, n): r[n] = props(getattr(unreal, n))
    r["append_doc"] = unreal.GeometryScript_MeshEdits.append_buffers_to_mesh.__doc__
    r["create_doc"] = unreal.GeometryScript_NewAssetUtils.create_new_static_mesh_asset_from_mesh.__doc__
    return r
run("probe_geo", main)
