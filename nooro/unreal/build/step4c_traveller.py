# The traveller: drifts along walk_ueXY_m (as a spline) and flies free on F (DefaultPawn movement: WASD/QE + mouse).
import sys, json, math; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
from editor_toolset.toolsets.blueprint import BlueprintTools as BT
F = "/Game/Nooro/Blueprints"
J = json.load(open("C:/Nooro-UE/Nooro/Import/nooro-dunes-4033.json"))
EYE_M, STEP_M = 1.7, 5.0
eal = unreal.EditorAssetLibrary

def fresh(name, parent):
    p = f"{F}/{name}"
    if eal.does_asset_exist(p):
        eal.delete_asset(p)
    return BT.create(F, name, parent.static_class())

def ground_z(w, x, y):
    hit = unreal.SystemLibrary.line_trace_single(w, unreal.Vector(x, y, 100000), unreal.Vector(x, y, -100000),
          unreal.TraceTypeQuery.TRACE_TYPE_QUERY1, False, [], unreal.DrawDebugTrace.NONE, True)
    t = hit.to_tuple()
    return t[4].z if t[0] else 0.0

def walk_points(w):
    pts = [(p[0] * 100, p[1] * 100) for p in J["walk_ueXY_m"]]
    dense = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / (STEP_M * 100)))
        for i in range(n):
            dense.append((x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n))
    dense.append(pts[-1])
    g = [ground_z(w, x, y) for x, y in dense]
    k = 4  # smooth the eye line over ~45 m, but never closer than 1.2 m to the sand
    out = []
    for i, (x, y) in enumerate(dense):
        win = g[max(0, i - k): i + k + 1]
        z = max(sum(win) / len(win) + EYE_M * 100, g[i] + 120)
        out.append(unreal.Vector(x, y, z))
    return out

TRAVELLER_DSL = r'''
(event EventBeginPlay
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

def main():
    r = {}
    w = unreal.EditorLevelLibrary.get_editor_world()
    sds = unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem)
    lib = unreal.SubobjectDataBlueprintFunctionLibrary

    # 1. BP_NooroWalk: an Actor whose spline template holds the walk (actor placed at the origin, so local = world)
    walk = fresh("BP_NooroWalk", unreal.Actor)
    root = sds.k2_gather_subobject_data_for_blueprint(walk)[0]
    h, why = sds.add_new_subobject(unreal.AddNewSubobjectParams(parent_handle=root, new_class=unreal.SplineComponent, blueprint_context=walk))
    sds.rename_subobject(h, "Walk")
    spl = lib.get_object(lib.get_data(h))
    pts = walk_points(w)
    spl.set_spline_points(pts, unreal.SplineCoordinateSpace.LOCAL, True)
    BT.compile_blueprint(walk)
    r["walk_points"] = len(pts)
    r["walk_len_m"] = round(spl.get_spline_length() / 100, 1)

    # 2. BP_NooroTraveller: DefaultPawn (free flight built in) that rides the spline unless flying
    trav = fresh("BP_NooroTraveller", unreal.DefaultPawn)
    BT.add_object_variable(trav, "Walk", unreal.SplineComponent.static_class())
    BT.add_variable(trav, "Dist", "float")
    BT.add_variable(trav, "Flying", "bool")
    BT.add_variable(trav, "Speed", "float")
    BT.set_variable_instance_editable(trav, "Speed", True)
    BT.compile_blueprint(trav)
    unreal.get_default_object(trav.generated_class()).set_editor_property("Speed", 140.0)  # cm/s: a slow drift
    BT.write_graph_dsl(BT.get_graph(trav, "EventGraph"), TRAVELLER_DSL)

    # 3. GameMode that spawns the traveller; set as this level's override
    gm = fresh("BP_NooroGameMode", unreal.GameModeBase)
    BT.compile_blueprint(gm)
    unreal.get_default_object(gm.generated_class()).set_editor_property("default_pawn_class", trav.generated_class())
    BT.compile_blueprint(gm)
    for a in (walk, trav, gm):
        eal.save_loaded_asset(a)
    w.get_world_settings().set_editor_property("default_game_mode", gm.generated_class())

    # 4. Place the walk actor at the origin and a PlayerStart at the walk's start
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    for a in eas.get_all_level_actors():
        if a.get_actor_label() in ("NooroWalk", "NooroStart"):
            eas.destroy_actor(a)
    wa = eas.spawn_actor_from_class(walk.generated_class(), unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    wa.set_actor_label("NooroWalk"); wa.set_folder_path("Nooro/Traveller")
    ps = eas.spawn_actor_from_class(unreal.PlayerStart, pts[0], unreal.Rotator(0, 0, 0))
    ps.set_actor_label("NooroStart"); ps.set_folder_path("Nooro/Traveller")
    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).save_current_level()
    r["traveller_graph"] = BT.read_graph_dsl(BT.get_graph(trav, "EventGraph"))[:3000]
    return r
run("step4c_traveller", main)
