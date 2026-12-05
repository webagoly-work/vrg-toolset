package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

// Átnézés (WP M74; MULTI-LEVEL-CONTROL §3.1, §3.2, §4.4): the .md files the PC pushes for review, as plain rules. The PC's push tool
// (tools/review/push.js) writes `vrg-review-item` v1 files; the relay (relay-review.js) lists them to a paired phone, hands a body over
// the same socket, and takes an answer to one of an item's A/B/C decisions. The answer is bound to the sha of the text the Founder
// read and to a fresh nonce, and is HELD on the PC until it is confirmed there (CTL-Q1, B first): tools/review/apply.js then writes it
// under its question and the next list says "alkalmazva". Offline answers wait in a queue and go when the relay is back.
//
//   review.list            -> review {ok, items:[header], roots:[{id,label}]}
//   review.body {id}       -> review.body {ok, id, sha256, md}
//   review.answer {item, itemSha, decision, option, note, nonce} -> review.answered {ok, state:'held'} | {ok:false, code, reason}
//   review.seen {id} · review.browse {root, rel} · review.request {root, rel} -> review.requested {ok, id}
//   PC -> phone: review {id, kind, title} (no ok field) = a new item

data class ReviewOption(val key: String, val text: String, val default: Boolean)

data class ReviewDecision(val id: String, val question: String, val options: List<ReviewOption>) {
    val defaultKey: String get() = options.firstOrNull { it.default }?.key ?: options.first().key
}

/** The PC's word on the newest answer to one decision: held (waits for the PC) · applied · refused · stale. */
data class ReviewAnswerState(val decision: String, val option: String, val note: String, val at: String, val state: String)

data class ReviewItem(
    val id: String, val kind: String, val title: String, val at: String, val sha: String, val bytes: Int, val source: String,
    val decisions: List<ReviewDecision>, val answers: List<ReviewAnswerState>, val seen: Boolean,
) {
    fun answerOf(decision: String): ReviewAnswerState? = answers.firstOrNull { it.decision == decision }
    /** Decisions nobody has answered yet (a refused or stale answer leaves it open). */
    val open: Int get() = decisions.count { d -> answerOf(d.id)?.state.let { it != "held" && it != "applied" } }
}

data class ReviewRoot(val id: String, val label: String)
data class ReviewFile(val name: String, val bytes: Int)

data class ReviewList(val ok: Boolean, val trusted: Boolean, val items: List<ReviewItem>, val roots: List<ReviewRoot>, val reason: String?)
data class ReviewBody(val ok: Boolean, val id: String?, val sha: String?, val md: String, val reason: String?)
data class ReviewAnswered(val ok: Boolean, val item: String?, val decision: String?, val option: String?, val state: String?, val code: Int, val reason: String?)
data class ReviewBrowse(val ok: Boolean, val root: String, val rel: String, val dirs: List<String>, val files: List<ReviewFile>, val reason: String?)
data class ReviewRequested(val ok: Boolean, val id: String?, val skipped: Boolean, val reason: String?)
data class ReviewNew(val id: String, val kind: String, val title: String)

sealed interface ReviewNote {
    data class Listed(val list: ReviewList) : ReviewNote
    data class Body(val body: ReviewBody) : ReviewNote
    data class Answered(val result: ReviewAnswered) : ReviewNote
    data class Browsed(val result: ReviewBrowse) : ReviewNote
    data class Requested(val result: ReviewRequested) : ReviewNote
    data class Added(val item: ReviewNew) : ReviewNote
}

object ReviewMsgs {
    const val CAP = "review"
    const val ITEM_FORMAT = "vrg-review-item"
    const val VERSION = 1
    val ITEM_ID = Regex("^ri-[a-z0-9][a-z0-9-]{3,90}$")
    val DECISION_ID = Regex("^[A-Za-z0-9][A-Za-z0-9._-]{1,40}$")
    val SHA = Regex("^[0-9a-f]{64}$")
    val NONCE = Regex("^[0-9a-f]{16,64}$")
    private val KEY = Regex("^[A-F]$")
    private val ROOT = Regex("^[a-z][a-z0-9-]{0,20}$")
    val KINDS = listOf("brief", "report", "decision", "plan", "log")

    fun list(): String = RelayMsgs.build("review.list", JSONObject(), "relay")
    fun body(id: String): String? = if (ITEM_ID.matches(id)) RelayMsgs.build("review.body", JSONObject().put("id", id), "relay") else null
    fun seen(id: String): String? = if (ITEM_ID.matches(id)) RelayMsgs.build("review.seen", JSONObject().put("id", id), "relay") else null

    /** Null for an answer not of the relay's shape (it checks again). The note is cut to 200 characters. */
    fun answer(a: QueuedAnswer): String? =
        if (ITEM_ID.matches(a.item) && SHA.matches(a.itemSha) && DECISION_ID.matches(a.decision) && KEY.matches(a.option) && NONCE.matches(a.nonce))
            RelayMsgs.build("review.answer", JSONObject().put("item", a.item).put("itemSha", a.itemSha).put("decision", a.decision)
                .put("option", a.option).put("note", a.note.trim().take(200)).put("nonce", a.nonce), "relay")
        else null

    private fun relPath(rel: String) = rel.length <= 300 && rel.split('/').filter { it.isNotEmpty() }.none { it == ".." || it == "." || it.startsWith(".") }
    fun browse(root: String, rel: String): String? =
        if (ROOT.matches(root) && relPath(rel)) RelayMsgs.build("review.browse", JSONObject().put("root", root).put("rel", rel), "relay") else null
    fun request(root: String, rel: String): String? =
        if (ROOT.matches(root) && relPath(rel) && rel.endsWith(".md", ignoreCase = true)) RelayMsgs.build("review.request", JSONObject().put("root", root).put("rel", rel), "relay") else null

    private fun str(o: JSONObject?, k: String, max: Int = 200): String =
        if (o == null || !o.has(k) || o.isNull(k)) "" else o.optString(k).take(max)

    private fun <T> objects(a: JSONArray?, f: (JSONObject) -> T?): List<T> = buildList {
        if (a != null) for (i in 0 until a.length()) a.optJSONObject(i)?.let(f)?.let(::add)
    }

    private fun decision(o: JSONObject): ReviewDecision? {
        val id = str(o, "id", 41).takeIf { DECISION_ID.matches(it) } ?: return null
        val opts = objects(o.optJSONArray("options")) { x -> str(x, "key", 1).takeIf { KEY.matches(it) }?.let { ReviewOption(it, str(x, "text", 400), x.optBoolean("default", false)) } }
            .distinctBy { it.key }
        if (opts.size < 2) return null
        return ReviewDecision(id, str(o, "question", 600), opts)
    }

    /** One item header from the relay's list (or a whole vrg-review-item file: its body sha is read from body.sha256). */
    fun item(o: JSONObject): ReviewItem? {
        val id = str(o, "id", 100).takeIf { ITEM_ID.matches(it) } ?: return null
        val sha = (str(o, "sha256", 64).ifEmpty { str(o.optJSONObject("body"), "sha256", 64) }).takeIf { SHA.matches(it) } ?: return null
        val bytes = if (o.has("bytes")) o.optInt("bytes") else o.optJSONObject("body")?.optInt("bytes") ?: 0
        val source = o.optJSONObject("source")?.let { str(it, "path", 300) } ?: str(o, "source", 300)
        return ReviewItem(
            id, str(o, "kind", 10).takeIf { it in KINDS } ?: "report", str(o, "title", 200).ifEmpty { id }, str(o, "at", 40), sha, bytes, source,
            objects(o.optJSONArray("decisions"), ::decision),
            objects(o.optJSONArray("answers")) { a ->
                val st = str(a, "state", 12).takeIf { it in setOf("held", "applied", "refused", "stale") } ?: return@objects null
                ReviewAnswerState(str(a, "decision", 41), str(a, "option", 1), str(a, "note"), str(a, "at", 40), st)
            },
            o.optBoolean("seen", false),
        )
    }

    /** A vrg-review-item file; null for another format or a newer version (the house rule on `{format, version}`). */
    fun parseItemFile(o: JSONObject?): ReviewItem? =
        if (o == null || o.optString("format") != ITEM_FORMAT || o.optInt("version", -1) !in 1..VERSION) null else item(o)

    fun parse(raw: String): ReviewNote? {
        val m = try { JSONObject(raw) } catch (e: Exception) { return null }
        if (m.optString("from") != "relay") return null
        val p = m.optJSONObject("payload") ?: return null
        val ok = p.optBoolean("ok", false)
        val reason = str(p, "reason").ifEmpty { null }
        return when (m.optString("type")) {
            "review" -> if (!p.has("ok")) {
                val id = str(p, "id", 100).takeIf { ITEM_ID.matches(it) } ?: return null
                ReviewNote.Added(ReviewNew(id, str(p, "kind", 10), str(p, "title", 200)))
            } else ReviewNote.Listed(ReviewList(ok, p.optBoolean("trusted", true),
                if (ok) objects(p.optJSONArray("items"), ::item) else emptyList(),
                objects(p.optJSONArray("roots")) { r -> str(r, "id", 21).takeIf { ROOT.matches(it) }?.let { ReviewRoot(it, str(r, "label", 60)) } },
                reason))
            "review.body" -> {
                val sha = str(p, "sha256", 64).takeIf { SHA.matches(it) }
                ReviewNote.Body(ReviewBody(ok && sha != null, str(p, "id", 100).ifEmpty { null }, sha, if (ok) p.optString("md") else "", reason))
            }
            "review.answered" -> ReviewNote.Answered(ReviewAnswered(ok, str(p, "item", 100).ifEmpty { null }, str(p, "decision", 41).ifEmpty { null },
                str(p, "option", 1).ifEmpty { null }, str(p, "state", 12).ifEmpty { null }, p.optInt("code", 0), reason))
            "review.browse" -> ReviewNote.Browsed(ReviewBrowse(ok, str(p, "root", 21), str(p, "rel", 300),
                (0 until (p.optJSONArray("dirs")?.length() ?: 0)).map { p.getJSONArray("dirs").optString(it).take(120) },
                objects(p.optJSONArray("files")) { f -> str(f, "name", 120).takeIf { it.isNotEmpty() }?.let { ReviewFile(it, f.optInt("bytes", 0)) } },
                reason))
            "review.requested" -> ReviewNote.Requested(ReviewRequested(ok, str(p, "id", 100).ifEmpty { null }, p.optBoolean("skipped", false), reason))
            else -> null
        }
    }
}

/** An answer the phone made; it waits here until the relay has said yes or no. */
data class QueuedAnswer(val item: String, val itemSha: String, val decision: String, val option: String, val note: String, val nonce: String, val at: Long)

data class ReviewQueue(val answers: List<QueuedAnswer> = emptyList()) {
    /** A newer answer to the same decision replaces a queued one (only the last word counts). */
    fun add(a: QueuedAnswer) = ReviewQueue(answers.filterNot { it.item == a.item && it.decision == a.decision } + a)
    fun done(nonce: String) = ReviewQueue(answers.filterNot { it.nonce == nonce })
    fun of(item: String, decision: String) = answers.firstOrNull { it.item == item && it.decision == decision }

    /** Against a fresh list: answers whose item is gone or whose text changed are stale (shown, then dropped). */
    fun prune(list: List<ReviewItem>): Pair<ReviewQueue, List<QueuedAnswer>> {
        val byId = list.associateBy { it.id }
        val (keep, stale) = answers.partition { a -> byId[a.item]?.let { it.sha == a.itemSha && it.decisions.any { d -> d.id == a.decision } } == true }
        return ReviewQueue(keep) to stale
    }

    fun toJson(): String = JSONArray(answers.map { a ->
        JSONObject().put("item", a.item).put("itemSha", a.itemSha).put("decision", a.decision).put("option", a.option).put("note", a.note).put("nonce", a.nonce).put("at", a.at)
    }).toString()

    companion object {
        fun fromJson(s: String?): ReviewQueue = try {
            val a = JSONArray(s ?: "[]")
            ReviewQueue((0 until a.length()).mapNotNull { i ->
                val o = a.optJSONObject(i) ?: return@mapNotNull null
                QueuedAnswer(o.optString("item"), o.optString("itemSha"), o.optString("decision"), o.optString("option"), o.optString("note"), o.optString("nonce"), o.optLong("at"))
                    .takeIf { ReviewMsgs.ITEM_ID.matches(it.item) && ReviewMsgs.NONCE.matches(it.nonce) }
            })
        } catch (e: Exception) { ReviewQueue() }
    }
}

object ReviewRules {
    private val KIND_HU = mapOf("brief" to "Összefoglaló", "report" to "Jelentés", "decision" to "Döntés", "plan" to "Terv", "log" to "Napló")
    fun kindLabel(kind: String) = KIND_HU[kind] ?: kind

    /** Ma / Tegnap / Korábban, by the item's time in [zone]. */
    fun group(at: String, today: LocalDate, zone: ZoneId): String {
        val d = try { Instant.parse(at).atZone(zone).toLocalDate() } catch (e: Exception) { return "Korábban" }
        return when (d) { today -> "Ma"; today.minusDays(1) -> "Tegnap"; else -> "Korábban" }
    }

    /**
     * The phone's list: the PC's fresh list in its order, then the items only the cache has (kept, never deleted on the phone),
     * newest first; one row per id. Archived ids are left out unless [withArchived].
     */
    fun merge(cached: List<ReviewItem>, fresh: List<ReviewItem>, archived: Set<String> = emptySet(), withArchived: Boolean = false): List<ReviewItem> {
        val ids = fresh.map { it.id }.toHashSet()
        val all = fresh.distinctBy { it.id } + cached.filter { it.id !in ids }.distinctBy { it.id }.sortedByDescending { it.at }
        return if (withArchived) all else all.filter { it.id !in archived }
    }

    /** What the card says about an answer, the queue's word first (an answer not yet sent). */
    fun stateLine(queued: QueuedAnswer?, pc: ReviewAnswerState?): String? = when {
        queued != null -> "${queued.option} · elküldésre vár (a relé nem elérhető; magától megy, ha újra van kapcsolat)"
        pc == null -> null
        pc.state == "held" -> "${pc.option} · rögzítve a PC-n; a PC-n megerősítve kerül a döntés alá"
        pc.state == "applied" -> "${pc.option} · alkalmazva: beírva a döntés alá"
        pc.state == "refused" -> "${pc.option} · a PC nem írta be (a kérdés közben megváltozott vagy eldőlt); dönts újra"
        else -> "${pc.option} · elavult: a szöveg azóta változott"
    }

    /** A 24-hex nonce from [bytes] random bytes (the caller passes SecureRandom's). */
    fun nonce(bytes: ByteArray): String = bytes.take(12).joinToString("") { "%02x".format(it) }

    /** The ⚖ badge: open decisions across the list. */
    fun openCount(items: List<ReviewItem>): Int = items.sumOf { it.open }
}
