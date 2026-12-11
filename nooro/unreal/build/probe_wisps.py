# py probe_wisps.py [<property> <0|1>] : read (and set) rendering flags on the Wisps instanced component
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
FLAGS = ("cast_shadow", "affect_dynamic_indirect_lighting", "affect_distance_field_lighting", "visible_in_ray_tracing")
def main():
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    a = next(x for x in eas.get_all_level_actors() if str(x.get_actor_label()) == "Wisps")
    c = a.get_component_by_class(unreal.InstancedStaticMeshComponent)
    if len(sys.argv) > 2: c.set_editor_property(sys.argv[1], bool(int(sys.argv[2])))
    out = {}
    for f in FLAGS:
        try: out[f] = c.get_editor_property(f)
        except Exception as ex: out[f] = f"? {ex}"
    return out
run("probe_wisps", main)
