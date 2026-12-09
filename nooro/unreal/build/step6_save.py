import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    ok_level = les.save_current_level()
    ok_all = unreal.EditorLoadingAndSavingUtils.save_dirty_packages(True, True)
    return {"level_saved": ok_level, "dirty_saved": ok_all}
run("step6_save", main)
