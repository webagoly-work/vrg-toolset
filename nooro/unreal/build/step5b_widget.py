# WBP_NooroIdeas: one switch (CheckBox) and one opacity (Slider) per idea, like the WebGL Ideas panel.
import sys, json; sys.path.insert(0, "C:/Nooro-UE/Nooro/Scripts")
import unreal
from nooro_common import run
from editor_toolset.toolsets.blueprint import BlueprintTools as BT
IDEAS = json.load(open("C:/Nooro-UE/Nooro/Scripts/nooro-ideas.json"))["ideas"]
eal = unreal.EditorAssetLibrary
U = unreal.get_default_object(unreal.UMGToolSet.static_class())

def add(wbp, cls, name, parent=None):
    info = U.call_method("AddWidget", (wbp, cls.static_class(), name, parent, -1))
    return info.get_editor_property("widget")

def main():
    r = {}
    for p in ("/Game/Nooro/Ideas/WBP_Probe", "/Game/Nooro/Ideas/WBP_NooroIdeas"):
        if eal.does_asset_exist(p): eal.delete_asset(p)
    wbp = U.call_method("CreateWidgetBlueprint", ("/Game/Nooro/Ideas", "WBP_NooroIdeas", unreal.UserWidget.static_class()))
    root = add(wbp, unreal.CanvasPanel, "Root")
    panel = add(wbp, unreal.Border, "Panel", root)
    slot = panel.get_editor_property("slot")
    slot.set_position(unreal.Vector2D(24, 24)); slot.set_size(unreal.Vector2D(380, 760))
    panel.set_brush_color(unreal.LinearColor(0.02, 0.025, 0.05, 0.78))
    panel.set_padding(unreal.Margin(14, 10, 14, 10))
    scroll = add(wbp, unreal.ScrollBox, "Scroll", panel)
    col = add(wbp, unreal.VerticalBox, "Ideas", scroll)
    title = add(wbp, unreal.TextBlock, "Title", col)
    title.set_text("Ideas: switch each on or off and set how strongly it shows")
    title.set_auto_wrap_text(True)
    title.set_color_and_opacity(unreal.SlateColor(unreal.LinearColor(0.87, 0.89, 0.93, 1)))
    for i in IDEAS:
        row = add(wbp, unreal.HorizontalBox, f"Row_{i['id']}", col)
        row.get_editor_property("slot").set_padding(unreal.Margin(0, 4, 0, 0))
        cb = add(wbp, unreal.CheckBox, f"On_{i['id']}", row)
        cb.set_is_checked(True)
        tb = add(wbp, unreal.TextBlock, f"Name_{i['id']}", row)
        tb.set_text(i["name"]); tb.set_tool_tip_text(i["source"])
        ts = tb.get_editor_property("slot"); ts.set_padding(unreal.Margin(6, 0, 6, 0))
        ts.set_vertical_alignment(unreal.VerticalAlignment.V_ALIGN_CENTER)
        ts.set_size(unreal.SlateChildSize(0.55, unreal.SlateSizeRule.FILL))
        sl = add(wbp, unreal.Slider, f"Op_{i['id']}", row)
        sl.set_min_value(0.0); sl.set_max_value(1.0); sl.set_value(1.0); sl.set_step_size(0.01)
        ss = sl.get_editor_property("slot")
        ss.set_size(unreal.SlateChildSize(0.45, unreal.SlateSizeRule.FILL))
        ss.set_vertical_alignment(unreal.VerticalAlignment.V_ALIGN_CENTER)
        for w in (cb, sl):
            U.call_method("ToggleWidgetAsVariable", (wbp, w, True))
    U.call_method("CompileWidgetBlueprint", (wbp,))
    eal.save_loaded_asset(wbp)
    g = BT.get_graph(wbp, "EventGraph")
    r["types"] = {f: BT.find_node_types(g, f)[:10] for f in
                  ["IsChecked", "Slider|GetValue", "GetOn_dream", "GetOp_dream", "SetScalarParameterValue", "EventTick", "Construct",
                   "CreateWidget", "AddtoViewport", "SetVisibility", "SetShowMouseCursor", "SetInputModeGameAndUI", "SetInputModeGameOnly", "IsVisible"]}
    return r
run("step5b_widget", main)
