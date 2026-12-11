# py probe_sand.py <param> <value> : set a scalar parameter's default on M_NooroSand and recompile (to test a term)
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    mat = unreal.load_asset("/Game/Nooro/Materials/M_NooroSand")
    name, val = sys.argv[1], float(sys.argv[2])
    hit = None
    for e in unreal.MaterialEditingLibrary.get_material_expressions(mat) if hasattr(unreal.MaterialEditingLibrary, "get_material_expressions") else []:
        if isinstance(e, unreal.MaterialExpressionScalarParameter) and str(e.get_editor_property("parameter_name")) == name:
            e.set_editor_property("default_value", val); hit = e
    if hit is None:
        # fallback: walk the material's expression collection
        for e in mat.get_editor_property("expressions") or []:
            if isinstance(e, unreal.MaterialExpressionScalarParameter) and str(e.get_editor_property("parameter_name")) == name:
                e.set_editor_property("default_value", val); hit = e
    if hit is None: return {"error": "no parameter " + name}
    unreal.MaterialEditingLibrary.recompile_material(mat)
    return {name: val}
run("probe_sand", main)
