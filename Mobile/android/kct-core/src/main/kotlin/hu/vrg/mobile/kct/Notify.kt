package hu.vrg.mobile.kct

import java.net.URLDecoder
import java.net.URLEncoder

// Q5 (WP M65 round 2): which phone notifications go to the watch, with which sound and how they look there. Pure Kotlin,
// so the matching is unit-tested; the Android listener (feature-watch) only feeds it and acts on the answer.
//
// A rule belongs to one app. It may narrow to the app's own Android channel (e.g. Viber "messages" vs "calls"), to a word
// in the title or text, and to a sender (a word in the title, where messengers put the sender). The most specific
// matching rule wins, so a narrow rule can make an exception to a broad one ("Viber: to the watch" + "Viber, group X:
// nothing"). Without a matching rule a notification is left alone.

data class NotifyRule(
    val id: String,
    val pkg: String,
    val appLabel: String,
    /** The app's Android channel id; null = any channel. */
    val channel: String? = null,
    /** A word in the title or the text (case-insensitive); null = any. */
    val keyword: String? = null,
    /** A word in the title (the sender in messengers); null = any. */
    val sender: String? = null,
    val toWatch: Boolean = true,
    /** false: the watch shows only "új értesítés", not the text (privacy). */
    val showText: Boolean = true,
    /** Put before the title on the watch, e.g. "MUNKA", so kinds are told apart at a glance. */
    val prefix: String = "",
    /** "vrg:<name>" (a built-in VRG sound), "uri:<content or ringtone uri>" or null (no sound of ours). */
    val sound: String? = null,
    /** Play on the alarm stream: heard even when the phone is on silent (pager-type alerts). */
    val loud: Boolean = false,
    val enabled: Boolean = true,
) {
    /** How narrow the rule is: 0 = the whole app. */
    val specificity: Int get() = listOf(channel, keyword, sender).count { !it.isNullOrBlank() }

    /** A one-line summary for the rule list. */
    fun kind(): String = listOfNotNull(
        channel?.takeIf { it.isNotBlank() }?.let { "csatorna: $it" },
        keyword?.takeIf { it.isNotBlank() }?.let { "szó: $it" },
        sender?.takeIf { it.isNotBlank() }?.let { "feladó: $it" },
    ).joinToString(" · ").ifEmpty { "minden értesítése" }
}

/** One posted notification, as much as the rules need. */
data class Incoming(
    val pkg: String,
    val channel: String?,
    val title: String,
    val text: String,
    val atMs: Long,
)

/** What to do with a notification. */
data class NotifyAction(val rule: NotifyRule, val watchTitle: String?, val watchText: String?)

object NotifyRules {
    const val HIDDEN_TEXT = "új értesítés"

    fun match(rules: List<NotifyRule>, n: Incoming): NotifyRule? = rules
        .filter { it.enabled && it.pkg == n.pkg }
        .filter { r -> r.channel.isNullOrBlank() || r.channel == n.channel }
        .filter { r -> r.keyword.isNullOrBlank() || has(n.title, r.keyword) || has(n.text, r.keyword) }
        .filter { r -> r.sender.isNullOrBlank() || has(n.title, r.sender) }
        .maxByOrNull { it.specificity }          // the first of the most specific ones (maxBy keeps the first maximum)

    /** The rule's answer: the watch's title / text (null = not to the watch). */
    fun decide(rules: List<NotifyRule>, n: Incoming): NotifyAction? {
        val r = match(rules, n) ?: return null
        if (!r.toWatch) return NotifyAction(r, null, null)
        val base = n.title.ifBlank { r.appLabel }
        val title = if (r.prefix.isBlank()) base else "${r.prefix.trim()} · $base"
        val text = if (r.showText) n.text.take(MAX_TEXT) else HIDDEN_TEXT
        return NotifyAction(r, title.take(MAX_TITLE), text)
    }

    const val MAX_TITLE = 60
    const val MAX_TEXT = 240

    private fun has(s: String, word: String) = s.contains(word.trim(), ignoreCase = true)

    // ---- storage: one rule per line, fields URL-encoded and tab-separated (no JSON library needed on the JVM) ---------

    private val FIELDS = 12

    fun encode(rules: List<NotifyRule>): String = rules.joinToString("\n") { r ->
        listOf(r.id, r.pkg, r.appLabel, r.channel ?: "", r.keyword ?: "", r.sender ?: "", r.toWatch.b(), r.showText.b(),
            r.prefix, r.sound ?: "", r.loud.b(), r.enabled.b()).joinToString("\t") { URLEncoder.encode(it, "UTF-8") }
    }

    fun decode(s: String?): List<NotifyRule> = s.orEmpty().lines().filter { it.isNotBlank() }.mapNotNull { line ->
        val f = line.split('\t').map { URLDecoder.decode(it, "UTF-8") }
        if (f.size < FIELDS || f[0].isBlank() || f[1].isBlank()) return@mapNotNull null
        NotifyRule(
            id = f[0], pkg = f[1], appLabel = f[2], channel = f[3].ifEmpty { null }, keyword = f[4].ifEmpty { null },
            sender = f[5].ifEmpty { null }, toWatch = f[6] == "1", showText = f[7] == "1", prefix = f[8],
            sound = f[9].ifEmpty { null }, loud = f[10] == "1", enabled = f[11] == "1",
        )
    }

    private fun Boolean.b() = if (this) "1" else "0"
}

/**
 * Drops what should not reach the watch twice: the same notification re-posted with the same text (progress updates,
 * a messenger re-posting its summary) within [windowMs].
 */
class NotifyDedupe(private val windowMs: Long = 3_000) {
    private val seen = HashMap<String, Long>()

    fun fresh(n: Incoming): Boolean {
        val key = "${n.pkg}|${n.channel}|${n.title}|${n.text}"
        val last = seen[key]
        seen.entries.removeAll { n.atMs - it.value > windowMs * 10 }
        seen[key] = n.atMs
        return last == null || n.atMs - last > windowMs
    }
}
