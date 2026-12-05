package hu.vrg.mobile.review

import android.app.Application
import android.content.Context
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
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
import hu.vrg.mobile.core.QueuedAnswer
import hu.vrg.mobile.core.ReviewAnswered
import hu.vrg.mobile.core.ReviewBrowse
import hu.vrg.mobile.core.ReviewDecision
import hu.vrg.mobile.core.ReviewItem
import hu.vrg.mobile.core.ReviewMsgs
import hu.vrg.mobile.core.ReviewNote
import hu.vrg.mobile.core.ReviewQueue
import hu.vrg.mobile.core.ReviewRoot
import hu.vrg.mobile.core.ReviewRules
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.kit.VrgLog
import hu.vrg.mobile.kit.VrgNotify
import hu.vrg.mobile.kit.notes.Notes
import hu.vrg.mobile.kit.relay.LinkState
import hu.vrg.mobile.kit.relay.Relay
import hu.vrg.mobile.kit.relay.Trust
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.ui.DecisionCard
import hu.vrg.mobile.kit.ui.DecisionChoice
import hu.vrg.mobile.kit.ui.DecisionStatus
import hu.vrg.mobile.kit.ui.FeatureTop
import hu.vrg.mobile.kit.ui.MdReader
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.kit.ui.mdHeadings
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Calendar

// Átnézés (WP M74; MULTI-LEVEL-CONTROL §4.4): the .md files the PC pushes for review. The PC writes them with tools/review/push.js
// (START → C → N: 4 the morning set, 6 the CTL decisions); the relay (relay-review.js) lists them to this paired phone.
//   Lista        Ma / Tegnap / Korábban; chips Összefoglaló · Jelentés · Döntés · Terv · Napló; a dot = unread; ⚖ n = open decisions.
//                The list and every opened text are kept on the phone (files/review), so they read offline too.
//   Olvasó       kit's MdReader (the Jegyzetek reader, shared): headings, bold, code, lists, tables wrapped, tasks ticked locally.
//   Döntéskártya each decision of the item above its text (kit's DecisionCard: a letter, a note typed or 🎤, then Döntöm). The answer
//                is bound to the sha of the text shown and a fresh nonce; offline it waits in a queue and goes when the relay is back.
//                On the PC it is HELD until confirmed there (CTL-Q1 B-first; START → C → N → 8): then the card says "alkalmazva".
//   Műveletek    Mentés a Jegyzetekbe (origin atnezes) · Megosztás · Archiválás (never deletes) · Kérés a PC-ről (the allow-listed roots)
// A new item posts a notification (silent at night unless it carries a decision). The phone sends an item id, a sha, a decision id,
// a letter, a note and a nonce; never a command or a path outside the PC's own allow-list.

object ReviewFeature : VrgFeature {
    override val info = Catalogue.REVIEW
    private const val TAG = "review"
    private const val NO_ANSWER = "A relé nem válaszolt. Fut a relé a PC-n (Mobile\\mobile.cmd relay)?"

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    val items = MutableStateFlow<List<ReviewItem>>(emptyList())
    val roots = MutableStateFlow<List<ReviewRoot>>(emptyList())
    val reason = MutableStateFlow<String?>(null)
    val busy = MutableStateFlow(false)
    val queue = MutableStateFlow(ReviewQueue())
    val archived = MutableStateFlow<Set<String>>(emptySet())
    val seenHere = MutableStateFlow<Set<String>>(emptySet())
    val bodies = MutableStateFlow<Map<String, String>>(emptyMap())
    /** "<item>|<decision>" → where the answer just sent is. */
    val status = MutableStateFlow<Map<String, DecisionStatus>>(emptyMap())
    val browsed = MutableStateFlow<ReviewBrowse?>(null)
    /** An item to open (a request's result, a notification). */
    val pendingOpen = MutableStateFlow<String?>(null)
    private val notes = MutableSharedFlow<String>(extraBufferCapacity = 4)
    private val cacheRaw = linkedMapOf<String, JSONObject>()
    private var app: Application? = null
    private val random = SecureRandom()
    @Volatile private var onScreen = false

    private fun dir(ctx: Context) = File(ctx.filesDir, "review").also { it.mkdirs() }
    private fun prefs(ctx: Context) = ctx.getSharedPreferences("review", Context.MODE_PRIVATE)

    override fun init(app: Application) {
        this.app = app
        Relay.addCaps(listOf(ReviewMsgs.CAP))
        val p = prefs(app)
        queue.value = ReviewQueue.fromJson(p.getString("queue", null))
        archived.value = p.getStringSet("archived", emptySet())?.toSet() ?: emptySet()
        seenHere.value = p.getStringSet("seen", emptySet())?.toSet() ?: emptySet()
        loadCache(app)
        scope.launch { Relay.incoming.collect(::onMessage) }
        // back in touch with a trusted relay: send what waited, and read the list again
        scope.launch {
            Relay.trust.collect { t -> if (t == Trust.TRUSTED) { flush(); Relay.send(ReviewMsgs.list()) } }
        }
    }

    // ---- the cache: the item headers as the relay sent them, newest first, at most 300 ----

    private fun loadCache(ctx: Context) {
        try {
            val f = File(dir(ctx), "list.json")
            if (!f.exists()) return
            val a = JSONArray(f.readText())
            for (i in 0 until a.length()) a.optJSONObject(i)?.let { o -> o.optString("id").takeIf { it.isNotEmpty() }?.let { cacheRaw[it] = o } }
            items.value = ReviewRules.merge(cacheRaw.values.mapNotNull { ReviewMsgs.item(it) }, emptyList(), archived.value)
        } catch (e: Exception) { VrgLog.w(TAG, "cache: ${e.message}") }
    }

    private fun saveCache(ctx: Context) {
        try {
            val keep = cacheRaw.values.sortedByDescending { it.optString("at") }.take(300)
            File(dir(ctx), "list.json").writeText(JSONArray(keep).toString())
        } catch (e: Exception) { VrgLog.w(TAG, "cache save: ${e.message}") }
    }

    private fun sha256(s: String): String = MessageDigest.getInstance("SHA-256").digest(s.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }

    /** The cached text of [it], when it is the very text the PC listed (its sha). */
    private fun cachedBody(ctx: Context, it: ReviewItem): String? = try {
        val f = File(dir(ctx), it.id + ".md")
        if (f.exists()) f.readText().takeIf { t -> sha256(t) == it.sha } else null
    } catch (e: Exception) { null }

    // ---- the relay ----

    private fun onMessage(raw: String) {
        val n = ReviewMsgs.parse(raw) ?: return
        val ctx = app ?: return
        when (n) {
            is ReviewNote.Listed -> {
                busy.value = false
                if (!n.list.ok) { reason.value = n.list.reason ?: "Az Átnézés nem válaszolt."; return }
                reason.value = null
                roots.value = n.list.roots
                // the raw headers, for the cache (the PC's word replaces the phone's for every id it lists)
                try {
                    val a = JSONObject(raw).getJSONObject("payload").optJSONArray("items") ?: JSONArray()
                    for (i in 0 until a.length()) a.optJSONObject(i)?.let { o -> cacheRaw[o.optString("id")] = o }
                } catch (e: Exception) { /* parsed above already */ }
                saveCache(ctx)
                val cached = cacheRaw.values.mapNotNull { ReviewMsgs.item(it) }
                items.value = ReviewRules.merge(cached, n.list.items, archived.value)
                val (keep, stale) = queue.value.prune(n.list.items)
                if (stale.isNotEmpty()) {
                    setQueue(ctx, keep)
                    stale.forEach { a -> status.value = status.value + ("${a.item}|${a.decision}" to DecisionStatus.Done(false, "${a.option} · elavult: a szöveg azóta változott a PC-n, a válasz nem ment el.")) }
                }
            }
            is ReviewNote.Body -> {
                val b = n.body
                val id = b.id ?: return
                val it = items.value.firstOrNull { x -> x.id == id }
                if (!b.ok || it == null || b.sha != it.sha || sha256(b.md) != it.sha) { notes.tryEmit(b.reason ?: "A szöveg nem egyezik a listával; frissíts."); return }
                try { File(dir(ctx), "$id.md").writeText(b.md) } catch (e: Exception) { VrgLog.w(TAG, "body save: ${e.message}") }
                bodies.value = bodies.value + (id to b.md)
            }
            is ReviewNote.Answered -> onAnswered(ctx, n.result)
            is ReviewNote.Browsed -> { if (n.result.ok) browsed.value = n.result else notes.tryEmit(n.result.reason ?: "Nem nyitható.") }
            is ReviewNote.Requested -> {
                val r = n.result
                if (!r.ok || r.id == null) { notes.tryEmit(r.reason ?: "A PC nem küldte el."); return }
                notes.tryEmit(if (r.skipped) "Már az Átnézésben van." else "A PC elküldte.")
                pendingOpen.value = r.id
                Relay.send(ReviewMsgs.list())
            }
            is ReviewNote.Added -> {
                Relay.send(ReviewMsgs.list())
                if (onScreen) return
                val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
                val night = hour >= 22 || hour < 7
                val e = InboxEvent(id = "review:" + n.item.id, kind = InboxKind.RELAY, title = "Átnézés: " + n.item.title,
                    text = ReviewRules.kindLabel(n.item.kind), at = System.currentTimeMillis(), feature = Catalogue.REVIEW.id,
                    level = InboxLevel.INFO, notify = true)
                VrgNotify.post(ctx, e, silent = night && n.item.kind != "decision", open = Catalogue.REVIEW.id)
            }
        }
    }

    private fun onAnswered(ctx: Context, a: ReviewAnswered) {
        val item = a.item ?: return
        val dec = a.decision ?: return
        val key = "$item|$dec"
        val q = queue.value.of(item, dec)
        when {
            a.ok -> {
                if (q != null) setQueue(ctx, queue.value.done(q.nonce))
                status.value = status.value + (key to DecisionStatus.Done(true, "${a.option ?: ""} · rögzítve a PC-n; a PC-n megerősítve kerül a döntés alá."))
                Relay.send(ReviewMsgs.list())
            }
            a.code in setOf(400, 404, 409) -> {
                // the PC said no for good (another text, an applied decision, a used nonce): it never goes again
                if (q != null) setQueue(ctx, queue.value.done(q.nonce))
                status.value = status.value + (key to DecisionStatus.Done(false, a.reason ?: "A PC nem fogadta el."))
                Relay.send(ReviewMsgs.list())
            }
            else -> status.value = status.value + (key to DecisionStatus.Done(false, (a.reason ?: "Hiba.") + " A válasz a sorban marad."))
        }
        if (!a.ok) VrgLog.w(TAG, "answer $dec: ${a.code} ${a.reason}")
    }

    private fun setQueue(ctx: Context, q: ReviewQueue) {
        queue.value = q
        prefs(ctx).edit().putString("queue", q.toJson()).apply()
    }

    private fun flush() {
        queue.value.answers.forEach { a -> ReviewMsgs.answer(a)?.let { Relay.send(it) } }
    }

    fun refresh() {
        if (Relay.trust.value != Trust.TRUSTED) return
        busy.value = true
        if (!Relay.send(ReviewMsgs.list())) { busy.value = false; return }
        scope.launch { delay(10_000); if (busy.value) { busy.value = false; notes.tryEmit(NO_ANSWER) } }
    }

    private fun decide(it: ReviewItem, d: ReviewDecision, key: String, note: String) {
        val ctx = app ?: return
        val bytes = ByteArray(12).also { b -> random.nextBytes(b) }
        val a = QueuedAnswer(it.id, it.sha, d.id, key, note, ReviewRules.nonce(bytes), System.currentTimeMillis())
        val msg = ReviewMsgs.answer(a) ?: run { notes.tryEmit("Rossz döntés."); return }
        setQueue(ctx, queue.value.add(a))
        val k = "${it.id}|${d.id}"
        if (Relay.trust.value == Trust.TRUSTED && Relay.send(msg)) {
            status.value = status.value + (k to DecisionStatus.Sent)
            scope.launch {
                delay(20_000)
                if (status.value[k] == DecisionStatus.Sent) status.value = status.value + (k to DecisionStatus.Done(false, "Nem jött válasz; a válasz a sorban marad, és újra elmegy."))
            }
        } else {
            status.value = status.value - k     // the queue's own line says it waits
            notes.tryEmit("Nincs kapcsolat: a válasz elmegy, ha a relé újra elérhető.")
        }
    }

    private fun openItem(ctx: Context, it: ReviewItem) {
        if (it.id !in seenHere.value) {
            seenHere.value = seenHere.value + it.id
            prefs(ctx).edit().putStringSet("seen", seenHere.value).apply()
        }
        ReviewMsgs.seen(it.id)?.let { m -> if (Relay.trust.value == Trust.TRUSTED) Relay.send(m) }
        if (bodies.value[it.id] == null) {
            val c = cachedBody(ctx, it)
            if (c != null) bodies.value = bodies.value + (it.id to c)
            else if (Relay.trust.value == Trust.TRUSTED) ReviewMsgs.body(it.id)?.let { m -> Relay.send(m) }
        }
    }

    private fun toggleArchive(ctx: Context, id: String) {
        archived.value = if (id in archived.value) archived.value - id else archived.value + id
        prefs(ctx).edit().putStringSet("archived", archived.value).apply()
        items.value = ReviewRules.merge(cacheRaw.values.mapNotNull { ReviewMsgs.item(it) }, emptyList(), archived.value)
    }

    // ---- the screen ---------------------------------------------------------------------------------------------------

    private sealed interface Page {
        data object List : Page
        data class Item(val id: String) : Page
        data object Browse : Page
    }

    @Composable
    override fun Screen(host: FeatureHost) {
        var page by remember { mutableStateOf<Page>(Page.List) }
        val trust by Relay.trust.collectAsStateWithLifecycle()
        val open by pendingOpen.collectAsStateWithLifecycle()
        LaunchedEffect(Unit) { onScreen = true; try { notes.collect { host.note(it) } } finally { onScreen = false } }
        LaunchedEffect(trust) { if (trust == Trust.TRUSTED) refresh() }
        LaunchedEffect(open) { open?.let { page = Page.Item(it); pendingOpen.value = null } }
        BackHandler(page != Page.List) { page = Page.List }
        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
            when (val p = page) {
                Page.List -> ListPage(host, onOpen = { page = Page.Item(it) }, onBrowse = { page = Page.Browse })
                is Page.Item -> ItemPage(host, p.id, onBack = { page = Page.List })
                Page.Browse -> BrowsePage(host, onBack = { page = Page.List })
            }
        }
    }

    @OptIn(ExperimentalLayoutApi::class)
    @Composable
    private fun ListPage(host: FeatureHost, onOpen: (String) -> Unit, onBrowse: () -> Unit) {
        val all by items.collectAsStateWithLifecycle()
        val why by reason.collectAsStateWithLifecycle()
        val loading by busy.collectAsStateWithLifecycle()
        val link by Relay.state.collectAsStateWithLifecycle()
        val trust by Relay.trust.collectAsStateWithLifecycle()
        val q by queue.collectAsStateWithLifecycle()
        val gone by archived.collectAsStateWithLifecycle()
        val read by seenHere.collectAsStateWithLifecycle()
        var kind by remember { mutableStateOf<String?>(null) }
        var showArchived by remember { mutableStateOf(false) }
        val ctx = host.activity

        FeatureTop(host, info, trailing = { VrgChip(if (loading) "…" else "⟳") { refresh() } })
        when {
            link != LinkState.OPEN -> Line("Nincs relé kapcsolat: a tárolt lista látszik. Indítsd a relét a PC-n (Mobile\\mobile.cmd relay).", warn = true)
            trust == Trust.CHECKING -> Line("Azonosítás…")
            trust != Trust.TRUSTED -> {
                Line("Ez a telefon nincs párosítva ezzel a PC-vel: az Átnézést csak párosított telefon kapja.", warn = true)
                Row(Modifier.padding(vertical = 6.dp)) { VrgChip("QR párosítás ›") { host.open(Catalogue.PAIR.id) } }
            }
            why != null -> Line(why ?: "", warn = true)
        }
        if (q.answers.isNotEmpty()) Line("${q.answers.size} válasz vár elküldésre (magától megy, ha van kapcsolat).", warn = true)

        val list = (if (showArchived) ReviewRules.merge(cacheRaw.values.mapNotNull { ReviewMsgs.item(it) }, emptyList(), gone, withArchived = true) else all)
            .filter { kind == null || it.kind == kind }
        val open = ReviewRules.openCount(all)
        FlowRow(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            VrgChip("Mind" + if (open > 0) " · ⚖ $open" else "", kind == null) { kind = null }
            ReviewMsgs.KINDS.forEach { k -> VrgChip(ReviewRules.kindLabel(k), kind == k) { kind = if (kind == k) null else k } }
            VrgChip("Archív", showArchived) { showArchived = !showArchived }
            VrgChip("Kérés a PC-ről ›", enabled = trust == Trust.TRUSTED) { browsed.value = null; onBrowse() }
        }
        if (list.isEmpty()) Line(if (all.isEmpty()) "Még nincs anyag. A PC-n: START → C → N → 4 (reggeli anyag) vagy 6 (döntések), vagy node tools\\review\\push.js <fájl.md>." else "Ebben a szűrésben nincs tétel.")
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        list.groupBy { ReviewRules.group(it.at, today, zone) }.forEach { (g, rows) ->
            Section(g.uppercase())
            rows.forEach { it -> ItemRow(it, unread = !it.seen && it.id !in read, archivedRow = it.id in gone) { openItem(ctx, it); onOpen(it.id) } }
        }
        Text("A döntéseket a PC rögzíti, és ott megerősítve írja be a döntés alá (START → C → N → 8).",
            style = Melyviz.small.copy(fontSize = 10.sp, color = Melyviz.faint), modifier = Modifier.padding(vertical = 10.dp))
    }

    @Composable
    private fun ItemRow(it: ReviewItem, unread: Boolean, archivedRow: Boolean, onClick: () -> Unit) {
        Row(Modifier.fillMaxWidth().clickable(role = Role.Button, onClick = onClick).padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(8.dp).background(if (unread) Melyviz.glow else Melyviz.surface, CircleShape)
                .semantics { contentDescription = if (unread) "olvasatlan" else "" })
            Column(Modifier.weight(1f).padding(start = 8.dp)) {
                Text(it.title, style = Melyviz.label.copy(color = if (archivedRow) Melyviz.faint else Melyviz.ink), maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(listOf(ReviewRules.kindLabel(it.kind), time(it.at), it.source).filter { s -> s.isNotEmpty() }.joinToString(" · "),
                    style = Melyviz.small.copy(fontSize = 10.sp), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            if (it.open > 0) Text("⚖ ${it.open}", style = Melyviz.readout.copy(color = Melyviz.sand), modifier = Modifier.padding(start = 8.dp)
                .semantics { contentDescription = "${it.open} nyitott döntés" })
        }
    }

    @OptIn(ExperimentalLayoutApi::class)
    @Composable
    private fun ItemPage(host: FeatureHost, id: String, onBack: () -> Unit) {
        val all by items.collectAsStateWithLifecycle()
        val texts by bodies.collectAsStateWithLifecycle()
        val states by status.collectAsStateWithLifecycle()
        val q by queue.collectAsStateWithLifecycle()
        val gone by archived.collectAsStateWithLifecycle()
        var scale by remember { mutableStateOf(1f) }
        var outline by remember { mutableStateOf(false) }
        val ctx = host.activity
        val it = all.firstOrNull { x -> x.id == id } ?: cacheRaw[id]?.let { ReviewMsgs.item(it) }
        Row(Modifier.padding(vertical = 6.dp)) { VrgChip("‹ Lista") { onBack() } }
        if (it == null) { Line("Ez a tétel nincs meg (frissíts a listán).", warn = true); return }
        LaunchedEffect(id) { openItem(ctx, it) }
        Text(it.title, style = Melyviz.label.copy(fontSize = 17.sp), modifier = Modifier.semantics { heading() })
        Text(listOf(ReviewRules.kindLabel(it.kind), time(it.at), it.source).filter { s -> s.isNotEmpty() }.joinToString(" · "), style = Melyviz.small)
        val md = texts[id]
        FlowRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            VrgChip("A−", enabled = scale > 0.8f) { scale = (scale - 0.1f).coerceAtLeast(0.8f) }
            VrgChip("A+", enabled = scale < 1.6f) { scale = (scale + 0.1f).coerceAtMost(1.6f) }
            VrgChip("Tartalom", outline, enabled = md != null) { outline = !outline }
            VrgChip("Mentés a Jegyzetekbe", enabled = md != null) {
                val n = md?.let { t -> Notes.add("atnezes", t, title = it.title, tags = listOf("atnezes")) }
                host.note(if (n != null) "Elmentve a Jegyzetekbe." else "Nem sikerült menteni.")
            }
            VrgChip("Megosztás", enabled = md != null) {
                val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, it.title).putExtra(Intent.EXTRA_TEXT, md ?: "")
                try { ctx.startActivity(Intent.createChooser(send, "Megosztás")) } catch (e: Exception) { host.note("Nincs mivel megosztani.") }
            }
            VrgChip(if (it.id in gone) "Vissza a listára" else "Archiválás") {
                val was = it.id in archived.value
                toggleArchive(ctx, it.id)
                if (!was) { host.note("Archiválva (az Archív szűrőben megvan)."); onBack() }
            }
        }
        it.decisions.forEach { d ->
            val k = "${it.id}|${d.id}"
            val queued = q.of(it.id, d.id)
            val pc = it.answerOf(d.id)
            val st = states[k] ?: ReviewRules.stateLine(queued, pc)?.let { line -> DecisionStatus.Done(pc?.state != "refused" && pc?.state != "stale", line) } ?: DecisionStatus.Open
            DecisionCard(
                title = d.id, question = d.question, badge = "DÖNTÉS · " + it.title.take(40),
                choices = d.options.map { o -> DecisionChoice(o.key, o.text.ifEmpty { o.key }, o.default) },
                status = st,
            ) { key, note -> decide(it, d, key, note) }
        }
        if (outline && md != null) {
            Section("TARTALOM")
            mdHeadings(md).forEach { (_, level, text) -> Text("  ".repeat(level - 1) + "· " + text, style = Melyviz.small, modifier = Modifier.padding(top = 2.dp)) }
        }
        Section("SZÖVEG")
        if (md == null) {
            Line(if (Relay.trust.value == Trust.TRUSTED) "Betöltés…" else "A szöveg még nincs a telefonon; kapcsolódj a reléhez.")
            if (Relay.trust.value == Trust.TRUSTED) Row(Modifier.padding(vertical = 6.dp)) { VrgChip("⟳ Újra") { ReviewMsgs.body(it.id)?.let { m -> Relay.send(m) } } }
        } else MdReader(md, scale = scale)
    }

    @OptIn(ExperimentalLayoutApi::class)
    @Composable
    private fun BrowsePage(host: FeatureHost, onBack: () -> Unit) {
        val rs by roots.collectAsStateWithLifecycle()
        val b by browsed.collectAsStateWithLifecycle()
        Row(Modifier.padding(vertical = 6.dp)) { VrgChip("‹ Lista") { onBack() } }
        Text("Kérés a PC-ről", style = Melyviz.label.copy(fontSize = 17.sp), modifier = Modifier.semantics { heading() })
        Line("Egy .md fájl a PC engedett mappáiból; a PC elküldi az Átnézésbe (ügyféladat nem jön).")
        FlowRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            if (rs.isEmpty()) Line("A gyökerek a lista frissítésével jönnek.")
            rs.forEach { r -> VrgChip(r.label, b?.root == r.id) { ReviewMsgs.browse(r.id, "")?.let { m -> Relay.send(m) } } }
        }
        val cur = b ?: return
        Section((cur.root + "/" + cur.rel).trimEnd('/').uppercase())
        if (cur.rel.isNotEmpty()) RowLink("‹ ..") { ReviewMsgs.browse(cur.root, cur.rel.substringBeforeLast('/', ""))?.let { m -> Relay.send(m) } }
        cur.dirs.forEach { d -> RowLink("▸ $d") { ReviewMsgs.browse(cur.root, if (cur.rel.isEmpty()) d else cur.rel + "/" + d)?.let { m -> Relay.send(m) } } }
        cur.files.forEach { f ->
            RowLink("${f.name}  ·  ${(f.bytes + 1023) / 1024} KB") {
                val rel = if (cur.rel.isEmpty()) f.name else cur.rel + "/" + f.name
                val m = ReviewMsgs.request(cur.root, rel)
                if (m == null || !Relay.send(m)) host.note("Nem kérhető.")
            }
        }
        if (cur.dirs.isEmpty() && cur.files.isEmpty()) Line("Üres (vagy nincs benne .md).")
    }

    @Composable
    private fun RowLink(t: String, onClick: () -> Unit) {
        Text(t, style = Melyviz.label, modifier = Modifier.fillMaxWidth().clickable(role = Role.Button, onClick = onClick).padding(vertical = 8.dp))
    }

    private val TIME = DateTimeFormatter.ofPattern("MM-dd HH:mm")
    private fun time(at: String): String = try { TIME.format(Instant.parse(at).atZone(ZoneId.systemDefault())) } catch (e: Exception) { "" }

    @Composable
    private fun Section(t: String) {
        Text(t, style = Melyviz.small.copy(letterSpacing = 1.4.sp, color = Melyviz.glowDim), modifier = Modifier.padding(top = 14.dp, bottom = 2.dp).semantics { heading() })
    }

    @Composable
    private fun Line(t: String, warn: Boolean = false) {
        Text(t, style = Melyviz.small.copy(color = if (warn) Melyviz.sand else Melyviz.muted), modifier = Modifier.padding(top = 4.dp))
    }
}
