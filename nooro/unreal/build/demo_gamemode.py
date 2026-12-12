# POV demo, step 2: /Game/Demo/BP_POV_GameMode, a child of BP_NooroGameMode (same traveller pawn and panel) that plays
# /Game/Demo/LS_POV_Demo when the level starts, holds its last frame 6 s, then reloads the level, so it loops and the
# scenes' world time starts over with each pass. Keys: R restarts the demo at once, Esc quits. Used through the map URL: Nooro_Dunes?game=<this class>,
# so Nooro_Dunes itself is not changed.
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
from editor_toolset.toolsets.blueprint import BlueprintTools as BT
P = "/Game/Demo/BP_POV_GameMode"

DSL = r'''
(event EventBeginPlay
  (bind st (Utilities|Struct|MakeMovieSceneSequencePlaybackSettings :bPauseAtEnd true :bDisableMovementInput true
            :bDisableLookAtInput true :bHideHud true))
  (bind (actor player) (Sequencer|Player|CreateLevelSequencePlayer :LevelSequence "/Game/Demo/LS_POV_Demo.LS_POV_Demo" :Settings st))
  (Sequencer|Player|Play :self player))

(event EventTick (DeltaSeconds)
  (bind pc (Game|GetPlayerController :PlayerIndex 0))
  (if (and (not (Variables|Default|GetRestarting))
           (or (Game|Player|WasInputKeyJustPressed :self pc :Key "R") (> (GAMETIME) 96.0)))
    (Variables|Default|SetRestarting true)
    (Development|ExecuteConsoleCommand :Command "RestartLevel" :SpecificPlayer pc))
  (if (Game|Player|WasInputKeyJustPressed :self pc :Key "Escape")
    (Game|QuitGame :SpecificPlayer pc)))
'''

def clear(graph):
    for n in BT.find_nodes(graph):
        try:
            node = n.get_editor_property("node") if hasattr(n, "get_editor_property") else n
            BT.delete_node(node)
        except Exception:
            pass

def main():
    if unreal.EditorAssetLibrary.does_asset_exist(P):
        gm = unreal.load_asset(P)
    else:
        parent = unreal.load_asset("/Game/Nooro/Blueprints/BP_NooroGameMode")
        gm = BT.create("/Game/Demo", "BP_POV_GameMode", parent.generated_class())
    if not any("Restarting" in str(v) for v in BT.list_variables(gm)):
        BT.add_variable(gm, "Restarting", "bool")
        BT.compile_blueprint(gm)
    g = BT.get_graph(gm, "EventGraph"); clear(g)
    gt = [str(t) for t in BT.find_node_types(g, "GetGameTimeinSeconds")]
    gt = [t for t in gt if t.endswith("|GetGameTimeinSeconds")] or gt
    if not gt: raise RuntimeError("no GetGameTimeInSeconds node")
    left = [str(n) for n in BT.find_nodes(g)]
    wr = BT.write_graph_dsl(g, DSL.replace("(GAMETIME)", f"({gt[0]})"))
    BT.compile_blueprint(gm)
    unreal.EditorAssetLibrary.save_loaded_asset(gm)
    cdo = unreal.get_default_object(gm.generated_class())
    return {"left_after_clear": left[:10], "write": str(wr)[:3000], "graph": BT.read_graph_dsl(g), "pawn": str(cdo.get_editor_property("default_pawn_class")),
            "status": str(gm.get_editor_property("status"))}
run("demo_gamemode", main)
