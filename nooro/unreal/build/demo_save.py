# POV demo, step 3: compile and save the /Game/Demo assets; report their state.
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
from editor_toolset.toolsets.blueprint import BlueprintTools as BT
def main():
    gm = unreal.load_asset("/Game/Demo/BP_POV_GameMode")
    BT.compile_blueprint(gm)
    r = {"status": str(gm.get_editor_property("status"))}
    for p in ("/Game/Demo/BP_POV_GameMode", "/Game/Demo/LS_POV_Demo"):
        r[p] = unreal.EditorAssetLibrary.save_asset(p, False)
    r["files"] = unreal.EditorAssetLibrary.list_assets("/Game/Demo")
    return r
run("demo_save", main)
