# Shared helper for Nooro build scripts run from the editor console: py "C:/Nooro-UE/Nooro/Scripts/<name>.py"
import unreal, json, traceback, os
OUT = "C:/Nooro-UE/Nooro/Saved/nooro_build"
os.makedirs(OUT, exist_ok=True)
def run(name, fn):
    res = {"format": "nooro-build-result", "version": 1, "step": name}
    try:
        res["result"] = fn()
        res["ok"] = True
    except Exception:
        res["ok"] = False
        res["error"] = traceback.format_exc()
    with open(f"{OUT}/{name}.json", "w") as f:
        json.dump(res, f, indent=1, default=str)
