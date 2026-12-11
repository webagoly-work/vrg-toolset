# py probe_panel.py set|read [id] : in PIE, set the <id> entry's slider to 0.3 and its switch off (default id dream),
# or read <id>_On / <id>_Opacity from NooroIdeas plus wisps_On (an untouched idea) and how many ideas the panel holds
import sys, json, unreal
IDS = [i["id"] for i in json.load(open("C:/Nooro-UE/Nooro/Scripts/nooro-ideas.json"))["ideas"]]
d = sys.argv[2] if len(sys.argv) > 2 else "dream"
w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()
p = unreal.GameplayStatics.get_player_pawn(w, 0)
panel = p.get_editor_property("Panel")
f = "C:/Nooro-UE/Nooro/Saved/nooro_build/probe_panel.json"
if sys.argv[1] == "set":
    panel.get_editor_property(f"Op_{d}").set_value(0.3)
    panel.get_editor_property(f"On_{d}").set_is_checked(False)
    json.dump({"set": d}, open(f, "w"))
else:
    mpc = unreal.load_asset("/Game/Nooro/Ideas/NooroIdeas")
    lib = next(getattr(unreal, n) for n in ("KismetMaterialLibrary", "MaterialLibrary", "KismetMaterialParameterCollectionLibrary") if hasattr(unreal, n))
    g = lambda n: lib.get_scalar_parameter_value(w, mpc, n)
    have = []
    for i in IDS:
        try:
            if panel.get_editor_property(f"Op_{i}") and panel.get_editor_property(f"On_{i}"):
                have.append(i)
        except Exception:
            pass
    json.dump({"id": d, f"{d}_Opacity": round(g(f"{d}_Opacity"), 3), f"{d}_On": g(f"{d}_On"), "wisps_On": g("wisps_On"),
               "panel_ideas": len(have), "missing": [i for i in IDS if i not in have]}, open(f, "w"))
