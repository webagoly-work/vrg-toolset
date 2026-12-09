# NooroIdeas: a Material Parameter Collection with <id>_On and <id>_Opacity per idea (the panel is step5b).
import sys, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
IDEAS = json.load(open("C:/Nooro-UE/Nooro/Scripts/nooro-ideas.json"))["ideas"]
eal = unreal.EditorAssetLibrary

def main():
    r = {}
    # 1. Material Parameter Collection
    mp = "/Game/Nooro/Ideas/NooroIdeas"
    if eal.does_asset_exist(mp):
        mpc = unreal.load_asset(mp)
    else:
        mpc = unreal.AssetToolsHelpers.get_asset_tools().create_asset("NooroIdeas", "/Game/Nooro/Ideas", unreal.MaterialParameterCollection, unreal.MaterialParameterCollectionFactoryNew())
    sc = []
    for i in IDEAS:
        for suffix in ("On", "Opacity"):
            p = unreal.CollectionScalarParameter()
            p.set_editor_property("parameter_name", f"{i['id']}_{suffix}")
            p.set_editor_property("default_value", 1.0)
            sc.append(p)
    mpc.set_editor_property("scalar_parameters", sc)
    eal.save_loaded_asset(mpc)
    r["mpc_scalars"] = len(mpc.get_editor_property("scalar_parameters"))

    return r
run("step5a_ideas", main)
