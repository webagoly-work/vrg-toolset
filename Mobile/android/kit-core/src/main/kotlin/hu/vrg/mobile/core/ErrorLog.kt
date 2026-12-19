package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

// Hibanapló, the error autolog (WP M79, D-224 … D-229). Every failed attempt inside the app (an uncaught exception, a
// feature-level failure, a refused permission, a recogniser error) becomes one entry with its code, time, feature, app version
// and device. The same error signature [ErrSettings.threshold] times within [ErrSettings.windowSec] (3 in 60 s by default)
// asks the user "Küldesz hibajelentést?" — with the app's own window as a screenshot, previewed and redactable first, and
// never sent by itself. Pure Kotlin + org.json, so `gradlew :kit-core:test` checks it; kit's errors/VrgErrors runs it.

enum class ErrKind(val id: String, val label: String) {
    CRASH("crash", "Összeomlás"),
    FAILURE("failure", "Sikertelen művelet"),
    PERMISSION("permission", "Megtagadott engedély"),
    RECOGNIZER("recognizer", "Beszédfelismerő hiba");

    companion object { fun of(id: String?) = entries.firstOrNull { it.id == id } }
}

/** One failed attempt. [sig] groups the repeats; [trace] is the top of a stack trace (crashes only), already trimmed. */
data class ErrEntry(
    val at: Long,
    val feature: String,
    val kind: ErrKind,
    val code: String,
    val message: String,
    val version: String,
    val device: String,
    val sig: String,
    val trace: String = "",
)

/** ⚙ → Hibanapló. Stored as `{ "format": "vrg-errlog-settings", "version": 1, … }`. */
data class ErrSettings(
    val on: Boolean = true,
    val threshold: Int = 3,
    val windowSec: Int = 60,
    /** After a prompt the same signature stays quiet this long (a crash loop asks once, not every minute). */
    val quietMin: Int = 30,
    /** Take the own-window screenshot on a repeat. */
    val shots: Boolean = true,
    /** Signatures the user answered "Ne kérdezd többet" for. */
    val muted: Set<String> = emptySet(),
) {
    fun clamped() = copy(threshold = threshold.coerceIn(2, 10), windowSec = windowSec.coerceIn(10, 600), quietMin = quietMin.coerceIn(1, 24 * 60),
        muted = muted.take(ErrorLog.MAX_MUTED).toSet())
}

object ErrorLog {
    const val FORMAT = "vrg-errlog"
    const val SETTINGS_FORMAT = "vrg-errlog-settings"
    const val REPORT_FORMAT = "vrg-error-report"
    const val VERSION = 1
    const val CAPACITY = 300
    const val MAX_MESSAGE = 300
    const val MAX_TRACE = 1200
    const val MAX_MUTED = 50
    /** How many lines a report carries at most: the repeats themselves and the other errors just before them. */
    const val REPORT_SAME = 10
    const val REPORT_OTHER = 10
    /** The other errors of the excerpt come from this long before the trigger. */
    const val REPORT_CONTEXT_MS = 10 * 60 * 1000L

    // ---- signature

    /** The message without what changes from one repeat to the next: numbers, hex ids, quoted bits, paths, URLs. */
    fun normalize(message: String): String = message
        .replace(Regex("""https?://\S+"""), "<url>")
        .replace(Regex("""(?:/[\w.@-]+){2,}"""), "<path>")
        .replace(Regex(""""[^"]*"|'[^']*'"""), "<q>")
        .replace(Regex("""\b(?:0x)?[0-9a-fA-F]{8,}\b"""), "<id>")
        .replace(Regex("""\d+"""), "#")
        .replace(Regex("""\s+"""), " ")
        .trim().take(120)

    /** FNV-1a 32-bit, as 8 hex digits: short, stable across runs and platforms. */
    fun hash8(s: String): String {
        var h = 0x811C9DC5L
        for (b in s.toByteArray(Charsets.UTF_8)) { h = h xor (b.toLong() and 0xFF); h = (h * 0x01000193L) and 0xFFFFFFFFL }
        return "%08x".format(h)
    }

    /** "notes:recognizer:dict.service.13:3f2a9c01": readable in the log, the hash keeps two messages of one code apart. */
    fun signature(feature: String, kind: ErrKind, code: String, message: String): String =
        "$feature:${kind.id}:$code:" + hash8("$feature|${kind.id}|$code|${normalize(message)}")

    fun entry(at: Long, feature: String, kind: ErrKind, code: String, message: String, version: String, device: String, trace: String = ""): ErrEntry {
        val f = feature.ifBlank { "app" }.take(40); val c = code.ifBlank { "?" }.take(80); val m = message.take(MAX_MESSAGE)
        return ErrEntry(at, f, kind, c, m, version.take(40), device.take(80), signature(f, kind, c, m), trace.take(MAX_TRACE))
    }

    /** A throwable as (code, message, trace): the code is its class, the trace its first app frames. */
    fun fromThrowable(t: Throwable, appPackage: String = "hu.vrg"): Triple<String, String, String> {
        val root = generateSequence(t) { it.cause?.takeIf { c -> c !== it } }.take(8).last()
        val code = root.javaClass.simpleName.ifEmpty { root.javaClass.name }
        val msg = (root.message ?: "").ifEmpty { t.message ?: "" }
        val frames = (t.stackTrace.filter { it.className.startsWith(appPackage) }.take(6).ifEmpty { t.stackTrace.take(6).toList() })
        val trace = (listOf(t.javaClass.name + ": " + (t.message ?: "")) + frames.map { "at " + it.toString() }).joinToString("\n")
        return Triple(code, msg, trace)
    }

    // ---- the ring and its file

    /** The newest [CAPACITY] entries, oldest first. */
    fun add(log: List<ErrEntry>, e: ErrEntry, cap: Int = CAPACITY): List<ErrEntry> = (log + e).takeLast(cap)

    private fun json(e: ErrEntry) = JSONObject().put("at", e.at).put("feature", e.feature).put("kind", e.kind.id).put("code", e.code)
        .put("message", e.message).put("version", e.version).put("device", e.device).put("sig", e.sig).apply { if (e.trace.isNotEmpty()) put("trace", e.trace) }

    /** One line per entry after a header line: appending a line never rewrites the file (a crash has milliseconds). */
    fun header(): String = JSONObject().put("format", FORMAT).put("version", VERSION).toString()

    fun line(e: ErrEntry): String = json(e).toString()

    fun write(log: List<ErrEntry>): String = (listOf(header()) + log.map(::line)).joinToString("\n", postfix = "\n")

    /** Reads [write]'s text (and lines appended after it). A foreign or newer format reads as empty: never guessed at. */
    fun read(text: String): List<ErrEntry> {
        val lines = text.lineSequence().filter { it.isNotBlank() }.toList()
        val head = lines.firstOrNull()?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return emptyList()
        if (head.optString("format") != FORMAT || head.optInt("version", -1) != VERSION) return emptyList()
        return lines.drop(1).mapNotNull { l ->
            runCatching {
                val o = JSONObject(l)
                val kind = ErrKind.of(o.optString("kind")) ?: return@runCatching null
                ErrEntry(o.getLong("at"), o.getString("feature"), kind, o.getString("code"), o.optString("message"),
                    o.optString("version"), o.optString("device"), o.getString("sig"), o.optString("trace"))
            }.getOrNull()
        }.takeLast(CAPACITY)
    }

    // ---- the repeat detector

    /** How many times [sig] happened in the [windowMs] up to [now]. */
    fun hits(log: List<ErrEntry>, sig: String, now: Long, windowMs: Long): Int = log.count { it.sig == sig && it.at in (now - windowMs)..now }

    /**
     * Whether [sig] should ask now: on, not muted, at least the threshold within the window, and not asked about it in the
     * last [ErrSettings.quietMin] ([lastAsked]: sig → when).
     */
    fun shouldAsk(log: List<ErrEntry>, sig: String, now: Long, s: ErrSettings, lastAsked: Map<String, Long>): Boolean {
        val c = s.clamped()
        if (!c.on || sig in c.muted) return false
        if (lastAsked[sig]?.let { now - it < c.quietMin * 60_000L } == true) return false
        return hits(log, sig, now, c.windowSec * 1000L) >= c.threshold
    }

    /**
     * At start: a crash loop (the app died [ErrSettings.threshold] times within the window, the last one recently) is
     * asked about once the app is up again — there is no window to screenshot at the moment of a crash.
     */
    fun crashLoop(log: List<ErrEntry>, now: Long, s: ErrSettings, lastAsked: Map<String, Long>, recentMs: Long = 5 * 60_000L): String? =
        log.filter { it.kind == ErrKind.CRASH && now - it.at <= recentMs }.map { it.sig }.distinct()
            .firstOrNull { sig ->
                val last = log.last { it.sig == sig }.at
                shouldAsk(log, sig, last, s, lastAsked)
            }

    // ---- settings

    fun writeSettings(s: ErrSettings): String = JSONObject().put("format", SETTINGS_FORMAT).put("version", VERSION)
        .put("on", s.on).put("threshold", s.threshold).put("windowSec", s.windowSec).put("quietMin", s.quietMin).put("shots", s.shots)
        .put("muted", JSONArray(s.muted.sorted())).toString()

    /** An unknown format or version reads as the defaults. */
    fun readSettings(text: String?): ErrSettings {
        val o = text?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return ErrSettings()
        if (o.optString("format") != SETTINGS_FORMAT || o.optInt("version", -1) != VERSION) return ErrSettings()
        val d = ErrSettings()
        val muted = o.optJSONArray("muted")?.let { a -> (0 until a.length()).map { a.optString(it) }.filter { it.isNotEmpty() }.toSet() } ?: emptySet()
        return ErrSettings(o.optBoolean("on", d.on), o.optInt("threshold", d.threshold), o.optInt("windowSec", d.windowSec),
            o.optInt("quietMin", d.quietMin), o.optBoolean("shots", d.shots), muted).clamped()
    }
}

/** Personal data out of a text before it leaves the phone. Every rule replaces, nothing is dropped silently. */
object Redact {
    private val RULES: List<Pair<Regex, String>> = listOf(
        Regex("""\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b""") to "[token]",
        Regex("""(?i)\b(bearer|token|ticket|key|secret|password|jelszó)([=: ]+)\S+""") to "$1$2[token]",
        Regex("""[\w.+-]+@[\w-]+(?:\.[\w-]+)+""") to "[email]",
        Regex("""(?<![\w.])(?:\+36|06)[ /-]?\d{1,2}[ /-]?\d{3}[ /-]?\d{3,4}(?!\d)""") to "[telefon]",
        Regex("""\b(?!127\.0\.0\.1\b)(?:\d{1,3}\.){3}\d{1,3}\b""") to "[ip]",
        Regex("""\b(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}\b""") to "[mac]",
        Regex("""content://\S+""") to "[uri]",
        Regex("""(https?://[^\s?#]+)\?\S*""") to "$1?[…]",
        Regex("""-?\d{1,3}\.\d{4,},\s*-?\d{1,3}\.\d{4,}""") to "[hely]",
        Regex("""\b[A-Za-z0-9+/_-]{32,}={0,2}""") to "[azonosító]",
    )

    fun text(s: String): String = RULES.fold(s) { acc, (re, to) -> re.replace(acc, to) }

    fun entry(e: ErrEntry): ErrEntry = e.copy(message = text(e.message), trace = text(e.trace))
}

/** What the user is about to send, as previewed: which lines, the note, the screenshot or not. */
data class ReportDraft(
    val trigger: ErrEntry,
    val hits: Int,
    val windowSec: Int,
    val lines: List<ErrEntry>,
    val note: String = "",
    val screenshot: String? = null,
)

object ErrorReport {
    private val STAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")

    fun stamp(at: Long, zone: ZoneId = ZoneId.systemDefault()): String = STAMP.format(Instant.ofEpochMilli(at).atZone(zone))

    /** The excerpt: the trigger's own repeats (newest [ErrorLog.REPORT_SAME]) and the other errors just before it. Redacted. */
    fun excerpt(log: List<ErrEntry>, trigger: ErrEntry): List<ErrEntry> {
        val same = log.filter { it.sig == trigger.sig }.takeLast(ErrorLog.REPORT_SAME)
        val other = log.filter { it.sig != trigger.sig && it.at in (trigger.at - ErrorLog.REPORT_CONTEXT_MS)..trigger.at }.takeLast(ErrorLog.REPORT_OTHER)
        return (same + other).sortedBy { it.at }.map(Redact::entry)
    }

    fun draft(log: List<ErrEntry>, trigger: ErrEntry, s: ErrSettings): ReportDraft {
        val c = s.clamped()
        return ReportDraft(Redact.entry(trigger), ErrorLog.hits(log, trigger.sig, trigger.at, c.windowSec * 1000L), c.windowSec, excerpt(log, trigger))
    }

    fun title(d: ReportDraft): String = "Hibajelentés: ${d.trigger.feature} · ${d.trigger.code} (${d.hits}× / ${d.windowSec} mp)"

    /** The report as a file: `{ "format": "vrg-error-report", "version": 1, … }` (D-229). */
    fun json(d: ReportDraft, made: Long): String = JSONObject()
        .put("format", ErrorLog.REPORT_FORMAT).put("version", ErrorLog.VERSION).put("made", made)
        .put("app", JSONObject().put("version", d.trigger.version))
        .put("device", d.trigger.device)
        .put("trigger", JSONObject().put("sig", d.trigger.sig).put("feature", d.trigger.feature).put("kind", d.trigger.kind.id)
            .put("code", d.trigger.code).put("hits", d.hits).put("windowSec", d.windowSec))
        .put("note", Redact.text(d.note))
        .put("screenshot", d.screenshot ?: JSONObject.NULL)
        .put("entries", JSONArray(d.lines.map { e ->
            JSONObject().put("at", e.at).put("feature", e.feature).put("kind", e.kind.id).put("code", e.code).put("message", e.message)
                .put("sig", e.sig).apply { if (e.trace.isNotEmpty()) put("trace", e.trace) }
        }))
        .toString(1)

    /** The issue body (Markdown): who, what, how often, the note, the lines; the screenshot travels separately. */
    fun markdown(d: ReportDraft, zone: ZoneId = ZoneId.systemDefault(), maxLines: Int = d.lines.size): String = buildString {
        appendLine("**${d.trigger.kind.label}** · `${d.trigger.feature}` · `${d.trigger.code}`")
        appendLine("${d.hits}× ${d.windowSec} másodpercen belül · aláírás `${d.trigger.sig}`")
        appendLine("App: ${d.trigger.version} · Eszköz: ${d.trigger.device}")
        if (d.note.isNotBlank()) { appendLine(); appendLine("> " + Redact.text(d.note).replace("\n", "\n> ")) }
        appendLine()
        appendLine(if (d.screenshot != null) "Képernyőkép: külön fájlban (${d.screenshot}), a telefon megosztásával." else "Képernyőkép: nincs.")
        appendLine()
        appendLine("```")
        d.lines.takeLast(maxLines).forEach { e -> appendLine("${stamp(e.at, zone)}  ${e.feature}  ${e.kind.id}  ${e.code}  ${e.message}") }
        d.lines.lastOrNull { it.trace.isNotEmpty() }?.let { appendLine(); appendLine(it.trace) }
        appendLine("```")
        append("_${ErrorLog.REPORT_FORMAT}/${ErrorLog.VERSION} · VRG Mobile Hibanapló (WP M79)_")
    }

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8").replace("+", "%20")

    /**
     * github.com's "new issue" page, pre-filled: no token in the app, the user's own browser session files it (D-226).
     * The body is cut to fit [maxUrl] by dropping the oldest lines first.
     */
    fun issueUrl(d: ReportDraft, owner: String = VrgRepo.OWNER, repo: String = VrgRepo.NAME, zone: ZoneId = ZoneId.systemDefault(), maxUrl: Int = 7500): String {
        val base = "https://github.com/$owner/$repo/issues/new?labels=autolog&title=" + enc(title(d)) + "&body="
        var n = d.lines.size
        while (true) {
            val url = base + enc(markdown(d, zone, n))
            if (url.length <= maxUrl || n == 0) return url.take(maxUrl)
            n--
        }
    }
}
