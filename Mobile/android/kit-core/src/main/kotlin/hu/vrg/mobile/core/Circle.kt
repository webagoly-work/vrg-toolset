package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.time.Instant
import java.time.OffsetDateTime
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

// Kör (Circle to Search / Circle to Text, WP M76): the Kotlin twin of shared/circle/circle-core.js. The same rules on
// the phone as in the VRG Asztal and the Data Vault plugin `circle-text`: what a finger stroke selects (lasso / line /
// tap), the OCR text tidied, the web search address, and the clip bundle (format "vrg-circle-clips", version 1,
// docs/circle/CIRCLE.md). CircleTest reads the same fixture as the JS test: shared/circle/fixtures/clips-v1.json.
// Pure Kotlin (org.json is Android's own), so `gradlew :kit-core:test` runs it on any JDK.

data class Pt(val x: Double, val y: Double)
data class RectD(val x: Double, val y: Double, val w: Double, val h: Double)
enum class SelKind(val id: String) { LASSO("lasso"), LINE("line"), TAP("tap") }
data class Selection(val kind: SelKind, val poly: List<Pt>, val rect: RectD)
data class OcrWord(val text: String, val x0: Double, val y0: Double, val x1: Double, val y1: Double)

data class CircleClip(
    val id: String,
    val at: String,
    val platform: String,
    val source: String,
    val mode: String,
    val text: String,
    val conf: Int? = null,
    val engine: String? = null,
    val w: Int? = null,
    val h: Int? = null,
    val label: String? = null,
    val note: String? = null,
)

data class CircleBundle(val platform: String, val at: String, val clips: List<CircleClip>)

object Circle {
    const val FORMAT = "vrg-circle-clips"
    const val VERSION = 1
    const val MAX_TEXT = 20000
    const val MAX_CLIPS = 2000
    const val MAX_NOTE = 400
    const val MAX_LABEL = 120
    const val QUERY_MAX = 300
    val PLATFORMS = listOf("desktop", "mobile", "vault")
    val SOURCES = listOf("screen", "photo", "shared", "camera", "paste")
    val MODES = listOf("text", "search")
    private val ID_RE = Regex("^[A-Za-z0-9_-]{4,40}$")

    /** Web search goes only where the user sends it, through one of these fixed prefixes. */
    val ENGINES: Map<String, String> = linkedMapOf(
        "google" to "https://www.google.com/search?q=",
        "bing" to "https://www.bing.com/search?q=",
        "ddg" to "https://duckduckgo.com/?q=",
    )
    const val LENS_URL = "https://lens.google.com/"

    // ---- geometry -------------------------------------------------------------------------------------------
    fun bounds(p: List<Pt>): RectD {
        if (p.isEmpty()) return RectD(0.0, 0.0, 0.0, 0.0)
        val x0 = p.minOf { it.x }; val y0 = p.minOf { it.y }; val x1 = p.maxOf { it.x }; val y1 = p.maxOf { it.y }
        return RectD(x0, y0, x1 - x0, y1 - y0)
    }

    fun area(p: List<Pt>): Double {
        var s = 0.0
        for (i in p.indices) { val a = p[i]; val b = p[(i + 1) % p.size]; s += a.x * b.y - b.x * a.y }
        return abs(s) / 2
    }

    fun pointInPolygon(x: Double, y: Double, poly: List<Pt>): Boolean {
        var inside = false
        var j = poly.size - 1
        for (i in poly.indices) {
            val a = poly[i]; val b = poly[j]
            if ((a.y > y) != (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside
            j = i
        }
        return inside
    }

    fun clampRect(r: RectD, w: Double?, h: Double?): RectD {
        val x = max(0.0, floor(r.x)); val y = max(0.0, floor(r.y))
        val x1 = min(w ?: Double.POSITIVE_INFINITY, ceil(r.x + r.w)); val y1 = min(h ?: Double.POSITIVE_INFINITY, ceil(r.y + r.h))
        return RectD(x, y, max(0.0, x1 - x), max(0.0, y1 - y))
    }

    private fun rectPoly(r: RectD) = listOf(Pt(r.x, r.y), Pt(r.x + r.w, r.y), Pt(r.x + r.w, r.y + r.h), Pt(r.x, r.y + r.h))

    fun thin(p: List<Pt>, minDist: Double): List<Pt> {
        val out = ArrayList<Pt>()
        for (q in p) { val l = out.lastOrNull(); if (l == null || hypot(q.x - l.x, q.y - l.y) >= minDist) out.add(q) }
        return out
    }

    /** What the stroke selects: a closed shape (lasso), a band along a line of text (line), or a word-sized box (tap). */
    fun selection(points: List<Pt>, w: Double? = null, h: Double? = null, pad: Double = 6.0, lineHeight: Double? = null): Selection {
        val p = thin(points, 2.0)
        val b = bounds(p)
        val span = max(b.w, b.h)
        val lh = lineHeight ?: max(28.0, ((h ?: 800.0) * 0.035).roundToInt().toDouble())
        if (p.size < 2 || span < 12) {
            val c = p.firstOrNull() ?: Pt(0.0, 0.0)
            val rect = clampRect(RectD(c.x - 90, c.y - lh / 2 - 4, 180.0, lh + 8), w, h)
            return Selection(SelKind.TAP, rectPoly(rect), rect)
        }
        val a = area(p); val boxArea = max(1.0, b.w * b.h)
        val gap = hypot(p.first().x - p.last().x, p.first().y - p.last().y)
        val closedEnough = gap <= max(40.0, 0.45 * span)
        if (b.w >= 16 && b.h >= 16 && a >= 0.18 * boxArea && closedEnough) {
            val cx = b.x + b.w / 2; val cy = b.y + b.h / 2
            val poly = p.map { q -> val dx = q.x - cx; val dy = q.y - cy; val d = hypot(dx, dy).takeIf { it != 0.0 } ?: 1.0; Pt(q.x + dx / d * pad, q.y + dy / d * pad) }
            return Selection(SelKind.LASSO, poly, clampRect(bounds(poly), w, h))
        }
        val rect = clampRect(RectD(b.x - pad, b.y - max(lh / 2, pad), b.w + 2 * pad, b.h + max(lh, 2 * pad)), w, h)
        return Selection(SelKind.LINE, rectPoly(rect), rect)
    }

    // ---- text -----------------------------------------------------------------------------------------------
    private val CTRL = Regex("[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u200b\\ufeff]")
    private val HYPHEN = Regex("(\\p{Ll})[-\\u00ad]\\n(\\p{Ll})")
    private val SPACES = Regex("[ \\t\\u00a0]+")

    fun cleanText(s: String?): String {
        var t = (s ?: "").replace(Regex("\\r\\n?"), "\n").replace(CTRL, "")
        t = HYPHEN.replace(t, "$1$2")
        t = t.split("\n").joinToString("\n") { it.replace(SPACES, " ").trim() }
        return t.replace(Regex("\\n{3,}"), "\n\n").trim()
    }

    /** The OCR words whose centre lies inside [poly] (all of them for null), one line per row, in reading order. */
    fun wordsIn(words: List<OcrWord>, poly: List<Pt>?): String {
        class W(val text: String, val cx: Double, val cy: Double, val x0: Double, val h: Double)
        val ws = words.filter { it.text.isNotBlank() }.map { W(it.text.trim(), (it.x0 + it.x1) / 2, (it.y0 + it.y1) / 2, it.x0, it.y1 - it.y0) }
            .filter { poly == null || pointInPolygon(it.cx, it.cy, poly) }
            .sortedWith(compareBy<W> { it.cy }.thenBy { it.x0 })
        class L(var cy: Double, val h: Double, val words: MutableList<W>)
        val lines = ArrayList<L>()
        for (w in ws) {
            val l = lines.lastOrNull()
            if (l != null && abs(w.cy - l.cy) <= max(4.0, min(w.h, l.h) * 0.6)) { l.words.add(w); l.cy = (l.cy + w.cy) / 2 }
            else lines.add(L(w.cy, w.h, mutableListOf(w)))
        }
        return lines.joinToString("\n") { l -> l.words.sortedBy { it.x0 }.joinToString(" ") { it.text } }
    }

    fun kindOf(text: String?): String {
        val t = (text ?: "").trim()
        if (t.isEmpty()) return "text"
        if (Regex("^(https?://|www\\.)\\S+$", RegexOption.IGNORE_CASE).matches(t)) return "url"
        if (Regex("^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$", RegexOption.IGNORE_CASE).matches(t)) return "email"
        if (Regex("^\\+?[\\d ()/-]{7,20}$").matches(t) && t.count { it.isDigit() } >= 7) return "phone"
        if (Regex("^[-+]?\\d[\\d .,]*(\\s?[a-zA-Zµ°%Ω]{1,4})?$").matches(t)) return "number"
        return "text"
    }

    /** JavaScript's encodeURIComponent, so both twins build the same address. */
    fun encodeComponent(s: String): String =
        URLEncoder.encode(s, "UTF-8").replace("+", "%20")
            .replace("%21", "!").replace("%27", "'").replace("%28", "(").replace("%29", ")").replace("%7E", "~")

    fun searchUrl(text: String?, engine: String = "google"): String {
        val q = cleanText(text).replace(Regex("\\s+"), " ").take(QUERY_MAX).trim()
        if (q.isEmpty()) return ""
        return (ENGINES[engine] ?: ENGINES.getValue("google")) + encodeComponent(q)
    }

    // ---- clips and the bundle -------------------------------------------------------------------------------
    fun newId(atMs: Long = System.currentTimeMillis()): String {
        val rnd = (1..6).map { "0123456789abcdefghijklmnopqrstuvwxyz".random() }.joinToString("")
        return "c" + atMs.toString(36) + rnd
    }

    fun makeClip(text: String?, platform: String = "mobile", source: String = "photo", mode: String = "text",
                 conf: Int? = null, engine: String? = null, w: Int? = null, h: Int? = null,
                 label: String? = null, note: String? = null, at: String? = null, id: String? = null): CircleClip {
        val t = at ?: Instant.now().toString()
        return CircleClip(
            id = id ?: newId(epoch(t) ?: System.currentTimeMillis()), at = t, platform = platform, source = source, mode = mode,
            text = cleanText(text).take(MAX_TEXT),
            conf = conf?.coerceIn(0, 100), engine = engine?.takeIf { it.isNotEmpty() }?.take(40),
            w = if (w != null && h != null) w else null, h = if (w != null && h != null) h else null,
            label = label?.trim()?.takeIf { it.isNotEmpty() }?.take(MAX_LABEL), note = note?.trim()?.takeIf { it.isNotEmpty() }?.take(MAX_NOTE),
        )
    }

    private fun epoch(at: String): Long? =
        try { Instant.parse(at).toEpochMilli() } catch (e: Exception) { try { OffsetDateTime.parse(at).toInstant().toEpochMilli() } catch (x: Exception) { null } }

    /** null = valid, else why not (the JS twin's messages). */
    fun check(c: CircleClip): String? = when {
        !ID_RE.matches(c.id) -> "clip: bad id"
        epoch(c.at) == null -> "clip ${c.id}: bad at"
        c.platform !in PLATFORMS -> "clip ${c.id}: bad platform"
        c.source !in SOURCES -> "clip ${c.id}: bad source"
        c.mode !in MODES -> "clip ${c.id}: bad mode"
        c.text.length > MAX_TEXT -> "clip ${c.id}: bad text"
        c.conf != null && c.conf !in 0..100 -> "clip ${c.id}: bad conf"
        c.label != null && c.label.length > MAX_LABEL -> "clip ${c.id}: bad label"
        c.note != null && c.note.length > MAX_NOTE -> "clip ${c.id}: bad note"
        else -> null
    }

    private val byNewest = Comparator<CircleClip> { a, b -> if (a.at != b.at) b.at.compareTo(a.at) else a.id.compareTo(b.id) }

    fun toJson(c: CircleClip): JSONObject = JSONObject()
        .put("id", c.id).put("at", c.at).put("platform", c.platform).put("source", c.source).put("mode", c.mode).put("text", c.text)
        .apply {
            c.conf?.let { put("conf", it) }; c.engine?.let { put("engine", it) }
            if (c.w != null && c.h != null) { put("w", c.w); put("h", c.h) }
            c.label?.let { put("label", it) }; c.note?.let { put("note", it) }
        }

    private fun clipOf(o: JSONObject?): CircleClip? {
        if (o == null) return null
        fun s(k: String): String? = if (o.has(k) && o.opt(k) is String) o.getString(k) else null
        fun i(k: String): Int? = (o.opt(k) as? Number)?.toDouble()?.takeIf { it.isFinite() }?.roundToInt()
        if (o.has("conf") && i("conf") == null) return null
        if (o.has("label") && s("label") == null) return null
        if (o.has("note") && s("note") == null) return null
        val c = CircleClip(
            id = s("id") ?: return null, at = s("at") ?: return null, platform = s("platform") ?: return null,
            source = s("source") ?: return null, mode = s("mode") ?: return null, text = s("text") ?: return null,
            conf = i("conf"), engine = s("engine"), w = i("w"), h = i("h"), label = s("label"), note = s("note"),
        )
        return if (check(c) == null) c else null
    }

    fun bundle(platform: String, clips: List<CircleClip>, at: String = Instant.now().toString()): String =
        JSONObject()
            .put("format", FORMAT).put("version", VERSION)
            .put("platform", if (platform in PLATFORMS) platform else "mobile")
            .put("at", at)
            .put("clips", JSONArray().apply { clips.filter { check(it) == null }.sortedWith(byNewest).take(MAX_CLIPS).forEach { put(toJson(it)) } })
            .toString(2)

    sealed class Parsed {
        data class Ok(val bundle: CircleBundle, val skipped: Int) : Parsed()
        data class Bad(val err: String) : Parsed()
    }

    /** A bundle from a file or a share: an unknown format or a newer version is refused, never guessed at. */
    fun parse(text: String): Parsed {
        val j = try { JSONObject(text.removePrefix("﻿")) } catch (e: Exception) { return Parsed.Bad("not JSON") }
        if (j.opt("format") != FORMAT) return Parsed.Bad("unknown format: " + j.opt("format").toString().take(40))
        val v = j.opt("version")
        if (!(v is Number && v.toDouble() == VERSION.toDouble())) return Parsed.Bad("unsupported version: " + v.toString().take(10))
        val arr = j.optJSONArray("clips") ?: return Parsed.Bad("no clips")
        val clips = ArrayList<CircleClip>(); var skipped = 0
        for (i in 0 until arr.length()) { val c = clipOf(arr.optJSONObject(i)); if (c != null) clips.add(c) else skipped++ }
        return Parsed.Ok(CircleBundle(j.optString("platform", ""), j.optString("at", ""), clips), skipped)
    }

    data class Merged(val clips: List<CircleClip>, val added: Int)

    /** Union by id; a clip never changes once made, so the copy already held stays. */
    fun merge(a: List<CircleClip>, b: List<CircleClip>): Merged {
        val seen = LinkedHashMap<String, CircleClip>()
        for (c in a + b) if (check(c) == null && !seen.containsKey(c.id)) seen[c.id] = c
        val all = seen.values.sortedWith(byNewest)
        val held = a.count { check(it) == null }
        return Merged(all.take(MAX_CLIPS), max(0, min(all.size, MAX_CLIPS) - held))
    }

    /** The store file inside the app: the same bundle, one file (filesDir/circle/clips.json). */
    fun readStore(text: String?): List<CircleClip> =
        if (text.isNullOrBlank()) emptyList() else (parse(text) as? Parsed.Ok)?.bundle?.clips ?: emptyList()
}
