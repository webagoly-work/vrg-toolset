package hu.vrg.mobile.kit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import hu.vrg.mobile.core.Notebook
import hu.vrg.mobile.kit.theme.Melyviz

// The Markdown reader (M69's Olvasó, moved here from feature-notes so Átnézés M74 shares it, MULTI-LEVEL-CONTROL §4.4): headings,
// bullets, quotes, **bold**, `code`, fenced code, tables as wrapped rows, tappable tasks. Text only: no HTML is ever interpreted, no
// image is fetched, a link is shown as its text. [onTask] null = the tasks tick on screen only (Átnézés: "tappable but local only").

/** The # / ## / ### headings of [body] with their line index, for an outline. Fenced code is skipped. */
fun mdHeadings(body: String): List<Triple<Int, Int, String>> {
    var inCode = false
    return body.lines().mapIndexedNotNull { i, raw ->
        if (raw.trim().startsWith("```")) { inCode = !inCode; return@mapIndexedNotNull null }
        if (inCode) return@mapIndexedNotNull null
        val m = Regex("^(#{1,3})\\s+(.+)$").find(raw) ?: return@mapIndexedNotNull null
        Triple(i, m.groupValues[1].length, m.groupValues[2].replace("**", "").trim())
    }
}

@Composable
fun MdReader(body: String, mono: Boolean = false, scale: Float = 1f, onTask: ((Int) -> Unit)? = null) {
    val base = if (mono) TextStyle(fontFamily = Melyviz.mono, fontSize = (13 * scale).sp, color = Melyviz.ink)
        else Melyviz.label.copy(fontSize = (14 * scale).sp, fontWeight = FontWeight.Normal)
    val taskLines = Notebook.tasks(body).associateBy { it.line }
    val local = remember(body) { mutableStateMapOf<Int, Boolean>() }
    var inCode = false
    Column(Modifier.fillMaxWidth()) {
        body.lines().forEachIndexed { i, raw ->
            if (raw.trim().startsWith("```")) { inCode = !inCode; return@forEachIndexed }
            val t = taskLines[i]
            when {
                inCode -> Text(raw, style = TextStyle(fontFamily = Melyviz.mono, fontSize = (12 * scale).sp, color = Melyviz.ink),
                    modifier = Modifier.fillMaxWidth().background(Melyviz.deep).padding(horizontal = 8.dp))
                t != null -> Row(verticalAlignment = Alignment.CenterVertically) {
                    val done = local[i] ?: t.done
                    Checkbox(done, { if (onTask != null) onTask(i) else local[i] = !done },
                        colors = CheckboxDefaults.colors(checkedColor = Melyviz.glow, uncheckedColor = Melyviz.line, checkmarkColor = Melyviz.onGlow))
                    Text(mdInline(t.text), style = base.copy(color = if (done) Melyviz.faint else Melyviz.ink))
                }
                raw.startsWith("### ") -> Text(mdInline(raw.drop(4)), style = base.copy(fontWeight = FontWeight.SemiBold), modifier = Modifier.padding(top = 6.dp))
                raw.startsWith("## ") -> Text(mdInline(raw.drop(3)), style = base.copy(fontWeight = FontWeight.Bold, fontSize = (15 * scale).sp), modifier = Modifier.padding(top = 8.dp))
                raw.startsWith("# ") -> Text(mdInline(raw.drop(2)), style = base.copy(fontWeight = FontWeight.Bold, fontSize = (17 * scale).sp), modifier = Modifier.padding(top = 10.dp))
                // a table: the separator row goes, each row wraps as "cell · cell · cell" (a wide table never scrolls sideways)
                raw.trimStart().startsWith("|") -> if (!Regex("^\\s*\\|[\\s:|-]+\\|?\\s*$").matches(raw)) {
                    val cells = raw.trim().trim('|').split('|').map { it.trim() }.filter { it.isNotEmpty() }
                    Text(mdInline(cells.joinToString("  ·  ")), style = base.copy(fontSize = (12.5f * scale).sp),
                        modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp).background(Melyviz.surface).padding(horizontal = 6.dp, vertical = 3.dp))
                }
                raw.trimStart().startsWith("- ") || raw.trimStart().startsWith("* ") ->
                    Text(mdInline("•  " + raw.trimStart().drop(2)), style = base, modifier = Modifier.padding(start = 8.dp))
                raw.startsWith("> ") -> Text(mdInline(raw.drop(2)), style = base.copy(color = Melyviz.muted), modifier = Modifier.padding(start = 10.dp))
                raw.isBlank() -> Spacer(Modifier.height(6.dp))
                else -> Text(mdInline(raw), style = base)
            }
        }
    }
}

/** **bold**, `code`, and [text](url) shown as its text (links are never opened from a reader). */
fun mdInline(s: String) = buildAnnotatedString {
    var i = 0
    while (i < s.length) {
        when {
            s.startsWith("**", i) && s.indexOf("**", i + 2) > i + 2 -> {
                val e = s.indexOf("**", i + 2)
                withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(s.substring(i + 2, e)) }; i = e + 2
            }
            s[i] == '`' && s.indexOf('`', i + 1) > i + 1 -> {
                val e = s.indexOf('`', i + 1)
                withStyle(SpanStyle(fontFamily = FontFamily.Monospace)) { append(s.substring(i + 1, e)) }; i = e + 1
            }
            s[i] == '[' && s.indexOf("](", i) > i && s.indexOf(')', s.indexOf("](", i)) > 0 -> {
                val m = s.indexOf("](", i); val e = s.indexOf(')', m)
                withStyle(SpanStyle(color = Melyviz.current)) { append(s.substring(i + 1, m)) }; i = e + 1
            }
            else -> { append(s[i]); i++ }
        }
    }
}
