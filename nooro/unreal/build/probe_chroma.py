# py probe_chroma.py <site label> <age s> : set a chroma site (and its pillar) so its event is <age> seconds old now,
# and print a view.py line from the nearest point of the walk looking at it
import sys, math, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    label, age = sys.argv[1], float(sys.argv[2])
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    acts = {str(a.get_actor_label()): a for a in eas.get_all_level_actors()}
    if label not in acts:
        return {"sites": sorted(k for k, a in acts.items() if str(a.get_folder_path()).startswith("Nooro/Chroma"))}
    site = acts[label]; c = site.static_mesh_component
    w = unreal.EditorLevelLibrary.get_editor_world()
    T = unreal.GameplayStatics.get_time_seconds(w)
    K, seed = c.get_editor_property("custom_primitive_data").get_editor_property("data")[0:2]
    fr = lambda x: x - math.floor(x)
    dur = 70. if K < 1.5 else 60. if K < 2.5 else 45. if K < 3.5 else 95.
    P = dur + 60. + (50. + 60. * fr(seed * 7.3) if K < 1.5 else 110. + 110. * fr(seed * 7.3))
    phase = (age - T) % P
    def setp(comp):
        d = list(comp.get_editor_property("custom_primitive_data").get_editor_property("data")); d[2] = phase
        cpd = unreal.CustomPrimitiveData(); cpd.set_editor_property("data", d); comp.set_editor_property("custom_primitive_data", cpd)
        comp.set_custom_primitive_data_float(2, phase)
    setp(c)
    pil = None
    if "_" in label and K > 1.5:
        pil = acts.get("AP_" + label.split("_")[-1])
        if pil: setp(pil.static_mesh_component)
    L = site.get_actor_location(); X, Y = L.x / 100, L.y / 100
    walk = json.load(open("C:/Nooro-UE/Nooro/Import/nooro-dunes-4033.json"))["walk_ueXY_m"]
    wx, wy = min(walk, key=lambda p: math.hypot(p[0] - X, p[1] - Y))
    d = math.hypot(X - wx, Y - wy)
    if d < 150:  # stand back a little
        k = 150 / max(d, 1); wx, wy = X + (wx - X) * k, Y + (wy - Y) * k
    yaw = math.degrees(math.atan2(Y - wy, X - wx))
    return {"site": label, "kind": K, "time": T, "phase": phase, "period": P, "pillar": pil.get_actor_label() if pil else None,
            "view": f"{wx:.0f} {wy:.0f} 25 {yaw:.1f} 12", "site_m": [round(X), round(Y)]}
run("probe_chroma", main)
