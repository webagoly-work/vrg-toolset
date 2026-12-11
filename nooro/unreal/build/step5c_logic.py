# Logic for the Ideas panel (writes NooroIdeas every frame) and the traveller (walk / fly on F / panel on I).
import sys, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
from editor_toolset.toolsets.blueprint import BlueprintTools as BT
IDEAS = json.load(open("C:/Nooro-UE/Nooro/Scripts/nooro-ideas.json"))["ideas"]
MPC = "/Game/Nooro/Ideas/NooroIdeas.NooroIdeas"

def widget_dsl():
    lines = ["(event UserInterface|EventTick (MyGeometry InDeltaTime)"]
    for i in IDEAS:
        d = i["id"]
        lines.append(f'  (Rendering|Material|SetScalarParameterValue :Collection "{MPC}" :ParameterName "{d}_On"'
                     f' :ParameterValue (select (Widget|IsChecked :self (Variables|WBP_NooroIdeas|GetOn_{d})) 1.0 0.0))')
        lines.append(f'  (Rendering|Material|SetScalarParameterValue :Collection "{MPC}" :ParameterName "{d}_Opacity"'
                     f' :ParameterValue (Class|Slider|GetValue :self (Variables|WBP_NooroIdeas|GetOp_{d})))')
    lines[-1] += ")"
    return "\n".join(lines)

TRAVELLER_DSL = r'''
(event EventBeginPlay
  (bind pc0 (Game|GetPlayerController :PlayerIndex 0))
  (bind panel (UserInterface|CreateWidget :Class "/Game/Nooro/Ideas/WBP_NooroIdeas.WBP_NooroIdeas_C" :OwningPlayer pc0))
  (Variables|Default|SetPanel panel)
  (UserInterface|Viewport|AddtoViewport :self panel)
  (Widget|SetVisibility :self panel :InVisibility "Collapsed")
  (bind wa (Actor|GetActorOfClass :ActorClass "/Game/Nooro/Blueprints/BP_NooroWalk.BP_NooroWalk_C"))
  (bind comp (Actor|GetComponentbyClass :self wa :ComponentClass "/Script/Engine.SplineComponent"))
  (bind sp (Utilities|Casting|CastToSplineComponent :Object comp)
    (:then
      (Variables|Default|SetWalk sp)
      (bind mv (Pawn|GetMovementComponent))
      (bind fm (Utilities|Casting|CastToFloatingPawnMovement :Object mv)
        (:then
          (Class|FloatingPawnMovement|SetMaxSpeed :self fm :MaxSpeed 6000.0)
          (Class|FloatingPawnMovement|SetAcceleration :self fm :Acceleration 8000.0))
        (:CastFailed)))
    (:CastFailed
      (Development|PrintString "Nooro: no BP_NooroWalk spline in the level"))))

(event EventTick (DeltaSeconds)
  (bind pc (Game|GetPlayerController :PlayerIndex 0))
  (bind walk (Variables|Default|GetWalk))
  (if (Game|Player|WasInputKeyJustPressed :self pc :Key "I")
    (Variables|Default|SetPanelOpen (not (Variables|Default|GetPanelOpen)))
    (Class|PlayerController|SetShowMouseCursor :self pc :bShowMouseCursor (Variables|Default|GetPanelOpen))
    (if (Variables|Default|GetPanelOpen)
      (Widget|SetVisibility :self (Variables|Default|GetPanel) :InVisibility "Visible")
      (Input|SetInputModeGameAndUI :PlayerController pc)
      (else
        (Widget|SetVisibility :self (Variables|Default|GetPanel) :InVisibility "Collapsed")
        (Input|SetInputModeGameOnly :PlayerController pc))))
  (if (Game|Player|WasInputKeyJustPressed :self pc :Key "F")
    (Variables|Default|SetFlying (not (Variables|Default|GetFlying)))
    (if (not (Variables|Default|GetFlying))
      (bind here (Transformation|GetActorLocation))
      (bind k (Spline|FindInputKeyClosesttoWorldLocation :self walk :WorldLocation here))
      (Variables|Default|SetDist (Spline|GetDistanceAlongSplineatSplineInputKey :self walk :InKey k))))
  (if (not (Variables|Default|GetFlying))
    (bind len (Spline|GetSplineLength :self walk))
    (bind d (Math|Float|%(Float) (+ (Variables|Default|GetDist) (* DeltaSeconds (Variables|Default|GetSpeed))) len))
    (Variables|Default|SetDist d)
    (bind tr (Spline|GetTransformatDistanceAlongSpline :self walk :Distance d :CoordinateSpace "World"))
    (bind rot (.rotation tr))
    (Transformation|SetActorLocationAndRotation :NewLocation (.location tr) :NewRotation rot)
    (Pawn|SetControlRotation :self pc :NewRotation rot)))
'''

def clear(graph):
    for n in BT.find_nodes(graph):
        try:
            node = n.get_editor_property("node") if hasattr(n, "get_editor_property") else n
            BT.delete_node(node)
        except Exception:
            pass

def main():
    r = {}
    wbp = unreal.load_asset("/Game/Nooro/Ideas/WBP_NooroIdeas")
    g = BT.get_graph(wbp, "EventGraph"); clear(g)
    BT.write_graph_dsl(g, widget_dsl())
    unreal.EditorAssetLibrary.save_loaded_asset(wbp)

    trav = unreal.load_asset("/Game/Nooro/Blueprints/BP_NooroTraveller")
    g = BT.get_graph(trav, "EventGraph"); clear(g)
    names = [str(v) for v in BT.list_variables(trav)]
    # step5b deletes and recreates WBP_NooroIdeas, which leaves an existing Panel variable typed to the old,
    # deleted class ("Could not connect pin ReturnValue to Panel"): re-add it with the current class every run.
    if any("PanelOpen" not in n and "Panel" in n for n in names):
        BT.remove_variable(trav, "Panel")
    BT.add_object_variable(trav, "Panel", wbp.generated_class())
    if not any("PanelOpen" in n for n in names):
        BT.add_variable(trav, "PanelOpen", "bool")
    try:
        BT.compile_blueprint(trav)  # may complain about half-cleared nodes; write_graph_dsl compiles again below
    except Exception:
        pass
    BT.write_graph_dsl(g, TRAVELLER_DSL)
    unreal.EditorAssetLibrary.save_loaded_asset(trav)
    r["traveller"] = BT.read_graph_dsl(g)[:600]
    r["widget_nodes"] = len(BT.find_nodes(BT.get_graph(wbp, "EventGraph")))
    return r
run("step5c_logic", main)
