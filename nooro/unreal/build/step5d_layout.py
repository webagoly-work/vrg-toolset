# WBP_NooroIdeas layout fix, in place: each idea gets its own VerticalBox "Item_<id>" holding the row
# (switch + name, the name now fills the row) and, under it, the opacity slider at full width.
# Widgets are moved, not recreated, so the On_/Op_ variables, the graph from step5c and the traveller's
# reference to the widget class stay intact. Safe to run twice.
import sys, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
IDEAS = json.load(open("C:/Nooro-UE/Nooro/Scripts/nooro-ideas.json"))["ideas"]
U = unreal.get_default_object(unreal.UMGToolSet.static_class())
NAME_SIZE, TITLE_SIZE = 13, 15

def widgets(wbp):
    return {str(i.get_editor_property("widget_name")): i.get_editor_property("widget")
            for i in U.call_method("GetWidgets", (wbp,)).get_editor_property("widgets")}

def font(tb, size):
    f = tb.get_editor_property("font"); f.size = size; tb.set_font(f)

def main():
    wbp = unreal.load_asset("/Game/Nooro/Ideas/WBP_NooroIdeas")
    w = widgets(wbp)
    col = w["Ideas"]
    font(w["Title"], TITLE_SIZE)
    # the panel runs the full height of the screen (24 px margins), 380 px wide; it scrolls only on a short screen
    ps = w["Panel"].get_editor_property("slot")
    ps.set_anchors(unreal.Anchors(minimum=unreal.Vector2D(0, 0), maximum=unreal.Vector2D(0, 1)))
    ps.set_offsets(unreal.Margin(24, 24, 380, 24))
    done = []
    for i in IDEAS:
        d = i["id"]
        row, name, sl = w[f"Row_{d}"], w[f"Name_{d}"], w[f"Op_{d}"]
        item = w.get(f"Item_{d}")
        if item is None:
            item = U.call_method("AddWidget", (wbp, unreal.VerticalBox.static_class(), f"Item_{d}", col, -1)).get_editor_property("widget")
            U.call_method("MoveWidget", (wbp, row, item, 0))
            U.call_method("MoveWidget", (wbp, sl, item, 1))
            w = widgets(wbp)
            row, name, sl, item = w[f"Row_{d}"], w[f"Name_{d}"], w[f"Op_{d}"], w[f"Item_{d}"]
        item.get_editor_property("slot").set_padding(unreal.Margin(0, 7, 0, 0))
        row.get_editor_property("slot").set_padding(unreal.Margin(0, 0, 0, 0))
        ns = name.get_editor_property("slot")
        ns.set_size(unreal.SlateChildSize(1.0, unreal.SlateSizeRule.FILL))
        ns.set_padding(unreal.Margin(6, 0, 0, 0))
        name.set_auto_wrap_text(True)
        font(name, NAME_SIZE)
        ss = sl.get_editor_property("slot")
        ss.set_size(unreal.SlateChildSize(1.0, unreal.SlateSizeRule.AUTOMATIC))
        ss.set_padding(unreal.Margin(26, 2, 4, 0))
        ss.set_horizontal_alignment(unreal.HorizontalAlignment.H_ALIGN_FILL)
        done.append(d)
    ok = U.call_method("CompileWidgetBlueprint", (wbp,))
    unreal.EditorAssetLibrary.save_loaded_asset(wbp)
    desc = str(U.call_method("GetWidgetDescription", (wbp, w["Ideas"], 2)).get_editor_property("description"))
    return {"items": len(done), "compiled": str(ok), "tree": desc[:2500]}
run("step5d_layout", main)
