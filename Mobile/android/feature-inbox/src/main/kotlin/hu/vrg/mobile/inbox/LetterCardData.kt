package hu.vrg.mobile.inbox

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

// Levél: vrg-card v1, the phone's reader. The format's rules live in Levelezo/card/format.js; this is the same
// list of refusals in Kotlin (LetterCardDataTest reads the same example files). No Android here.

data class LetterLink(val text: String, val url: String)

data class LetterSide(val lines: List<String>, val links: List<LetterLink>)

data class LetterCardData(
    val id: String,
    val from: String,
    val to: String,
    val date: String,
    /** 0xRRGGBB */
    val accent: Int,
    val crt: Boolean,
    val front: LetterSide,
    val back: LetterSide?,
) {
    val title: String get() = front.lines.firstOrNull { it.isNotBlank() } ?: id

    /** What the list and a phone notification say instead of the card's JSON. */
    val preview: String get() = "Levél: $from → $to"

    companion object {
        private const val MAX_CHARS = 32768
        private val TOP = setOf("format", "version", "id", "from", "to", "date", "accent", "style", "front", "back")
        private val ID = Regex("""[A-Za-z0-9][A-Za-z0-9._-]{0,63}""")
        private val ACCENT = Regex("""#[0-9a-fA-F]{6}""")
        private val DATE = Regex("""\d{4}-\d{2}-\d{2}""")
        private val CONTROL = Regex("""[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]""")
        private val URL = Regex("""(https?://[^\s/?#@\\]+([/?#]\S*)?|mailto:[^\s?#]+@\S+)""", RegexOption.IGNORE_CASE)

        /** The card in [text], or null: not a card, or one the format refuses. */
        fun parse(text: String): LetterCardData? {
            // most inbox texts are not JSON at all: decide cheaply
            if (text.length > MAX_CHARS || !text.trimStart().startsWith("{") || !text.contains("vrg-card")) return null
            return try { read(JSONObject(text)) } catch (e: Exception) { null }
        }

        private fun read(o: JSONObject): LetterCardData {
            require(o.opt("format") == "vrg-card")
            require((o.opt("version") as? Number)?.toDouble() == 1.0)
            only(o, TOP)
            val id = str(o, "id", 64)
            require(ID.matches(id))
            val date = str(o, "date", 10)
            require(DATE.matches(date))
            LocalDate.parse(date)                       // throws on 2026-02-30
            val accent = str(o, "accent", 7)
            require(ACCENT.matches(accent))
            val style = str(o, "style", 5)
            require(style == "plain" || style == "crt")
            return LetterCardData(
                id, str(o, "from", 80), str(o, "to", 80), date, accent.substring(1).toInt(16), style == "crt",
                side(o.getJSONObject("front")), if (o.has("back")) side(o.getJSONObject("back")) else null,
            )
        }

        private fun only(o: JSONObject, allowed: Set<String>) = o.keys().forEach { require(it in allowed) }

        private fun str(o: JSONObject, key: String, max: Int, blankOk: Boolean = false): String {
            val s = o.opt(key) as? String ?: throw IllegalArgumentException(key)
            require(s.length <= max && !CONTROL.containsMatchIn(s) && (blankOk || s.isNotBlank()))
            return s
        }

        private fun side(o: JSONObject): LetterSide {
            only(o, setOf("lines", "links"))
            val lines = o.getJSONArray("lines")
            require(lines.length() in 1..40)
            val links = if (o.has("links")) o.getJSONArray("links") else JSONArray()
            require(links.length() <= 8)
            return LetterSide(
                (0 until lines.length()).map { i ->
                    val s = lines.opt(i) as? String ?: throw IllegalArgumentException("line")
                    require(s.length <= 200 && !CONTROL.containsMatchIn(s))
                    s
                },
                (0 until links.length()).map { i ->
                    val l = links.getJSONObject(i)
                    only(l, setOf("text", "url"))
                    val url = str(l, "url", 2048)
                    require(URL.matches(url))
                    LetterLink(str(l, "text", 80), url)
                },
            )
        }
    }
}
