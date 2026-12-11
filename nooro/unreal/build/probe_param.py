# py probe_param.py <material path> <param> <value> : set a scalar parameter's default on a material and recompile
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    mat = unreal.load_asset(sys.argv[1]); name, val = sys.argv[2], float(sys.argv[3]); hit = 0
    for e in unreal.MaterialEditingLibrary.get_material_expressions(mat):
        if isinstance(e, unreal.MaterialExpressionScalarParameter) and str(e.get_editor_property("parameter_name")) == name:
            e.set_editor_property("default_value", val); hit += 1
    if not hit: return {"error": f"no parameter {name}"}
    unreal.MaterialEditingLibrary.recompile_material(mat); unreal.EditorAssetLibrary.save_loaded_asset(mat)
    return {name: val}
run("probe_param", main)
