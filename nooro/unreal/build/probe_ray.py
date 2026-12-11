# py probe_ray.py <W> <H> <fov> x,y x,y ... : trace from the editor camera through screenshot pixels, report the ground hits
import sys, math; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
W, H, FOV = float(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3])
PX = [tuple(float(v) for v in p.split(",")) for p in sys.argv[4:]]
def main():
    w = unreal.EditorLevelLibrary.get_editor_world()
    loc, rot = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_level_viewport_camera_info()
    f, r, u = rot.get_forward_vector(), rot.get_right_vector(), rot.get_up_vector()
    t = math.tan(math.radians(FOV / 2))
    out = []
    for x, y in PX:
        nx, ny = x / W * 2 - 1, 1 - y / H * 2
        d = f + r * (nx * t) + u * (ny * t * H / W)
        d = d.normal()
        hit = unreal.SystemLibrary.line_trace_single(w, loc, loc + d * 1000000, unreal.TraceTypeQuery.TRACE_TYPE_QUERY1,
                                                     False, [], unreal.DrawDebugTrace.NONE, True)
        tp = hit.to_tuple()
        if tp[0]:
            p, n = tp[4], tp[7]
            comp = tp[12] if len(tp) > 12 else None
            out.append({"px": [x, y], "hit_m": [round(p.x / 100, 2), round(p.y / 100, 2), round(p.z / 100, 2)],
                        "normal": [round(n.x, 3), round(n.y, 3), round(n.z, 3)], "comp": str(comp)[-90:]})
        else:
            out.append({"px": [x, y], "hit": None})
    return {"cam": str(loc), "rot": str(rot), "hits": out}
run("probe_ray", main)
