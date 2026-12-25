package hu.vrg.mobile.kit.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.theme.vrgBorder

// The decision card (WP M75 Mező; M74 Átnézés reuses it, MULTI-LEVEL-CONTROL §4.4): a question, its A/B/C choices with the default
// outlined, a note, and Döntöm. Two steps on purpose: a letter is only picked by a tap, and nothing is sent until Döntöm, so a
// pocket tap cannot stop a run or start one. The card never decides by itself and never re-sends: the caller sends and shows what
// came back in [status]. The note can be dictated (🎤, P10): the text lands in the field, where it can be read and fixed first.

/** One choice. [acts] = it changes something on the PC (stop, start): marked ⚠ on its chip. */
data class DecisionChoice(val key: String, val label: String, val default: Boolean = false, val acts: Boolean = false)

/** Where an answer is: nothing sent yet, sent and waiting, or the PC's word on it ([ok] false = refused or failed). */
sealed interface DecisionStatus {
    data object Open : DecisionStatus
    data object Sent : DecisionStatus
    data class Done(val ok: Boolean, val text: String) : DecisionStatus
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun DecisionCard(
    title: String,
    question: String,
    choices: List<DecisionChoice>,
    status: DecisionStatus,
    modifier: Modifier = Modifier,
    badge: String = "",
    why: String = "",
    details: List<String> = emptyList(),
    onDecide: (key: String, note: String) -> Unit,
) {
    var picked by remember(title, question) { mutableStateOf<String?>(null) }
    var note by remember(title, question) { mutableStateOf("") }
    var noMic by remember { mutableStateOf(false) }
    // 🎤 (P10): the phone's speech service fills the note, added after what is typed; still nothing is sent before Döntöm
    val dictate = rememberDictation("Mondd a megjegyzést", feature = "decision") { said -> note = (if (note.isBlank()) said else note.trimEnd() + " " + said).take(200) }
    val shape = RoundedCornerShape(Melyviz.radius)
    Column(modifier.fillMaxWidth().padding(top = 10.dp).background(Melyviz.surface, shape).vrgBorder(1.dp, Melyviz.sand, shape).padding(12.dp)) {
        if (badge.isNotEmpty()) Text(badge, style = Melyviz.small.copy(letterSpacing = 1.4.sp, color = Melyviz.sand))
        Text(title, style = Melyviz.label, modifier = Modifier.padding(top = 2.dp))
        if (why.isNotEmpty()) Text(why, style = Melyviz.small, modifier = Modifier.padding(top = 2.dp))
        details.forEach { Text("· $it", style = Melyviz.small.copy(fontSize = 10.sp), modifier = Modifier.padding(top = 2.dp)) }
        Text(question, style = Melyviz.label.copy(color = Melyviz.ink), modifier = Modifier.padding(top = 8.dp))
        // the letters wrap at large font sizes (UI-CHECKLIST 4.5); the default is marked in words as well as drawn outlined
        FlowRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            choices.forEach { c ->
                VrgChip((if (c.acts) "⚠ " else "") + "${c.key} · ${c.label}" + if (c.default) " (alap)" else "", selected = picked == c.key,
                    enabled = status != DecisionStatus.Sent) { picked = c.key }
            }
        }
        OutlinedTextField(
            value = note, onValueChange = { note = it.take(200) }, singleLine = false, maxLines = 3,
            modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
            placeholder = { Text("Megjegyzés (nem kötelező; a PC-n a Claude-hoz megy)", style = Melyviz.small) },
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = Melyviz.glow, unfocusedBorderColor = Melyviz.line,
                focusedTextColor = Melyviz.ink, unfocusedTextColor = Melyviz.ink, cursorColor = Melyviz.glow,
            ),
        )
        val p = picked
        FlowRow(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            VrgChip(if (p == null) "Döntöm (válassz betűt)" else "Döntöm: $p", enabled = p != null && status != DecisionStatus.Sent) {
                if (p != null) onDecide(p, note.trim())
            }
            VrgChip("🎤 Diktálás", enabled = status != DecisionStatus.Sent) { noMic = !dictate() }
        }
        if (noMic) Text("Ezen a telefonon nincs beszédfelismerő; írd be a megjegyzést.", style = Melyviz.small, modifier = Modifier.padding(top = 4.dp))
        val line = when (status) {
            DecisionStatus.Open -> null
            DecisionStatus.Sent -> "Elküldve, a PC válaszára vár…"
            is DecisionStatus.Done -> status.text
        }
        if (line != null) Text(line, style = Melyviz.small.copy(color = if (status is DecisionStatus.Done && !status.ok) Melyviz.sand else Melyviz.current),
            modifier = Modifier.padding(top = 6.dp).semantics { liveRegion = LiveRegionMode.Polite })
    }
}
