import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal, inspect
from nooro_common import run
LEVEL = "/Game/Nooro/Maps/Nooro_Dunes"
def main():
    r = {}
    r["saved_dirty"] = unreal.EditorLoadingAndSavingUtils.save_dirty_packages(False, True)
    les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    r["new_level_doc"] = les.new_level.__doc__[:400]
    if unreal.EditorAssetLibrary.does_asset_exist(LEVEL):
        r["loaded"] = les.load_level(LEVEL)
    else:
        try:
            r["created"] = les.new_level(LEVEL, False)
        except TypeError:
            r["created"] = les.new_level(LEVEL)
    r["level"] = unreal.EditorLevelLibrary.get_editor_world().get_path_name()
    return r
run("step1_level", main)
