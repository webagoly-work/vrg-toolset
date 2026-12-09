package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

// Tokenek (WP M76): Claude Code's token use on the paired PC, the parts that are rules rather than Android. The relay
// (Planner/projects/varler-planner/tools/relay-tokens.js) counts today's tokens from every transcript and lists the
// running sessions as SessionWatch sees them; the phone asks every few seconds while the screen is open and every
// minute otherwise, and keeps the last answer as one summary line for the home widget and the Gyorspanel.
//
//   phone ─ tokens.list ─▶ relay ─ tokens{ok, on, at, day, rate, today{tokens, usd, huf, sessions, hours[24], models}, sessions[]}
//
// The cost is an estimate at API list prices: a subscription is not billed per token. Every screen that shows a cost says so.

data class TokenCount(val input: Long, val output: Long, val cacheWrite: Long, val cacheRead: Long) {
    val total: Long get() = input + output + cacheWrite + cacheRead
    /** Share of the input side read from the cache (0…1), or null with no input at all. */
    val cacheHit: Double? get() { val inSide = input + cacheWrite + cacheRead; return if (inSide > 0) cacheRead.toDouble() / inSide else null }

    companion object { val ZERO = TokenCount(0, 0, 0, 0) }
}

data class TokenDay(
    /** yyyy-MM-dd on the PC. */
    val day: String,
    val tokens: TokenCount,
    val usd: Double,
    val huf: Long,
    /** Sessions that wrote anything today. */
    val sessions: Int,
    /** 24 hourly totals, local hours of the PC. */
    val hours: List<Long>,
    val models: List<String>,
)

data class TokenSession(
    /** "A:1a2b3c4d": the account and the first 8 characters of the session id. */
    val id: String,
    val account: String,
    val model: String,
    val project: String,
    val worktree: String,
    val branch: String,
    val title: String,
    val live: Boolean,
    val turns: Int,
    val total: Long,
    val output: Long,
    val usd: Double,
    val huf: Long,
    val contextUsed: Long,
    val contextWindow: Long,
    val contextPct: Double,
    /** The tool it is waiting on, or null. */
    val pending: String?,
)

data class TokenReport(
    val ok: Boolean,
    val trusted: Boolean,
    /** False when the PC's relay runs with --no-tokens. */
    val on: Boolean,
    /** The PC's clock, epoch ms. */
    val at: Long,
    val rate: Double,
    val today: TokenDay?,
    val sessions: List<TokenSession>,
    val reason: String?,
)

object Tokens {
    const val CAP = "tokens"

    /** How often the phone asks: on screen, and in the background while the relay is trusted. */
    const val POLL_SCREEN_MS = 5_000L
    const val POLL_BACKGROUND_MS = 60_000L

    /** A summary older than this is shown as old (the widget greys it), and one older than [MAX_AGE_MS] not at all. */
    const val STALE_MS = 5 * 60_000L
    const val MAX_AGE_MS = 24 * 3600_000L

    /** Where the feature keeps the last summary for the widget and the Gyorspanel: filesDir/[SUMMARY]. */
    const val SUMMARY = "tokens/summary.txt"

    const val ESTIMATE_NOTE = "Becslés API-listaáron; az előfizetés nem tokenenként fizet."

    private val HU = Locale.forLanguageTag("hu-HU")

    /** 950 → "950", 12 400 → "12,4 e", 3 200 000 → "3,2 M", 1 250 000 000 → "1,25 Mrd". */
    fun compact(n: Long): String = when {
        n < 0 -> "0"
        n < 1_000 -> n.toString()
        n < 1_000_000 -> one(n / 1_000.0) + " e"
        n < 1_000_000_000 -> one(n / 1_000_000.0) + " M"
        else -> String.format(HU, "%.2f", n / 1_000_000_000.0) + " Mrd"
    }

    private fun one(v: Double): String = if (v >= 100) String.format(HU, "%.0f", v) else String.format(HU, "%.1f", v)

    /** 3250 → "3 250 Ft" (a narrow space between thousands, as the rest of the app writes forints). */
    fun forint(huf: Long): String {
        val s = Math.max(0, huf).toString()
        val out = StringBuilder()
        s.forEachIndexed { i, c -> if (i > 0 && (s.length - i) % 3 == 0) out.append(' '); out.append(c) }
        return "$out Ft"
    }

    fun dollars(usd: Double): String = if (usd < 10) String.format(Locale.ROOT, "$%.2f", usd) else String.format(Locale.ROOT, "$%.0f", usd)

    /** "41%" with no decimals; under 10 % one decimal ("4,5%"). */
    fun percent(pct: Double): String = if (pct < 10) String.format(HU, "%.1f%%", pct) else String.format(HU, "%.0f%%", pct)

    /** "most", "3 perce", "2 órája", "tegnap óta" — how old a figure is. */
    fun age(ms: Long): String {
        val m = ms / 60_000
        return when {
            ms < 0 -> "most"
            m < 1 -> "most"
            m < 60 -> "$m perce"
            m < 24 * 60 -> "${m / 60} órája"
            else -> "régen"
        }
    }

    /** The busiest context among the running sessions, for the one-line views. */
    fun fullest(sessions: List<TokenSession>): TokenSession? = sessions.filter { it.live }.maxByOrNull { it.contextPct }
        ?: sessions.maxByOrNull { it.contextPct }

    /** The hourly strip scaled to 0…1 for drawing; all zero when nothing was spent. */
    fun bars(hours: List<Long>): List<Float> {
        val h = if (hours.size == 24) hours else List(24) { hours.getOrElse(it) { 0L } }
        val max = h.maxOrNull() ?: 0L
        return if (max <= 0) List(24) { 0f } else h.map { (it.toDouble() / max).toFloat() }
    }

    // ---- the summary the widget and the Gyorspanel read (a file, so the widget works with the app closed) ----

    /** One summary: when the phone got it, and the figures the one-line views show. */
    data class Summary(val savedMs: Long, val total: Long, val huf: Long, val usd: Double, val sessions: Int, val live: Int, val fullestPct: Double?) {
        fun encode(): String = listOf(savedMs, total, huf, usd, sessions, live, fullestPct ?: -1.0).joinToString("|")

        /** "12,4 M token · ~3 250 Ft" */
        fun headline(): String = "${compact(total)} token · ~${forint(huf)}"

        /** "2 fut · kontextus 41% · 3 perce" */
        fun detail(nowMs: Long): String {
            val parts = ArrayList<String>()
            parts += if (live > 0) "$live fut" else "$sessions munkamenet ma"
            fullestPct?.let { parts += "kontextus ${percent(it)}" }
            parts += age(nowMs - savedMs)
            return parts.joinToString(" · ")
        }

        fun stale(nowMs: Long): Boolean = nowMs - savedMs > STALE_MS

        companion object {
            fun decode(s: String?, nowMs: Long): Summary? {
                val p = s?.trim()?.split('|') ?: return null
                if (p.size != 7) return null
                val saved = p[0].toLongOrNull() ?: return null
                if (nowMs - saved > MAX_AGE_MS || saved - nowMs > 60_000) return null
                val pct = p[6].toDoubleOrNull()?.takeIf { it >= 0 }
                return Summary(saved, p[1].toLongOrNull() ?: return null, p[2].toLongOrNull() ?: return null,
                    p[3].toDoubleOrNull() ?: return null, p[4].toIntOrNull() ?: return null, p[5].toIntOrNull() ?: return null, pct)
            }
        }
    }

    /** The summary of a good report, or null (a refused or empty answer keeps the last good one). */
    fun summary(r: TokenReport, nowMs: Long): Summary? {
        if (!r.ok) return null
        val d = r.today ?: return null
        return Summary(nowMs, d.tokens.total, d.huf, d.usd, d.sessions, r.sessions.count { it.live }, fullest(r.sessions)?.contextPct)
    }
}

object TokensMsgs {
    fun list(): String = RelayMsgs.build("tokens.list", JSONObject(), "relay")

    private fun str(o: JSONObject?, k: String): String? =
        if (o == null || !o.has(k) || o.isNull(k)) null else o.optString(k).takeIf { it.isNotEmpty() }

    private fun count(o: JSONObject?): TokenCount = if (o == null) TokenCount.ZERO else TokenCount(
        o.optLong("input", 0).coerceAtLeast(0), o.optLong("output", 0).coerceAtLeast(0),
        o.optLong("cacheWrite", 0).coerceAtLeast(0), o.optLong("cacheRead", 0).coerceAtLeast(0))

    private fun longs(a: JSONArray?): List<Long> = List(24) { i -> (a?.optLong(i, 0) ?: 0L).coerceAtLeast(0) }

    private fun strings(a: JSONArray?): List<String> = buildList { if (a != null) for (i in 0 until a.length()) a.optString(i, "").takeIf { it.isNotEmpty() }?.let(::add) }

    private fun session(o: JSONObject): TokenSession? {
        val id = str(o, "id")?.takeIf { Regex("[AB]:[0-9a-f]{1,8}").matches(it) } ?: return null
        val t = o.optJSONObject("tokens")
        val c = o.optJSONObject("cost")
        val x = o.optJSONObject("context")
        return TokenSession(id, str(o, "account") ?: id.substringBefore(':'), str(o, "model") ?: "", str(o, "project") ?: "",
            str(o, "worktree") ?: "", str(o, "branch") ?: "", (str(o, "title") ?: "").take(90), o.optBoolean("live", false),
            o.optInt("turns", 0), t?.optLong("total", 0) ?: 0, t?.optLong("output", 0) ?: 0,
            c?.optDouble("usd", 0.0) ?: 0.0, c?.optLong("huf", 0) ?: 0,
            x?.optLong("used", 0) ?: 0, x?.optLong("window", 0) ?: 0, (x?.optDouble("pct", 0.0) ?: 0.0).coerceIn(0.0, 100.0),
            str(o, "pending")?.take(40))
    }

    /** The relay's `tokens` answer, or null for any other message. */
    fun parse(raw: String): TokenReport? {
        val m = try { JSONObject(raw) } catch (e: Exception) { return null }
        if (m.optString("from") != "relay" || m.optString("type") != "tokens") return null
        val p = m.optJSONObject("payload") ?: return null
        val ok = p.optBoolean("ok", false)
        val d = p.optJSONObject("today")
        val today = if (ok && d != null) TokenDay(str(p, "day") ?: "", count(d.optJSONObject("tokens")),
            d.optDouble("usd", 0.0).coerceAtLeast(0.0), d.optLong("huf", 0).coerceAtLeast(0), d.optInt("sessions", 0).coerceAtLeast(0),
            longs(d.optJSONArray("hours")), strings(d.optJSONArray("models"))) else null
        val arr = p.optJSONArray("sessions")
        val sessions = buildList { if (arr != null) for (i in 0 until arr.length()) arr.optJSONObject(i)?.let(::session)?.let(::add) }
        return TokenReport(ok, p.optBoolean("trusted", true), p.optBoolean("on", ok), p.optLong("at", 0), p.optDouble("rate", 0.0),
            today, sessions, str(p, "reason"))
    }
}
