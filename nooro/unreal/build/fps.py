# py fps.py <preset> : apply a render preset (console variables) in the PIE world, record the engine FPS chart
# for 15 s after a 4 s warm-up, and write the summary to Saved/nooro_build/fps_<preset>.json.
# Before measuring, turn off EditorPerformanceSettings.bThrottleCPUWhenNotForeground (else the editor idles at 8 fps).
import sys, json, time, glob, os, re; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
OUT = "C:/Nooro-UE/Nooro/Saved/nooro_build"
COMMON = ["t.MaxFPS 0", "r.VSync 0", "scalability 1", "r.AntiAliasingMethod 2"]
PRESETS = {
  # diagnostic: low_nort with the Landscape not drawn
  "nolandscape": ["r.DynamicGlobalIlluminationMethod 0", "r.ReflectionMethod 2", "r.Shadow.Virtual.Enable 0", "r.Nanite 0",
                  "r.RayTracing.Enable 0", "showflag.landscape 0"],
  # SETUP.md low-end: no Lumen, screen-space reflections, regular shadow maps, Nanite off, TAA, scalability Medium
  "low":     ["r.DynamicGlobalIlluminationMethod 0", "r.ReflectionMethod 2", "r.Shadow.Virtual.Enable 0", "r.Nanite 0"],
  # low-end plus hardware ray tracing off at runtime (the project config still has r.RayTracing=True)
  "low_nort": ["r.DynamicGlobalIlluminationMethod 0", "r.ReflectionMethod 2", "r.Shadow.Virtual.Enable 0", "r.Nanite 0",
               "r.RayTracing.Enable 0"],
  # Lumen GI + reflections (software tracing), virtual shadow maps, Nanite on
  "lumen":   ["r.DynamicGlobalIlluminationMethod 1", "r.ReflectionMethod 1", "r.Shadow.Virtual.Enable 1", "r.Nanite 1",
              "r.RayTracing.Enable 0"],
  # the same with hardware ray tracing on (Lumen uses it when r.Lumen.HardwareRayTracing=1)
  "lumen_hwrt": ["r.DynamicGlobalIlluminationMethod 1", "r.ReflectionMethod 1", "r.Shadow.Virtual.Enable 1", "r.Nanite 1",
                 "r.RayTracing.Enable 1"],
}
preset = sys.argv[1] if len(sys.argv) > 1 else "low"
w = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()
unreal.SystemLibrary.execute_console_command(w, "showflag.landscape 1")
for c in COMMON + PRESETS[preset]:
    unreal.SystemLibrary.execute_console_command(w, c)
state = {"t0": time.time(), "started": False, "handle": None}
def tick(dt):
    el = time.time() - state["t0"]
    if el > 4.0 and not state["started"]:
        unreal.SystemLibrary.execute_console_command(w, "startfpschart"); state["started"] = True
    if el > 19.0:
        unreal.unregister_slate_post_tick_callback(state["handle"])
        unreal.SystemLibrary.execute_console_command(w, "stopfpschart")
        logs = sorted(glob.glob("C:/Nooro-UE/Nooro/Saved/Profiling/FPSChartStats/*/*-FPS-WindowsEditor.log"), key=os.path.getmtime)
        txt = open(logs[-1], encoding="utf-8", errors="ignore").read() if logs else ""
        def num(pat):
            m = re.search(pat, txt); return float(m.group(1)) if m else None
        res = {"format": "nooro-fps", "version": 1, "preset": preset, "cvars": COMMON + PRESETS[preset],
               "avg_fps": num(r"for a ([\d.]+) FPS average"), "gpu_ms": num(r"Average GPU frametime: ([\d.]+)"),
               "render_thread_ms": num(r"Average RenderThread frametime: ([\d.]+)"),
               "game_thread_ms": num(r"Average GameThread frametime: ([\d.]+)"),
               "chart_log": logs[-1] if logs else None, "measured": time.strftime("%Y-%m-%d %H:%M:%S")}
        json.dump(res, open(f"{OUT}/fps_{preset}.json", "w"), indent=1)
state["handle"] = unreal.register_slate_post_tick_callback(tick)
