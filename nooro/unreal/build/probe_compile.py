# py probe_compile.py : compile BP_NooroTraveller and WBP_NooroIdeas, report errors
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
from editor_toolset.toolsets.blueprint import BlueprintTools as BT
def main():
    r = {}
    for p in ("/Game/Nooro/Ideas/WBP_NooroIdeas", "/Game/Nooro/Blueprints/BP_NooroTraveller"):
        try:
            BT.compile_blueprint(unreal.load_asset(p)); r[p] = "ok"
        except Exception as e:
            r[p] = str(e)
    return r
run("probe_compile", main)
