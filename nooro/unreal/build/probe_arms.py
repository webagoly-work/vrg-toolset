# py probe_arms.py <on> <opacity> : set NooroIdeas.arms_On / arms_Opacity in the editor world (to look at the arms' reach)
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    w = unreal.EditorLevelLibrary.get_editor_world()
    mpc = unreal.load_asset("/Game/Nooro/Ideas/NooroIdeas")
    lib = next(getattr(unreal, n) for n in ("KismetMaterialLibrary", "MaterialLibrary") if hasattr(unreal, n))
    lib.set_scalar_parameter_value(w, mpc, "arms_On", float(sys.argv[1]))
    lib.set_scalar_parameter_value(w, mpc, "arms_Opacity", float(sys.argv[2]))
    return {"arms_On": lib.get_scalar_parameter_value(w, mpc, "arms_On"), "arms_Opacity": lib.get_scalar_parameter_value(w, mpc, "arms_Opacity")}
run("probe_arms", main)
