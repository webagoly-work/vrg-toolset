# POV demo, step 0: dump the level's layout (walk, features) to Saved/nooro_build/demo_probe.json. Read-only.
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run

def main():
    r = {}
    w = unreal.EditorLevelLibrary.get_editor_world()
    r["world"] = w.get_path_name()
    gm = w.get_world_settings().get_editor_property("default_game_mode")
    r["game_mode"] = gm.get_path_name() if gm else None
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    acts = []
    for a in eas.get_all_level_actors():
        f = str(a.get_folder_path())
        if not f.startswith("Nooro"):
            continue
        o, e = a.get_actor_bounds(False)
        l = a.get_actor_location()
        acts.append({"label": a.get_actor_label(), "folder": f, "cls": a.get_class().get_name(),
                     "loc_m": [round(l.x / 100, 1), round(l.y / 100, 1), round(l.z / 100, 1)],
                     "ext_m": [round(e.x / 100, 1), round(e.y / 100, 1), round(e.z / 100, 1)]})
        if a.get_actor_label() == "NooroWalk":
            sp = a.get_component_by_class(unreal.SplineComponent)
            n = sp.get_number_of_spline_points()
            r["walk_len_m"] = round(sp.get_spline_length() / 100, 1)
            r["walk"] = [[round(v / 100, 2) for v in sp.get_location_at_spline_point(i, unreal.SplineCoordinateSpace.WORLD).to_tuple()] for i in range(n)]
    folders = {}
    for a in acts:
        folders[a["folder"]] = folders.get(a["folder"], 0) + 1
    r["folders"] = folders
    r["actors"] = acts
    return r
run("demo_probe", main)
