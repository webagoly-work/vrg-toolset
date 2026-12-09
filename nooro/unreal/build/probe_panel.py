# py probe_panel.py set|read : in PIE, set the Dream entry slider to 0.3 and its switch off, or read the NooroIdeas values
import sys, json, unreal
w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()
p = unreal.GameplayStatics.get_player_pawn(w, 0)
panel = p.get_editor_property("Panel")
f = "C:/Nooro-UE/Nooro/Saved/nooro_build/probe_panel.json"
if sys.argv[1] == "set":
    panel.get_editor_property("Op_dream").set_value(0.3)
    panel.get_editor_property("On_dream").set_is_checked(False)
    json.dump({"set": True}, open(f, "w"))
else:
    mpc = unreal.load_asset("/Game/Nooro/Ideas/NooroIdeas")
    g = lambda n: next(getattr(unreal, n) for n in ("KismetMaterialLibrary", "MaterialLibrary", "KismetMaterialParameterCollectionLibrary") if hasattr(unreal, n)).get_scalar_parameter_value(w, mpc, n)
    json.dump({"dream_Opacity": round(g("dream_Opacity"), 3), "dream_On": g("dream_On"), "wisps_On": g("wisps_On")}, open(f, "w"))
