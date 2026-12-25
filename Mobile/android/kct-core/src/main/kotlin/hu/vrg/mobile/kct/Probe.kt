package hu.vrg.mobile.kct

// The Felderítés sweep (WP M65 round 2, layer L2 of CAPABILITY-MAP-2026-11-23): GET,<n> for each number, one at a time,
// and everything the watch says while that question is open is noted against it. Only GET (read-only) is ever sent;
// timing and the link live in the Android service, the bookkeeping here.

class Probe(private val numbers: List<Int>) {
    class Result(val n: Int) {
        val replies = mutableListOf<String>()
        val answered: Boolean get() = replies.isNotEmpty()
        /** Did the watch answer this very question (GET,<n>,… or RET,GET,<n>…), not just something else meanwhile? */
        val direct: Boolean get() = replies.any { it.startsWith("GET,$n,") || it == "GET,$n" || it.startsWith("RET,GET,$n") }
    }

    private var at = -1
    val results = mutableListOf<Result>()
    val total: Int get() = numbers.size
    val done: Int get() = results.size
    val current: Int? get() = numbers.getOrNull(at)
    val finished: Boolean get() = at >= numbers.size

    /** The next question's frame, or null at the end. */
    fun next(): ByteArray? {
        at++
        val n = numbers.getOrNull(at) ?: return null
        results += Result(n)
        return Kct.query(n)
    }

    /** Something the watch said while the current question was open (a KCT body, or another frame's header). */
    fun heard(text: String) { results.lastOrNull()?.takeIf { !finished }?.replies?.add(text.take(MAX_REPLY)) }

    /** A plain-text report to copy out: one line per number. */
    fun report(): String = results.joinToString("\n") { r ->
        "GET,${r.n}\t" + (if (r.answered) r.replies.joinToString(" ¦ ") else "—")
    }

    companion object {
        const val MAX_REPLY = 400
        val DEFAULT = (0..99).toList()
    }
}
