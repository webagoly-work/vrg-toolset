# POV demo, step 0b: dump the custom data (phase, seed) of every scene and ghost site. Read-only.
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    out = {}
    for a in eas.get_all_level_actors():
        if str(a.get_folder_path()).startswith("Nooro/Scenes"):
            c = a.static_mesh_component
            out[str(a.get_actor_label())] = [round(v, 4) for v in c.get_editor_property("custom_primitive_data").get_editor_property("data")]
    return out
run("demo_probe2", main)
