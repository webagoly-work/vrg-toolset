# Apply the Lumen settings to the running editor (Config/DefaultEngine.ini holds the same values for the next start).
import unreal
for c in ["r.DynamicGlobalIlluminationMethod 1", "r.ReflectionMethod 1", "r.Shadow.Virtual.Enable 1", "r.Nanite 1"]:
    unreal.SystemLibrary.execute_console_command(None, c)
