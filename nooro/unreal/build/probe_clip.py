# py probe_clip.py <clip> <seconds into it> [wander|cross] [facing degrees, default 0] : pose the test ghost (Ghost_Test, made if missing) in a
# gesture clip, facing a known way, and set the editor camera on it (three-quarter front for one ghost, side-on for a
# crossing). The material's ClipO/DirO overrides are only for this check; placed ghosts leave them at 0.
import sys, math, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run, OUT
fr = lambda x: x - math.floor(x)
def main():
    clip, t = sys.argv[1], float(sys.argv[2]); kind = 2 if len(sys.argv) > 3 and sys.argv[3] == "cross" else 1
    gm = json.load(open("C:/Nooro-UE/Nooro/Import/ghost-motion.json")); names = list(gm["clips"])
    if clip not in names: return {"clips": names}
    ci = names.index(clip)
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    a = next((x for x in eas.get_all_level_actors() if str(x.get_actor_label()) == "Ghost_Test"), None)
    walk = json.load(open("C:/Nooro-UE/Nooro/Import/nooro-dunes-4033.json"))["walk_ueXY_m"]
    X, Y = walk[3][0], walk[3][1] + 30
    if a is None:
        a = eas.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(X * 100, Y * 100, 0))
        c = a.static_mesh_component
        c.set_static_mesh(unreal.load_asset("/Game/Nooro/Chroma/SM_ChromaGrains"))
        c.set_material(0, unreal.load_asset("/Game/Nooro/Materials/M_NooroGhost"))
        c.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION); c.set_editor_property("cast_shadow", False)
        a.set_actor_label("Ghost_Test"); a.set_folder_path("Nooro/Scenes/Test")
    L = a.get_actor_location(); X, Y = L.x / 100, L.y / 100
    seed, v = .5, .9
    gap = .3 if clip == "embrace" else 2.5 if clip == "wave" else .75
    t1 = 17 / v if kind == 1 else (20 - gap) / v
    Pd = 80 + 40 * fr(seed * 7.3)
    T = unreal.GameplayStatics.get_time_seconds(unreal.EditorLevelLibrary.get_editor_world())
    phase = (t1 + t - T) % Pd
    dirO = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0   # 0: the ghost faces the page's +z, which is UE -X
    d = [kind, seed, phase, 1.0, ci + 1, dirO]          # the camera stays put; a facing turns the ghost under it
    c = a.static_mesh_component
    cpd = unreal.CustomPrimitiveData(); cpd.set_editor_property("data", d); c.set_editor_property("custom_primitive_data", cpd)
    for i, x in enumerate(d): c.set_custom_primitive_data_float(i, x)
    # the camera, in UE metres: three-quarter front (40 degrees off its facing), or side-on for a crossing
    if kind == 1: off, dist = math.radians(40), 5.5
    else: off, dist = math.radians(90), 6.5
    px, pz = math.sin(off) * dist, math.cos(off) * dist        # page x, z offset from the ghost
    cx, cy = X - pz, Y + px                                    # UE X = -page z, UE Y = page x
    yaw = math.degrees(math.atan2(Y - cy, X - cx))
    return {"clip": clip, "index": ci, "kind": kind, "phase": phase, "site_m": [X, Y],
            "view": f"{cx:.2f} {cy:.2f} 1.3 {yaw:.1f} -6"}
run("probe_clip", main)
