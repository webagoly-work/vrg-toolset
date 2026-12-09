# py view.py <x_m> <y_m> <height_above_ground_m> <yaw> <pitch> : place the editor camera over the dunes
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
a = [float(v) for v in sys.argv[1:6]] if len(sys.argv) >= 6 else [1550, -18.2, 1.7, 0, -2]
def main():
    x, y, h, yaw, pitch = a
    w = unreal.EditorLevelLibrary.get_editor_world()
    hit = unreal.SystemLibrary.line_trace_single(w, unreal.Vector(x*100, y*100, 100000), unreal.Vector(x*100, y*100, -100000),
                                                 unreal.TraceTypeQuery.TRACE_TYPE_QUERY1, False, [], unreal.DrawDebugTrace.NONE, True)
    gz = hit.to_tuple()[4].z if hit and hit.to_tuple()[0] else 0.0
    loc = unreal.Vector(x*100, y*100, gz + h*100)
    unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).set_level_viewport_camera_info(loc, unreal.Rotator(roll=0, pitch=pitch, yaw=yaw))
    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).editor_set_game_view(True)
    return {"ground_z_m": gz/100, "cam": str(loc)}
run("view", main)
