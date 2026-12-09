# Record the traveller's Flying / PanelOpen flags and position (PIE), appended to Saved/nooro_build/probe_keys.json
import json, time, unreal
w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()
p = unreal.GameplayStatics.get_player_pawn(w, 0) if w else None
rec = {"t": round(time.time(), 1)}
if p:
    rec["loc_m"] = [round(v / 100, 2) for v in p.get_actor_location().to_tuple()]
    for k in ("Flying", "PanelOpen"):
        try: rec[k] = p.get_editor_property(k)
        except Exception as e: rec[k] = repr(e)[:120]
    panel = None
    try: panel = p.get_editor_property("Panel")
    except Exception: pass
    rec["panel_visibility"] = str(panel.get_visibility()) if panel else None
f = "C:/Nooro-UE/Nooro/Saved/nooro_build/probe_keys.json"
try: hist = json.load(open(f))
except Exception: hist = []
hist.append(rec); json.dump(hist[-10:], open(f, "w"), indent=1)
