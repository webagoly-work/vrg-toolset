import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal, json
from nooro_common import run
J = json.load(open("C:/Nooro-UE/Nooro/Import/nooro-dunes-4033.json"))
eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)

def find(cls, label=None):
    return [a for a in eas.get_all_level_actors() if isinstance(a, cls) and (label is None or a.get_actor_label() == label)]

def spawn(cls, label, loc=unreal.Vector(0, 0, 0), rot=unreal.Rotator(0, 0, 0)):
    ex = find(cls, label)
    if ex: return ex[0]
    a = eas.spawn_actor_from_class(cls, loc, rot)
    a.set_actor_label(label)
    a.set_folder_path("Nooro/Environment")
    return a

def lc(r, g, b, a=1.0): return unreal.LinearColor(r, g, b, a)

def main():
    r = {}
    ls = find(unreal.Landscape)
    r["landscapes"] = len(ls)
    if ls:
        L = ls[0]
        L.set_actor_label("Nooro_Dunes_Landscape")
        loc = J["import"]["location_cm"]; sc = J["import"]["scale"]
        r["landscape_loc_before"] = str(L.get_actor_location())
        L.set_actor_location(unreal.Vector(*loc), False, False)
        L.set_actor_scale3d(unreal.Vector(*sc))
        o, e = L.get_actor_bounds(False)
        r["landscape_bounds_m"] = [round(v / 100, 1) for v in (o.x - e.x, o.x + e.x, o.y - e.y, o.y + e.y, o.z - e.z, o.z + e.z)]

    # The low sun: WebGL L = (-.3289,.0940,-.9397) -> pitch -5.4, yaw 160.7 (light travels away from the sun)
    sun = spawn(unreal.DirectionalLight, "Sun", rot=unreal.Rotator(roll=0, pitch=-5.4, yaw=160.7))
    sun.set_actor_rotation(unreal.Rotator(roll=0, pitch=-5.4, yaw=160.7), False)
    sc_ = sun.light_component
    sc_.set_editor_property("atmosphere_sun_light", True)
    sc_.set_editor_property("intensity", 8.0)
    sc_.set_editor_property("light_color", unreal.Color(255, 222, 196, 255))
    sc_.set_editor_property("mobility", unreal.ComponentMobility.MOVABLE)

    sky = spawn(unreal.SkyAtmosphere, "SkyAtmosphere")
    skc = sky.get_component_by_class(unreal.SkyAtmosphereComponent)
    # deeper blue overhead, a touch more haze for the coral band at the horizon
    skc.set_editor_property("rayleigh_scattering", lc(0.150, 0.330, 0.700))
    skc.set_editor_property("mie_scattering_scale", 0.006)
    skc.set_editor_property("mie_anisotropy", 0.85)
    skc.set_editor_property("multi_scattering_factor", 0.8)

    sl = spawn(unreal.SkyLight, "SkyLight")
    slc = sl.light_component
    slc.set_editor_property("mobility", unreal.ComponentMobility.MOVABLE)
    slc.set_editor_property("real_time_capture", True)
    slc.set_editor_property("intensity", 1.0)

    fog = spawn(unreal.ExponentialHeightFog, "HeightFog", loc=unreal.Vector(0, 0, -500))
    fc = fog.component
    fc.set_editor_property("fog_density", 0.012)
    fc.set_editor_property("fog_height_falloff", 0.08)
    fc.set_editor_property("fog_inscattering_luminance", lc(0.070, 0.080, 0.115))      # night ink blue
    fc.set_editor_property("directional_inscattering_luminance", lc(1.0, 0.52, 0.34))  # horizon coral
    fc.set_editor_property("directional_inscattering_exponent", 6.0)
    fc.set_editor_property("start_distance", 3000.0)
    fc.set_editor_property("enable_volumetric_fog", False)

    ppv = spawn(unreal.PostProcessVolume, "Nooro_PostProcess")
    ppv.set_editor_property("unbound", True)
    s = ppv.settings
    s.set_editor_property("override_auto_exposure_method", True)
    s.set_editor_property("auto_exposure_method", unreal.AutoExposureMethod.AEM_MANUAL)
    s.set_editor_property("override_auto_exposure_bias", True)
    s.set_editor_property("auto_exposure_bias", 1.0)
    s.set_editor_property("override_auto_exposure_apply_physical_camera_exposure", True)
    s.set_editor_property("auto_exposure_apply_physical_camera_exposure", False)
    ppv.set_editor_property("settings", s)

    r["actors"] = sorted(a.get_actor_label() for a in eas.get_all_level_actors())
    return r
run("step2_env", main)
