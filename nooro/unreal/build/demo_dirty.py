# list unsaved packages (read-only)
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    L = unreal.EditorLoadingAndSavingUtils
    return {"maps": [p.get_name() for p in L.get_dirty_map_packages()], "content": [p.get_name() for p in L.get_dirty_content_packages()]}
run("demo_dirty", main)
