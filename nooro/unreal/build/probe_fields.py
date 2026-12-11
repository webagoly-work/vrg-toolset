# py probe_fields.py <unreal struct or class name>... : the editor property names Python can reach
import sys; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
def main():
    out = {}
    for n in sys.argv[1:]:
        o = getattr(unreal, n)(); names = []
        for k in dir(o):
            if k.startswith("_"): continue
            try: o.get_editor_property(k); names.append(k)
            except Exception: pass
        out[n] = names
    return out
run("probe_fields", main)
