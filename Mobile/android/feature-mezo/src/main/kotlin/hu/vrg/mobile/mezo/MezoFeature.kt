package hu.vrg.mobile.mezo

import android.app.Application
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.core.InboxEvent
import hu.vrg.mobile.core.InboxKind
import hu.vrg.mobile.core.InboxLevel
import hu.vrg.mobile.core.MezoAnswered
import hu.vrg.mobile.core.MezoDecision
import hu.vrg.mobile.core.MezoMirror
import hu.vrg.mobile.core.MezoMsgs
import hu.vrg.mobile.core.MezoNote
import hu.vrg.mobile.core.MezoRow
import hu.vrg.mobile.core.MezoRules
import hu.vrg.mobile.core.MezoView
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.kit.VrgLog
import hu.vrg.mobile.kit.VrgNotify
import hu.vrg.mobile.kit.relay.LinkState
import hu.vrg.mobile.kit.relay.Relay
import hu.vrg.mobile.kit.relay.Trust
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.theme.vrgBorder
import hu.vrg.mobile.kit.ui.DecisionCard
import hu.vrg.mobile.kit.ui.DecisionChoice
import hu.vrg.mobile.kit.ui.DecisionStatus
import hu.vrg.mobile.kit.ui.FeatureTop
import hu.vrg.mobile.kit.ui.VrgChip
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import java.util.Calendar

// Mező (WP M75): the PC's Vezérlőmező board on the phone. The relay (Mobile\mobile.cmd relay, which runs it with --mezo) asks the
// board at 127.0.0.1:8820 and passes its mirror (`vrg-mezo-mirror` v1, parsed by kit-core MezoMsgs) to a paired phone:
//   Sáv            the triage counts, the "needs a look" count large
//   Döntéskártyák  the board's decisions: a stuck linked session (B stops that turn, C every live one; A lets it run) and, since
//                  Vezérlőmező P9, a pack the Founder offered from the PC page (A starts it on the PC, B not yet, C withdraws it).
//                  kit's DecisionCard: a letter, a note, then Döntöm; nothing is sent on a single tap, and a refused answer
//                  (the board's view changed) refreshes the mirror and shows the card again, never re-sends by itself.
//   Futás          the most urgent rows, in their board colour
//   Előfelvétel    the page's pack and preflight verdict, read only
//   Éjszaka, Karantén   one line each; a finished karantén run waits for review on the PC (patches are never applied from here)
// A new decision posts one notification (silent at night unless a session is blocked). The phone sends a decision id, the sha it
// was shown, a letter and a note; never a command, a path or a prompt.

object MezoFeature : VrgFeature {
    override val info = Catalogue.MEZO
    private const val TAG = "mezo"
    private const val REFRESH_MS = 8_000L
    /** In the background (screen closed, app alive) the mirror is read less often, for the notifications only. */
    private const val BACKGROUND_MS = 30_000L
    private const val NO_ANSWER = "A relé nem válaszolt; --mezo kapcsolóval fut? (Mobile\\mobile.cmd relay)"

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    val view = MutableStateFlow<MezoView?>(null)
    val busy = MutableStateFlow(false)
    val unanswered = MutableStateFlow(false)
    /** Decision id → where its answer is (the card's state line). */
    val answers = MutableStateFlow<Map<String, DecisionStatus>>(emptyMap())
    private val notes = MutableSharedFlow<String>(extraBufferCapacity = 4)
    private var timeout: Job? = null
    private var app: Application? = null
    private val seen = mutableSetOf<String>()
    private var primed = false
    @Volatile private var onScreen = false

    override fun init(app: Application) {
        this.app = app
        Relay.addCaps(listOf(MezoMsgs.CAP))
        scope.launch { Relay.incoming.collect(::onMessage) }
        // the notifications: read the mirror now and then while the app lives, the phone is trusted and the relay runs with --mezo
        scope.launch {
            while (true) {
                delay(BACKGROUND_MS)
                if (!onScreen && Relay.trust.value == Trust.TRUSTED && view.value?.on != false) Relay.send(MezoMsgs.mirror())
            }
        }
    }

    private fun onMessage(raw: String) {
        when (val n = MezoMsgs.parse(raw) ?: return) {
            is MezoNote.Mirror -> {
                timeout?.cancel(); busy.value = false; unanswered.value = false
                view.value = n.view
                n.view.mirror?.let(::notifyNew)
                // a card whose decision is gone keeps no stale state
                val live = n.view.mirror?.decisions?.map { it.id }?.toSet() ?: emptySet()
                answers.value = answers.value.filterKeys { it in live || answers.value[it] is DecisionStatus.Done }
            }
            is MezoNote.Answered -> onAnswered(n.result)
        }
    }

    private fun onAnswered(a: MezoAnswered) {
        val id = a.id ?: return
        answers.value = answers.value + (id to DecisionStatus.Done(a.ok && a.applied, MezoRules.answerLine(a)))
        if (!a.ok) VrgLog.w(TAG, "answer $id: ${a.err ?: a.reason ?: "?"}")
        // the board's view changed (or the decision is gone): read it again, so the card shows what holds now
        Relay.send(MezoMsgs.mirror())
    }

    /** One notification per decision not seen before; the first mirror after start only primes the list. */
    private fun notifyNew(m: MezoMirror) {
        val fresh = MezoRules.fresh(seen, m)
        seen += m.decisions.map { it.id }
        if (!primed) { primed = true; return }
        val ctx = app ?: return
        if (onScreen) return
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        fresh.forEach { d ->
            val e = InboxEvent(id = "mezo:" + d.id + ":" + d.sha, kind = InboxKind.RELAY, title = "Mező: " + d.title.ifEmpty { d.hu },
                text = listOf(d.hu, d.why).filter { it.isNotEmpty() }.joinToString(" · "), at = System.currentTimeMillis(),
                feature = Catalogue.MEZO.id, level = if (d.state == "blocked") InboxLevel.BAD else InboxLevel.INFO, notify = true)
            VrgNotify.post(ctx, e, silent = MezoRules.silent(d, hour), open = Catalogue.MEZO.id)
        }
    }

    fun refresh() {
        if (Relay.trust.value != Trust.TRUSTED) return
        busy.value = true
        unanswered.value = false
        if (!Relay.send(MezoMsgs.mirror())) { busy.value = false; return }
        timeout?.cancel()
        // no silent timeout (UI-CHECKLIST 5.4): a note and a flag, so the screen can say why and offer a retry
        timeout = scope.launch {
            delay(10_000)
            if (busy.value) { busy.value = false; unanswered.value = true; notes.tryEmit(NO_ANSWER) }
        }
    }

    private fun decide(d: MezoDecision, key: String, note: String) {
        val msg = MezoMsgs.answer(d.id, d.sha, key, note) ?: run { notes.tryEmit("Rossz döntés."); return }
        if (!Relay.send(msg)) { notes.tryEmit("Nincs relé kapcsolat."); return }
        answers.value = answers.value + (d.id to DecisionStatus.Sent)
        // a launch re-runs the preflight on the PC: up to 30 s; after that the card says so and may be answered again
        scope.launch {
            delay(40_000)
            if (answers.value[d.id] == DecisionStatus.Sent) answers.value = answers.value + (d.id to DecisionStatus.Done(false, "Nem jött válasz a PC-ről; frissíts, és nézd meg újra."))
        }
    }

    // ---- the screen ---------------------------------------------------------------------------------------------------

    @Composable
    override fun Screen(host: FeatureHost) {
        val now by view.collectAsStateWithLifecycle()
        val loading by busy.collectAsStateWithLifecycle()
        val silent by unanswered.collectAsStateWithLifecycle()
        val link by Relay.state.collectAsStateWithLifecycle()
        val trust by Relay.trust.collectAsStateWithLifecycle()
        LaunchedEffect(Unit) { onScreen = true; try { notes.collect { host.note(it) } } finally { onScreen = false } }
        LaunchedEffect(trust) { if (trust == Trust.TRUSTED) refresh() }
        LaunchedEffect(trust, now?.on == true) { while (trust == Trust.TRUSTED && view.value?.on == true) { delay(REFRESH_MS); Relay.send(MezoMsgs.mirror()) } }

        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
            FeatureTop(host, info, trailing = { VrgChip(if (loading) "…" else "⟳") { refresh() } })
            when {
                link != LinkState.OPEN -> Gate("Nincs relé kapcsolat. Indítsd a relét a PC-n (Mobile\\mobile.cmd relay), és párosítsd a telefont.", host)
                trust == Trust.CHECKING -> Line("Azonosítás…")
                trust != Trust.TRUSTED -> Gate("Ez a telefon nincs párosítva ezzel a PC-vel: a Mezőt csak párosított telefon látja.", host)
                else -> {
                    val v = now
                    when {
                        v == null && loading -> Line("Olvasás…")
                        v == null -> { Line(if (silent) NO_ANSWER else "Még nincs tükör.", warn = true); Row(Modifier.padding(vertical = 6.dp)) { VrgChip("⟳ Újra") { refresh() } } }
                        !v.trusted -> Gate(v.reason ?: "Párosítás kell.", host)
                        else -> {
                            val m = v.mirror   // a property of another module: no smart cast, so a local
                            if (!v.ok || m == null) { Line(v.reason ?: "A Vezérlőmező nem válaszol.", warn = true); Row(Modifier.padding(vertical = 6.dp)) { VrgChip("⟳ Frissítés") { refresh() } } }
                            else Mirror(m)
                        }
                    }
                }
            }
            Text("A döntéseket a PC hajtja végre, és előtte újra ellenőrzi: ha közben változott a helyzet, a kártya frissül.",
                style = Melyviz.small.copy(fontSize = 10.sp, color = Melyviz.faint), modifier = Modifier.padding(vertical = 10.dp))
        }
    }

    @Composable
    private fun Mirror(m: MezoMirror) {
        val states by answers.collectAsStateWithLifecycle()
        Band(m)
        m.decisions.forEach { d ->
            DecisionCard(
                title = d.title.ifEmpty { d.hu }, question = d.question, badge = (if (d.kind == "launch") "INDÍTÁS · " else "MUNKAMENET · ") + d.hu,
                why = d.why, details = d.checks.map { it.hu },
                choices = d.options.map { DecisionChoice(it.key, it.hu, it.default, d.acts(it.key)) },
                status = states[d.id] ?: DecisionStatus.Open,
            ) { key, note -> decide(d, key, note) }
        }
        Section("FUTÁS")
        if (m.top.isEmpty()) Line("Nincs futó munkamenet.")
        m.top.forEach { RowLine(it) }
        Section("ELŐREPÜLÉS")
        val pf = m.preflight
        if (pf == null) Line("A PC lapja 10 perce nem jelentett előrepülést (nyisd meg a Vezérlőmezőt a PC-n).")
        else {
            Text("${pf.pack} · ${MezoRules.verdict(pf.verdict)}", style = Melyviz.label.copy(color = inkOf(when (pf.verdict) { "go" -> "active"; "hold" -> "warn"; else -> "alert" })))
            pf.checks.filter { it.state != "go" }.forEach { Line("· " + it.hu) }
            Line("Indítani a PC-n lehet, vagy ha a PC felajánlja (📱), itt fent egy kártyán.")
        }
        Section("ÉJSZAKA")
        Line(MezoRules.nightLine(m.night))
        Section("KARANTÉN")
        if (m.contain.isEmpty()) Line("Nincs karantén-futás.")
        m.contain.forEach { Line(MezoRules.containLine(it)) }
    }

    @OptIn(ExperimentalLayoutApi::class)
    @Composable
    private fun Band(m: MezoMirror) {
        Card {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(m.look.toString(), style = Melyviz.label.copy(fontSize = 34.sp, color = if (m.look > 0) Melyviz.sand else Melyviz.current),
                    modifier = Modifier.semantics { contentDescription = "${m.look} munkamenet vár rád" })
                Text(if (m.look > 0) "vár rád" else "minden rendben", style = Melyviz.small, modifier = Modifier.padding(start = 10.dp))
            }
            FlowRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                m.counts.filter { it.second > 0 }.forEach { (st, n) -> Text("${MezoRules.label(st)} $n", style = Melyviz.readout.copy(color = inkOf(inkOfState(st)))) }
            }
        }
    }

    @Composable
    private fun RowLine(r: MezoRow) {
        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(8.dp).background(inkOf(r.ink), CircleShape).semantics { contentDescription = r.hu })
            Column(Modifier.weight(1f).padding(start = 8.dp)) {
                Text(r.title.ifEmpty { r.id }, style = Melyviz.label, maxLines = 1, overflow = TextOverflow.Ellipsis)
                val tail = listOfNotNull(r.why.takeIf { it.isNotEmpty() }, r.contextPct?.let { "környezet $it%" }, r.huf?.let { "$it Ft" }, r.turns?.let { "$it kör" })
                if (tail.isNotEmpty()) Text(tail.joinToString(" · "), style = Melyviz.small.copy(fontSize = 10.sp), maxLines = 2)
            }
            Text(r.hu, style = Melyviz.readout.copy(color = inkOf(r.ink)), modifier = Modifier.padding(start = 8.dp))
        }
    }

    private fun inkOfState(st: String) = when (st) { "blocked", "burning" -> "alert"; "stalled", "stopping" -> "warn"; "working" -> "active"; else -> "idle" }
    private fun inkOf(ink: String): Color = when (ink) { "alert" -> Melyviz.coral; "warn" -> Melyviz.sand; "active" -> Melyviz.current; else -> Melyviz.muted }

    @Composable
    private fun Section(t: String) {
        Text(t, style = Melyviz.small.copy(letterSpacing = 1.4.sp, color = Melyviz.glowDim), modifier = Modifier.padding(top = 14.dp, bottom = 2.dp).semantics { heading() })
    }

    @Composable
    private fun Line(t: String, warn: Boolean = false) {
        Text(t, style = Melyviz.small.copy(color = if (warn) Melyviz.sand else Melyviz.muted), modifier = Modifier.padding(top = 4.dp))
    }

    @Composable
    private fun Card(body: @Composable () -> Unit) {
        Column(Modifier.fillMaxWidth().padding(top = 10.dp).background(Melyviz.surface, RoundedCornerShape(Melyviz.radius))
            .vrgBorder(1.dp, Melyviz.lineSoft, RoundedCornerShape(Melyviz.radius)).padding(12.dp)) { body() }
    }

    @Composable
    private fun Gate(text: String, host: FeatureHost) {
        Line(text, warn = true)
        Row(Modifier.padding(vertical = 6.dp)) { VrgChip("QR párosítás ›") { host.open(Catalogue.PAIR.id) } }
    }
}
