package hu.vrg.kezjel.core

import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.hypot

// Recordings (vrg-hand-recording v1, written by the lab page and, later, the phone) and fixtures
// (vrg-hand-fixture v1, Mobile/gesture/fixtures). One frame is {t, s, im:[63], w:[63]} or {t, none:true}.

object Replay {
    const val RECORDING = "vrg-hand-recording"
    const val FIXTURE = "vrg-hand-fixture"

    fun frame(o: JSONObject): Pair<Long, HandFrame?> {
        val t = o.getLong("t")
        if (o.optBoolean("none", false)) return t to null
        fun pts(a: JSONArray) = List(Lm.COUNT) { i ->
            V3(a.getDouble(i * 3).toFloat(), a.getDouble(i * 3 + 1).toFloat(), a.getDouble(i * 3 + 2).toFloat())
        }
        return t to HandFrame(pts(o.getJSONArray("im")), pts(o.getJSONArray("w")), t, o.optDouble("s", 1.0).toFloat())
    }

    /** Refuses a document whose format it does not know (the repo's `{format, version}` rule). */
    fun check(doc: JSONObject, format: String) {
        require(doc.optString("format") == format && doc.optInt("version") == 1) {
            "not a $format v1: ${doc.optString("format")} v${doc.optInt("version")}"
        }
    }

    data class Summary(val events: List<String>, val move: String)

    /** Discrete events in order (wheel runs merged) and the summed motion's dominant direction; as engine.js. */
    fun summarise(events: List<HandEvent>): Summary {
        val out = ArrayList<String>()
        var mx = 0f; var my = 0f
        for (e in events) {
            val s = when (e) {
                is HandEvent.Move -> { mx += e.dx; my += e.dy; null }
                HandEvent.Armed -> "armed"
                HandEvent.Lost -> "lost"
                is HandEvent.PoseChanged -> "pose:${e.pose}"
                is HandEvent.Click -> "click:" + if (e.right) "R" else "L"
                is HandEvent.Button -> (if (e.down) "down:" else "up:") + if (e.right) "R" else "L"
                is HandEvent.Swipe -> "swipe:${e.dir}"
                is HandEvent.Wheel -> {
                    val last = out.lastOrNull()
                    if (last != null && last.startsWith("wheel:") && (last.substring(6).toInt() > 0) == (e.notches > 0)) {
                        out[out.size - 1] = "wheel:" + (last.substring(6).toInt() + e.notches); null
                    } else "wheel:${e.notches}"
                }
            }
            if (s != null) out += s
        }
        val move = when {
            hypot(mx, my) < 5f -> "none"
            abs(mx) >= abs(my) -> if (mx > 0) "right" else "left"
            else -> if (my > 0) "down" else "up"
        }
        return Summary(out, move)
    }

    fun axesOf(o: JSONObject): AxisMap? {
        val a = o.optJSONArray("axes") ?: return null
        if (a.length() != 6) return null
        return AxisMap(FloatArray(6) { a.getDouble(it).toFloat() }).takeIf { AxisMap.sane(it) }
    }

    /** Runs one recording or fixture case through a fresh engine. */
    fun run(case: JSONObject): Summary {
        val e = Engine(axes = axesOf(case) ?: AxisMap.FRONT_DEFAULT)
        val frames = case.getJSONArray("frames")
        val all = ArrayList<HandEvent>()
        for (i in 0 until frames.length()) {
            val (t, h) = frame(frames.getJSONObject(i))
            all += e.step(h, t).events
        }
        return summarise(all)
    }
}
