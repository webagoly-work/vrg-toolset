# The look pass (2026-12-09): the sun is felt, not seen; distant dunes fade into the horizon colour.
# py step7_look.py [key=value ...] : the defaults below, any key overridden (e.g. fog_density=0.03 fog_color=.3,.29,.36).
# Runs on the editor level (stop PIE first); save with step6_save.py.
import sys, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run

V = {
    # The sun: no disc in the sky (the Founder: there is no Sun in that sense, only its light), but its light and its glow on the horizon stay.
    "sun_disk_scale": 0.0,           # DirectionalLight AtmosphereSunDiskColorScale (1 = physical; even 0.003 left a white dot)
    "mie_scattering_scale": 0.004,   # the glow around where the sun is (was 0.006)
    "mie_anisotropy": 0.75,          # wider and softer glow (was 0.85)
    # Aerial perspective: the sky's own haze over distant terrain, in the sky's colours.
    "aerial_perspective_scale": 6.0, # SkyAtmosphere AerialPespectiveViewDistanceScale (1 = Earth air)
    # Height fog: a low haze that lies in the troughs, coloured like the horizon, coral toward the sun.
    "fog_density": 0.035,
    "fog_height_falloff": 0.12,       # low enough to reach the ridges (up to ~35 m)
    "fog_start": 200.0,              # cm
    "fog_color": [0.30, 0.29, 0.36], # pale lilac-grey of the horizon (was night ink 0.07, 0.08, 0.115)
    "fog_dir_color": [0.55, 0.30, 0.20],
    "fog_dir_exponent": 10.0,
    "fog_max_opacity": 0.85,
}
for a in sys.argv[1:]:                     # key=value, colours as r,g,b (the editor's py command mangles JSON)
    k, v = a.split("=", 1)
    V[k] = [float(x) for x in v.split(",")] if "," in v else float(v)

eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
def one(label):
    return next(a for a in eas.get_all_level_actors() if a.get_actor_label() == label)
def lc(c): return unreal.LinearColor(c[0], c[1], c[2], 1.0)

def main():
    sun = one("Sun").light_component
    sun.set_editor_property("atmosphere_sun_disk_color_scale", unreal.LinearColor(V["sun_disk_scale"], V["sun_disk_scale"], V["sun_disk_scale"], 1))
    sky = one("SkyAtmosphere").get_component_by_class(unreal.SkyAtmosphereComponent)
    sky.set_editor_property("mie_scattering_scale", V["mie_scattering_scale"])
    sky.set_editor_property("mie_anisotropy", V["mie_anisotropy"])
    sky.set_editor_property("aerial_pespective_view_distance_scale", V["aerial_perspective_scale"])
    fc = one("HeightFog").component
    fc.set_editor_property("fog_density", V["fog_density"])
    fc.set_editor_property("fog_height_falloff", V["fog_height_falloff"])
    fc.set_editor_property("start_distance", V["fog_start"])
    fc.set_editor_property("fog_inscattering_luminance", lc(V["fog_color"]))
    fc.set_editor_property("directional_inscattering_luminance", lc(V["fog_dir_color"]))
    fc.set_editor_property("directional_inscattering_exponent", V["fog_dir_exponent"])
    fc.set_editor_property("fog_max_opacity", V["fog_max_opacity"])
    return V
run("step7_look", main)
