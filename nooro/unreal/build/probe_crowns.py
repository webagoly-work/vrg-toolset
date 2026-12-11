# py probe_crowns.py : in PIE, record the first crowns' yaw and time (appended), to see that they turn
import json, time, unreal
w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()
f = "C:/Nooro-UE/Nooro/Saved/nooro_build/probe_crowns.json"
rec = {"t": round(time.time(), 2), "world": str(w.get_name()) if w else None, "crowns": []}
if w:
    cs = [a for a in unreal.GameplayStatics.get_all_actors_of_class(w, unreal.Actor) if a.get_actor_label().startswith("APCrown")] \
         if hasattr(unreal.Actor, "get_actor_label") else []
    for a in sorted(cs, key=lambda a: a.get_name())[:3]:
        rec["crowns"].append({"name": a.get_name(), "yaw": round(a.get_actor_rotation().yaw, 2)})
    rec["count"] = len(cs)
try: hist = json.load(open(f))
except Exception: hist = []
hist.append(rec); json.dump(hist[-6:], open(f, "w"), indent=1)
