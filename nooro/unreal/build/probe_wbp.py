# py probe_wbp.py : how WBP_NooroIdeas and BP_NooroTraveller stand after step5b/5c
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
from editor_toolset.toolsets.blueprint import BlueprintTools as BT
def main():
    r = {}
    wbp = unreal.load_asset("/Game/Nooro/Ideas/WBP_NooroIdeas")
    r["wbp"] = str(wbp)
    r["gen"] = str(wbp.generated_class()) if wbp else None
    r["by_path"] = str(unreal.load_class(None, "/Game/Nooro/Ideas/WBP_NooroIdeas.WBP_NooroIdeas_C"))
    trav = unreal.load_asset("/Game/Nooro/Blueprints/BP_NooroTraveller")
    r["vars"] = [str(v) for v in BT.list_variables(trav)]
    g = BT.get_graph(trav, "EventGraph")
    r["dsl"] = BT.read_graph_dsl(g)[:900]
    return r
run("probe_wbp", main)
