# POV demo: build /Game/Demo/LS_POV_Demo, a ~90 s first-person walkthrough at eye height (1.7 m) through four parts
# of the walk, each with its own CineCamera, joined by short fades:
#   0-20 s   Scene_00 kitchen (imagined)     whole at game time 0, comes apart in colour, gone by ~19.5 s
#   22-42 s  Scene_01 doorway (remembered)   live at game time 29..57 s
#   44-66 s  Scene_03 boat (remembered)      live at game time 47..73 s
#   68-90 s  Scene_05 kitchen (remembered)   live at game time 70..101 s; the demo ends holding on it
# The scenes run on world time (material Time + each site's phase), so the timing above holds when the sequence starts
# with the level (BP_POV_GameMode plays it on BeginPlay). Read-only for the level: only /Game/Demo is written.
import sys, math, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run

DST = "/Game/Demo"
FPS = 30
EYE = 170.0          # cm above the sand
SPEED = 135.0        # cm/s, walking pace
V = unreal.Vector
eal = unreal.EditorAssetLibrary

def world():
    return unreal.EditorLevelLibrary.get_editor_world()

def ground(x, y):
    hits = unreal.SystemLibrary.line_trace_multi(world(), V(x, y, 100000), V(x, y, -100000),
           unreal.TraceTypeQuery.TRACE_TYPE_QUERY1, False, [], unreal.DrawDebugTrace.NONE, True)
    for h in hits or []:
        t = h.to_tuple()
        a = t[9] if len(t) > 9 else None
        if a is not None and "Landscape" in a.get_class().get_name():
            return t[4].z
    return None

def lerp(a, b, k): return a + (b - a) * k
def sstep(k): k = max(0.0, min(1.0, k)); return k * k * (3 - 2 * k)

def actors():
    eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    return {str(a.get_actor_label()): a for a in eas.get_all_level_actors()}

def walk_pts(acts):
    sp = acts["NooroWalk"].get_component_by_class(unreal.SplineComponent)
    return sp

def at_dist(sp, d):
    return sp.get_location_at_distance_along_spline(d * 100, unreal.SplineCoordinateSpace.WORLD)

def abeam(sp, P):
    k = sp.find_input_key_closest_to_world_location(P)
    return sp.get_distance_along_spline_at_spline_input_key(k) / 100

# ---- a part: a walk A -> B, then standing; the head follows a list of looks --------------------------------------
class Part:
    def __init__(self, name, t0, t1, path, looks, bob=True):
        self.name, self.t0, self.t1, self.path, self.looks, self.bob = name, t0, t1, path, looks, bob

    def pos(self, t):
        """path: list of (x, y) cm; walked at SPEED from t0 with 1 s ease in and out, then held."""
        segs, total = [], 0.0
        for a, b in zip(self.path, self.path[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); segs.append((a, b, L)); total += L
        dur = total / SPEED + 1.0
        u = t - self.t0
        if u <= 0: s = 0.0
        elif u >= dur: s = total
        else:  # trapezoid speed profile: ramp 1 s in, 1 s out
            vmax = total / (dur - 1.0)
            if u < 1.0: s = 0.5 * vmax * u * u
            elif u > dur - 1.0: w = dur - u; s = total - 0.5 * vmax * w * w
            else: s = 0.5 * vmax + vmax * (u - 1.0)
        moving = 0.0 < u < dur
        for a, b, L in segs:
            if s <= L or (a, b, L) == segs[-1]:
                k = min(1.0, s / L if L else 1.0)
                return lerp(a[0], b[0], k), lerp(a[1], b[1], k), moving, dur
            s -= L

    def heading(self, t):
        x0, y0, _, _ = self.pos(t - 0.4); x1, y1, _, _ = self.pos(t + 0.4)
        if math.hypot(x1 - x0, y1 - y0) < 5:
            a, b = self.path[-2], self.path[-1]
            return math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        return math.degrees(math.atan2(y1 - y0, x1 - x0))

def unwrap(prev, a):
    while a - prev > 180: a -= 360
    while a - prev < -180: a += 360
    return a

def look_angles(part, t, look, eye):
    """look: ('ahead', dyaw, pitch) or ('at', (x, y, z), dyaw, dpitch)"""
    if look[0] == "ahead":
        return part.heading(t) + look[1], look[2]
    tx, ty, tz = look[1]
    yaw = math.degrees(math.atan2(ty - eye[1], tx - eye[0]))
    pitch = math.degrees(math.atan2(tz - eye[2], math.hypot(tx - eye[0], ty - eye[1])))
    return yaw + look[2], pitch + look[3]

def sample(part):
    """keys every 1/3 s: (t, x, y, z, yaw, pitch); the head eases between looks over each look's own turn time."""
    out, prev_yaw = [], None
    zs = []
    n = int(round((part.t1 - part.t0) * 3))
    for i in range(n + 1):
        t = part.t0 + i / 3.0
        x, y, moving, _ = part.pos(t)
        g = ground(x, y)
        if g is None: raise RuntimeError(f"{part.name}: no landscape under {x/100:.1f}, {y/100:.1f} m")
        zs.append(g)
        out.append([t, x, y, g, moving])
    # smooth the ground under the eye over ~1 s so dune ripples do not jolt the view; never closer than EYE - 15 cm
    res = []
    for i, (t, x, y, g, moving) in enumerate(out):
        win = zs[max(0, i - 2): i + 3]
        z = max(sum(win) / len(win), g - 15) + EYE
        if part.bob and moving:
            z += 2.2 * math.sin(2 * math.pi * 1.75 * (t - part.t0))
        eye = (x, y, z)
        # looks: list of (t_start, turn_seconds, look); blend from the previous look's angles
        ya, pa = None, None
        for j, (ts, turn, lk) in enumerate(part.looks):
            if t < ts: break
            y1, p1 = look_angles(part, t, lk, eye)
            if ya is None: ya, pa = y1, p1; continue
            k = sstep((t - ts) / turn)
            y1 = unwrap(ya, y1)
            ya, pa = lerp(ya, y1, k), lerp(pa, p1, k)
        if prev_yaw is not None: ya = unwrap(prev_yaw, ya)
        prev_yaw = ya
        res.append((t, x, y, z, ya, pa))
    return res

def check_clear(keys):
    """no wall between consecutive eye points (a sphere of 25 cm swept along the path)"""
    w, bad = world(), []
    for a, b in zip(keys, keys[1:]):
        h = unreal.SystemLibrary.sphere_trace_single(w, V(a[1], a[2], a[3]), V(b[1], b[2], b[3]), 25.0,
            unreal.TraceTypeQuery.TRACE_TYPE_QUERY1, False, [], unreal.DrawDebugTrace.NONE, True)
        t = h.to_tuple() if h else None
        if t and t[0]:
            act = t[9] if len(t) > 9 else None
            bad.append({"t": round(a[0], 2), "hit": act.get_actor_label() if act else "?"})
    return bad

def plan():
    acts = actors()
    sp = walk_pts(acts)
    def loc(label, dz=0.0):
        L = acts[label].get_actor_location(); g = ground(L.x, L.y) or 0.0
        return (L.x, L.y, g + dz * 100)   # dz in metres
    def xy(v): return (v.x, v.y)
    parts = []

    def sees(a, b):
        """True if the sand does not rise above the line a -> b (sampled every ~0.5 m, 25 cm clearance)"""
        n = max(4, int(math.dist(a[:2], b[:2]) / 50))
        for i in range(1, n):
            k = i / n; x, y, z = lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)
            g = ground(x, y)
            if g is not None and g + 25 > z: return False
        return True

    def viewpoint(P, W):
        """a standing place 9..17 m from the scene, on its walk side, that sees the scene whole and is not far below it"""
        base = math.atan2(W.y - P[1], W.x - P[0]); best = None
        for r in (900, 1100, 1300, 1500, 1700):
            for da in range(-75, 76, 15):
                a = base + math.radians(da)
                x, y = P[0] + r * math.cos(a), P[1] + r * math.sin(a)
                g = ground(x, y)
                if g is None: continue
                eye = (x, y, g + EYE)
                if not (sees(eye, (P[0], P[1], P[2] - 100)) and sees(eye, (P[0], P[1], P[2] + 150))): continue
                dz = (g - (P[2] - 200)) / 100   # metres above the scene's own sand
                score = abs(da) / 30 + max(0, -dz - 0.5) * 2 + max(0, dz - 3) * 0.5 + abs(r - 1200) / 400
                if best is None or score < best[0]: best = (score, (x, y), r, da, round(dz, 1))
        return best

    def scene_part(name, label, t0, t1, back=6.0, stop=12.0, last=False, opening=False):
        P = loc(label, 1.6)
        s = abeam(sp, V(P[0], P[1], 0))
        W = at_dist(sp, s)
        vp = viewpoint(P, W)
        if vp is None:
            dbg = []
            base = math.atan2(W.y - P[1], W.x - P[0])
            for r in (900, 1300, 1700):
                for da in (-60, 0, 60):
                    a = base + math.radians(da); x, y = P[0] + r * math.cos(a), P[1] + r * math.sin(a); g = ground(x, y)
                    prof = [round(((ground(lerp(x, P[0], k/8), lerp(y, P[1], k/8)) or -1e5) - (P[2] - 160)) / 100, 1) for k in range(9)]
                    dbg.append((r, da, prof))
            raise RuntimeError(f"{name}: no place with a clear view of {label}; sand above the scene's own, eye to scene: {dbg}")
        B = vp[1]
        A = xy(at_dist(sp, s - back))
        L = math.dist(A, B)
        if L > 1700:   # start on the line toward B so the walk stays ~13 s
            A = (B[0] + (A[0] - B[0]) * 1700 / L, B[1] + (A[1] - B[1]) * 1700 / L)
        p = Part(name, t0, t1, [A, B], [])
        p.view = {"r_m": vp[2] / 100, "angle": vp[3], "above_scene_m": vp[4]}
        walk_end = t0 + p.pos(t0)[3]
        looks = [
            (t0, 1.0, ("ahead", 0, -3)),
            (t0 + 2.5, 2.5, ("ahead", 25 if (s % 2) else -25, -2)),
            (t0 + 6.0, 3.0, ("at", P, 0, -2)),
            (walk_end + 0.5, 2.5, ("at", P, -9, 2)),
            (walk_end + 4.0, 2.5, ("at", P, 8, 0)),
        ]
        if opening:
            # walk in close from 17 m to 8 m (on the clear line found above), watch it come apart in colour,
            # and when it has sifted away turn up to the nearest tall pillar
            ux, uy = (B[0] - P[0]) / vp[2], (B[1] - P[1]) / vp[2]
            near = (P[0] + ux * 800, P[1] + uy * 800)
            gn = ground(*near)
            if gn is None or not sees((near[0], near[1], gn + EYE), (P[0], P[1], P[2])): near = B
            p.path = [(P[0] + ux * 1700, P[1] + uy * 1700), near]
            def looks_tall(a):   # the pillar that stands highest in view from the stopping place
                o, e = a.get_actor_bounds(False)
                return (o.z + e.z - gn) / max(math.dist((o.x, o.y), near), 1)
            gn = ground(*near) or P[2]
            pil = max((a for k, a in acts.items() if k.startswith("AP_")), key=looks_tall)
            o, e = pil.get_actor_bounds(False)
            top = (o.x, o.y, o.z + e.z * 0.2)
            p.view["pillar"] = [pil.get_actor_label(), round(math.dist((o.x, o.y), P[:2]) / 100)]
            looks = [
                (t0, 1.0, ("at", P, -3, -2)),
                (t0 + 5.0, 3.0, ("at", P, 4, 1)),
                (t0 + 9.5, 3.0, ("at", P, -3, 3)),
                (t0 + 15.0, 3.0, ("at", top, 0, 0)),
            ]
        elif last:
            looks.append((walk_end + 8.0, 3.0, ("at", P, 0, -1)))
        else:
            looks.append((t1 - 3.0, 2.5, ("at", P, 30 if (s % 2) else -30, 4)))
        p.looks = looks
        return p, round(s, 1), round(walk_end - t0, 1)

    info = {}
    for args in (("start", "Scene_00_kitchen_imagined", 0.0, 20.0, 3.0, 12.0, False, True),
                 ("doorway", "Scene_01_doorway_remembered", 22.0, 42.0),
                 ("boat", "Scene_03_boat_remembered", 44.0, 66.0),
                 ("kitchen", "Scene_05_kitchen_remembered", 68.0, 90.0, 6.0, 11.0, True)):
        p, s, wd = scene_part(*args)
        parts.append(p); info[args[0]] = {"abeam_m": s, "walk_s": wd, "view": p.view}
    return parts, info

def build():
    parts, info = plan()
    keys = {p.name: sample(p) for p in parts}
    clear = {p.name: check_clear(keys[p.name]) for p in parts}

    path = f"{DST}/LS_POV_Demo"
    if not eal.does_directory_exist(DST): eal.make_directory(DST)
    if eal.does_asset_exist(path): eal.delete_asset(path)
    seq = unreal.AssetToolsHelpers.get_asset_tools().create_asset("LS_POV_Demo", DST, unreal.LevelSequence, unreal.LevelSequenceFactoryNew())
    seq.set_display_rate(unreal.FrameRate(FPS, 1))
    end = int(parts[-1].t1 * FPS)
    seq.set_playback_start(0); seq.set_playback_end(end)
    TU = unreal.MovieSceneTimeUnit.DISPLAY_RATE
    FN = lambda t: unreal.FrameNumber(int(round(t * FPS)))

    cut = seq.add_track(unreal.MovieSceneCameraCutTrack)
    for p in parts:
        b = seq.add_spawnable_from_class(unreal.CineCameraActor)
        b.set_display_name(f"POV_{p.name}")
        tmpl = b.get_object_template()
        cc = tmpl.get_cine_camera_component() if hasattr(tmpl, "get_cine_camera_component") else None
        if cc is None:
            cc = tmpl.get_editor_property("camera_component")
        if cc is None:
            raise RuntimeError(f"no camera component on the template {tmpl}")
        cc.set_editor_property("filmback", unreal.CameraFilmbackSettings(sensor_width=36.0, sensor_height=20.25))
        cc.set_editor_property("current_focal_length", 18.0)   # 90 degrees across, as the game's own camera
        fs = cc.get_editor_property("focus_settings"); fs.set_editor_property("focus_method", unreal.CameraFocusMethod.DISABLE)
        cc.set_editor_property("focus_settings", fs)
        cc.set_editor_property("constrain_aspect_ratio", False)
        tr = b.add_track(unreal.MovieScene3DTransformTrack)
        sec = tr.add_section()
        sec.set_range(int(p.t0 * FPS), int(p.t1 * FPS) + 1)
        ch = sec.get_all_channels()   # loc x y z, rot roll pitch yaw, scale x y z
        for (t, x, y, z, yaw, pitch) in keys[p.name]:
            f = FN(t)
            for c, v in ((ch[0], x), (ch[1], y), (ch[2], z), (ch[3], 0.0), (ch[4], pitch), (ch[5], yaw)):
                c.add_key(f, v, 0.0, TU, unreal.MovieSceneKeyInterpolation.AUTO)
        cs = cut.add_section()
        cs.set_range(int(p.t0 * FPS), int(p.t1 * FPS) + (1 if p is parts[-1] else 0))
        try:
            bid = seq.get_portable_binding_id(seq, b)
        except Exception:
            bid = b.get_binding_id()
        cs.set_camera_binding_id(bid)

    # fades: in from black at the start, a dip to black at each join
    ft = seq.add_track(unreal.MovieSceneFadeTrack)
    fsec = ft.add_section(); fsec.set_range(0, end + 1)
    fc = fsec.get_all_channels()[0]
    fk = [(0.0, 1.0), (1.2, 0.0)]
    for p in parts[1:]:
        fk += [(p.t0 - 1.0, 0.0), (p.t0, 1.0), (p.t0 + 0.05, 1.0), (p.t0 + 1.0, 0.0)]
    for t, v in fk:
        fc.add_key(FN(t), v, 0.0, TU, unreal.MovieSceneKeyInterpolation.AUTO)
    eal.save_loaded_asset(seq)

    return {"asset": path, "frames": end, "parts": {p.name: [p.t0, p.t1] for p in parts}, "info": info,
            "collisions": clear,
            "key_sample": {k: [[round(v, 1) for v in kk] for kk in ks[::15]] for k, ks in keys.items()}}

run("demo_pov", build)
