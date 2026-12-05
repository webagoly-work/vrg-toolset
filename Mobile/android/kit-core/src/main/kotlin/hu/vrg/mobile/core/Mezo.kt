package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject

// Mező (WP M75): the Vezérlőmező board on the phone, as plain rules. The PC's board (Vezerlomezo/serve.js, lib/mirror.js) builds a
// mirror of itself (`vrg-mezo-mirror` v1): the triage band, the most urgent rows, the page's preflight, the night, the karantén runs,
// and the **decisions** the phone may answer. The relay passes it on to a paired phone when it runs with --mezo (relay-mezo.js).
//
// Two kinds of decision, both answered with a letter bound to the sha the phone was shown (the board refuses a stale one):
//   link:<session>   a linked Claude session that is stuck: A fusson tovább · B állítsd le ezt a kört · C állíts le mindent
//   launch:<offer>   (Vezérlőmező P9) a launch the Founder offered from the PC page: A indítsd · B még ne (the default) · C vond vissza
// The phone sends an id, a sha, a letter and a note; never a command, a path or a prompt. No folder paths or prompt text come back.

data class MezoOption(val key: String, val hu: String, val default: Boolean)
data class MezoCheck(val id: String, val state: String, val hu: String)

data class MezoDecision(
    val id: String, val sha: String, val title: String, val state: String, val hu: String, val why: String,
    val question: String, val options: List<MezoOption>, val checks: List<MezoCheck> = emptyList(),
) {
    /** `link` or `launch`, from the id. */
    val kind: String get() = id.substringBefore(':')
    val defaultKey: String get() = options.firstOrNull { it.default }?.key ?: options.first().key
    /** The letters that act on the PC (they get the two-step confirm and the alert colour): stopping a session, starting a pack. */
    fun acts(key: String): Boolean = if (kind == "launch") key == "A" else key == "B" || key == "C"
}

data class MezoRow(
    val kind: String, val id: String, val title: String, val state: String, val ink: String, val hu: String, val why: String,
    val contextPct: Int? = null, val huf: Int? = null, val turns: Int? = null,
)

data class MezoPreflight(val pack: String, val verdict: String, val checks: List<MezoCheck>, val at: String)
data class MezoNight(val total: Int, val done: Int, val stop: Boolean, val finished: Boolean)
data class MezoContain(val id: String, val title: String, val state: String, val files: Int, val insertions: Int, val deletions: Int)

data class MezoMirror(
    val at: String,
    /** The triage counts in [MezoRules.TRIAGE] order. */
    val counts: List<Pair<String, Int>>,
    val look: Int,
    val top: List<MezoRow>,
    val decisions: List<MezoDecision>,
    val preflight: MezoPreflight?,
    val night: MezoNight?,
    val contain: List<MezoContain>,
)

/** The relay's answer to mezo.mirror. on = the relay runs with --mezo; ok = the board answered. */
data class MezoView(val ok: Boolean, val on: Boolean, val trusted: Boolean = true, val mirror: MezoMirror? = null, val reason: String? = null)

data class MezoAnswered(
    val ok: Boolean, val id: String?, val choice: String?, val applied: Boolean, val hu: String,
    /** changed (refresh and show again) · gone · not-live · not-go (P9: the launch's preflight failed) · bad-request */
    val err: String? = null, val sha: String? = null, val reason: String? = null,
)

sealed interface MezoNote {
    data class Mirror(val view: MezoView) : MezoNote
    data class Answered(val result: MezoAnswered) : MezoNote
}

object MezoMsgs {
    const val CAP = "mezo"
    const val FORMAT = "vrg-mezo-mirror"
    const val VERSION = 1
    private val ID = Regex("^(?:link|launch):[A-Za-z0-9_-]{6,80}$")
    private val SHA = Regex("^[0-9a-f]{12}$")
    private val CHOICES = setOf("A", "B", "C")

    fun mirror(): String = RelayMsgs.build("mezo.mirror", JSONObject(), "relay")

    /** Null for an answer not of the board's shape (the relay and the board check it again). The note is cut to 200 characters. */
    fun answer(id: String, sha: String, choice: String, note: String = ""): String? =
        if (ID.matches(id) && SHA.matches(sha) && choice in CHOICES)
            RelayMsgs.build("mezo.answer", JSONObject().put("id", id).put("sha", sha).put("choice", choice).apply {
                note.trim().take(200).takeIf { it.isNotEmpty() }?.let { put("note", it) }
            }, "relay")
        else null

    private fun str(o: JSONObject?, k: String, max: Int = 200): String =
        if (o == null || !o.has(k) || o.isNull(k)) "" else o.optString(k).take(max)

    private fun intOrNull(o: JSONObject, k: String): Int? = if (o.has(k) && !o.isNull(k)) o.optInt(k) else null

    private fun <T> objects(a: JSONArray?, f: (JSONObject) -> T?): List<T> = buildList {
        if (a != null) for (i in 0 until a.length()) a.optJSONObject(i)?.let(f)?.let(::add)
    }

    private fun checks(a: JSONArray?) = objects(a) { c ->
        val st = str(c, "state").takeIf { it in setOf("go", "warn", "nogo", "info") } ?: return@objects null
        MezoCheck(str(c, "id", 40), st, str(c, "hu"))
    }

    private fun decision(o: JSONObject): MezoDecision? {
        val id = str(o, "id", 90).takeIf { ID.matches(it) } ?: return null
        val sha = str(o, "sha", 12).takeIf { SHA.matches(it) } ?: return null
        val opts = objects(o.optJSONArray("options")) { x ->
            str(x, "key", 1).takeIf { it in CHOICES }?.let { MezoOption(it, str(x, "hu", 60), x.optBoolean("default", false)) }
        }
        if (opts.isEmpty()) return null
        return MezoDecision(id, sha, str(o, "title", 60), str(o, "state", 20), str(o, "hu", 40), str(o, "why", 120), str(o, "question", 120), opts, checks(o.optJSONArray("checks")))
    }

    /** The mirror itself; null for another format or version (the house rule on `{format, version}`). */
    fun parseMirror(m: JSONObject?): MezoMirror? {
        if (m == null || m.optString("format") != FORMAT || m.optInt("version", -1) != VERSION) return null
        val band = m.optJSONObject("band")
        val counts = band?.optJSONObject("counts")
        val pf = m.optJSONObject("preflight")
        val nt = m.optJSONObject("night")
        return MezoMirror(
            at = str(m, "at", 40),
            counts = MezoRules.TRIAGE.map { it to (counts?.optInt(it, 0) ?: 0) },
            look = band?.optInt("look", 0) ?: 0,
            top = objects(m.optJSONArray("top")) { r ->
                MezoRow(str(r, "kind", 10), str(r, "id", 90), str(r, "title", 80), str(r, "state", 20), str(r, "ink", 10), str(r, "hu", 40), str(r, "why", 120),
                    intOrNull(r, "contextPct"), intOrNull(r, "huf"), intOrNull(r, "turns"))
            }.take(6),
            decisions = objects(m.optJSONArray("decisions"), ::decision),
            preflight = pf?.let { p -> str(p, "verdict").takeIf { it in setOf("go", "hold", "nogo") }?.let { MezoPreflight(str(p, "pack", 60), it, checks(p.optJSONArray("checks")), str(p, "at", 40)) } },
            night = nt?.let { MezoNight(it.optInt("total", 0), it.optInt("done", 0), it.optBoolean("stop", false), it.optBoolean("finished", false)) },
            contain = objects(m.optJSONArray("contain")) { c ->
                MezoContain(str(c, "id", 40), str(c, "title", 80), str(c, "state", 10), c.optInt("files", 0), c.optInt("insertions", 0), c.optInt("deletions", 0))
            },
        )
    }

    fun parse(raw: String): MezoNote? {
        val m = try { JSONObject(raw) } catch (e: Exception) { return null }
        if (m.optString("from") != "relay") return null
        val p = m.optJSONObject("payload") ?: return null
        val ok = p.optBoolean("ok", false)
        return when (m.optString("type")) {
            "mezo" -> {
                val mirror = if (ok) parseMirror(p.optJSONObject("mirror")) else null
                MezoNote.Mirror(MezoView(ok && mirror != null, p.optBoolean("on", false), p.optBoolean("trusted", true), mirror,
                    str(p, "reason").ifEmpty { if (ok && mirror == null) "A Vezérlőmező tükre ismeretlen formátumú (frissítsd a VRG Mobile-t)." else null }))
            }
            "mezo.answered" -> MezoNote.Answered(MezoAnswered(
                ok, str(p, "id", 90).ifEmpty { null }, str(p, "choice", 1).ifEmpty { null }, p.optBoolean("applied", false), str(p, "hu"),
                str(p, "err", 20).ifEmpty { null }, str(p, "sha", 12).takeIf { SHA.matches(it) }, str(p, "reason").ifEmpty { null },
            ))
            else -> null
        }
    }
}

object MezoRules {
    /** The board's triage states, most urgent first (Vezerlomezo/model.js TRIAGE_ORDER). */
    val TRIAGE = listOf("blocked", "burning", "stalled", "stopping", "working", "done", "idle")
    private val HU = mapOf("blocked" to "elakadt", "burning" to "éget", "stalled" to "áll", "stopping" to "leáll", "working" to "dolgozik", "done" to "kész", "idle" to "tétlen")
    fun label(state: String): String = HU[state] ?: state

    fun verdict(v: String): String = when (v) { "go" -> "GO"; "hold" -> "TARTÁS"; else -> "NO-GO" }

    /** Decisions not seen before (a new id): each posts one notification. */
    fun fresh(seen: Set<String>, m: MezoMirror): List<MezoDecision> = m.decisions.filter { it.id !in seen }

    /** At night (22:00–07:00) a notification is silent, unless a session is blocked (it waits on the Founder). */
    fun silent(d: MezoDecision, hour: Int): Boolean = (hour >= 22 || hour < 7) && d.state != "blocked"

    fun nightLine(n: MezoNight?): String = when {
        n == null -> "Nincs éjszakai futás."
        n.finished -> "Az éjszaka kész: ${n.done}/${n.total} rész."
        n.stop -> "Az éjszaka leállítva: ${n.done}/${n.total} rész."
        else -> "Éjszaka fut: ${n.done}/${n.total} rész."
    }

    fun containLine(c: MezoContain): String = when (c.state) {
        "kesz" -> "${c.title}: kész, ${c.files} fájl (+${c.insertions} −${c.deletions}); a javítás a PC-n vár átnézésre."
        "hiba" -> "${c.title}: hiba; a PC-n nézd meg az outboxot."
        "fut" -> "${c.title}: fut a karanténban."
        else -> "${c.title}: vár."
    }

    /** What a finished answer says on the card: the board's own words, or the reason the relay gave. */
    fun answerLine(a: MezoAnswered): String = when {
        a.ok && a.applied -> "Alkalmazva. " + a.hu
        a.err == "changed" -> a.hu.ifEmpty { "A helyzet közben változott." } + " Frissítve: nézd meg újra."
        else -> a.hu.ifEmpty { a.reason ?: "Nem sikerült." }
    }
}
