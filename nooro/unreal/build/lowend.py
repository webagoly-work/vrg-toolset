# Apply SETUP.md's low-end settings to the running editor (the project config holds the same values for the next start).
import unreal
for c in ["scalability 1", "r.DynamicGlobalIlluminationMethod 0", "r.ReflectionMethod 2", "r.Shadow.Virtual.Enable 0",
          "r.Nanite 0", "r.AntiAliasingMethod 2", "r.RayTracing.Enable 0", "showflag.landscape 1"]:
    unreal.SystemLibrary.execute_console_command(None, c)
