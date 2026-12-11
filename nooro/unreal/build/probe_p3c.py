# py probe_p3c.py <site label> <age s> [distance m] [eye height m] : set a scene or ghost site so its cycle is <age>
# seconds in now, and print a view.py line looking at it from the walk's side (an unknown label lists the sites)
import sys, math, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run, OUT
fr = lambda x: x - math.floor(x)
def main():
    label, age = sys.argv[1], float(sys.argv[2])
    dist = float(sys.argv[3]) if len(sys.argv) > 3 else 22.; eye = float(sys.argv[4]) if len(sys.argv) > 4 else 2.5
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    acts = {str(a.get_actor_label()): a for a in eas.get_all_level_actors()}
    if label not in acts:
        return {"sites": sorted(k for k, a in acts.items() if str(a.get_folder_path()).startswith("Nooro/Scenes"))}
    site = acts[label]; c = site.static_mesh_component
    d = list(c.get_editor_property("custom_primitive_data").get_editor_property("data"))
    T = unreal.GameplayStatics.get_time_seconds(unreal.EditorLevelLibrary.get_editor_world())
    if label.startswith("Scene"):
        tab = json.load(open(f"{OUT}/p3c_tables.json"))["scenes"][int(d[0])]
        P = max(tab["end"]) + 60. + 80. * fr(d[2] * 7.3); ip = 3
    else:
        P = 80. + 40. * fr(d[1] * 7.3); ip = 2
    d[ip] = (age - T) % P
    cpd = unreal.CustomPrimitiveData(); cpd.set_editor_property("data", d); c.set_editor_property("custom_primitive_data", cpd)
    c.set_custom_primitive_data_float(ip, d[ip])
    L = site.get_actor_location(); X, Y = L.x / 100, L.y / 100
    walk = json.load(open("C:/Nooro-UE/Nooro/Import/nooro-dunes-4033.json"))["walk_ueXY_m"]
    wx, wy = min(walk, key=lambda p: math.hypot(p[0] - X, p[1] - Y))
    k = dist / max(math.hypot(wx - X, wy - Y), 1); vx, vy = X + (wx - X) * k, Y + (wy - Y) * k
    yaw = math.degrees(math.atan2(Y - vy, X - vx))
    return {"site": label, "data": d, "time": T, "period": P, "view": f"{vx:.1f} {vy:.1f} {eye} {yaw:.1f} -4", "site_m": [round(X, 1), round(Y, 1)]}
run("probe_p3c", main)
