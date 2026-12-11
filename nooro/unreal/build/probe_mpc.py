# py probe_mpc.py <name> <value> [<name> <value> ...] : set NooroIdeas scalars in the PIE world (or the editor world)
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world() or unreal.EditorLevelLibrary.get_editor_world()
    mpc = unreal.load_asset("/Game/Nooro/Ideas/NooroIdeas")
    lib = next(getattr(unreal, n) for n in ("KismetMaterialLibrary", "MaterialLibrary") if hasattr(unreal, n))
    a = sys.argv[1:]; out = {"world": w.get_name()}
    for k, v in zip(a[0::2], a[1::2]):
        lib.set_scalar_parameter_value(w, mpc, k, float(v)); out[k] = lib.get_scalar_parameter_value(w, mpc, k)
    return out
run("probe_mpc", main)
