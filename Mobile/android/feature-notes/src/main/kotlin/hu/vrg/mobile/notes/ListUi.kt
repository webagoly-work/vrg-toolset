package hu.vrg.mobile.notes

import android.content.Context
import android.content.Intent
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.SwipeToDismissBoxValue
import androidx.compose.material3.Text
import androidx.compose.material3.rememberSwipeToDismissBoxState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.core.ListCategory
import hu.vrg.mobile.core.ListItem
import hu.vrg.mobile.core.ListKit
import hu.vrg.mobile.core.ListSort
import hu.vrg.mobile.core.NoteList
import hu.vrg.mobile.core.Notebook
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.VrgLog
import hu.vrg.mobile.kit.notes.Notes
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.theme.vrgBorder
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.kit.ui.VrgSectionTitle
import hu.vrg.mobile.kit.ui.rememberDictation
import kotlinx.coroutines.delay
import java.util.Locale

// VRG Jegyzetek · Listák (WP M78): the list view, Listonic-style, over an ordinary note (kit-core NoteList.kt):
//  - one add bar on top: type "20 db Wago 221-413" or "2 kg alma", the parse shows under it before it goes in;
//    suggestions from the user's own lists first (one tap adds), then the kit's items (Notes/catalog/listkit.json);
//    an item already on the list takes the quantity instead of a second line, a checked one comes back;
//  - items grouped by category (coloured headers, the user's own category order), or A–Z, or the list's own order;
//  - tap = in the basket (crossed out, to the Kész section at the bottom); − / + steps by the unit; long press = the
//    edit sheet (name, quantity, unit, price, category, note, order); swipe right = check, swipe left = delete, both
//    with Visszavonás;
//  - Mind kész / Mind vissza, Kész törlése, Kész elrejtése, the total and what is left to pay, a share as plain text.
// The view's settings (sort, hidden checked items, category order) are this phone's, not the note's.

internal object Lists {
    @Volatile private var cached: ListKit? = null

    fun kit(ctx: Context): ListKit = cached ?: try {
        ListKit.parse(ctx.assets.open("notes/listkit.json").bufferedReader().readText())
    } catch (e: Exception) {
        VrgLog.w("notes", "A lista-készlet nem olvasható: ${e.message}")
        ListKit(emptyList(), emptyList(), emptyList())
    }.also { cached = it }

    private fun prefs(ctx: Context) = ctx.getSharedPreferences("notes-lists", Context.MODE_PRIVATE)
    fun sort(ctx: Context): ListSort = try { ListSort.valueOf(prefs(ctx).getString("sort", null) ?: "CATEGORY") } catch (e: Exception) { ListSort.CATEGORY }
    fun setSort(ctx: Context, s: ListSort) = prefs(ctx).edit().putString("sort", s.name).apply()
    fun hideDone(ctx: Context) = prefs(ctx).getBoolean("hideDone", false)
    fun setHideDone(ctx: Context, on: Boolean) = prefs(ctx).edit().putBoolean("hideDone", on).apply()
    fun order(ctx: Context): List<String> = prefs(ctx).getString("order", "")!!.split(',').filter { it.isNotBlank() }
    fun setOrder(ctx: Context, o: List<String>) = prefs(ctx).edit().putString("order", o.joinToString(",")).apply()
}

private fun hex(s: String?, fallback: Color): Color =
    try { if (s.isNullOrBlank()) fallback else Color(android.graphics.Color.parseColor(s)) } catch (e: Exception) { fallback }

private fun money(d: Double): String = String.format(Locale("hu"), "%,.0f Ft", d)

private fun qtyText(i: ListItem): String? =
    if (i.qty == null && i.unit == null) null else NoteList.fmt(i.qty ?: 1.0) + (i.unit?.let { " $it" } ?: "")

@Composable
private fun listFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = Melyviz.glow, unfocusedBorderColor = Melyviz.line,
    focusedTextColor = Melyviz.ink, unfocusedTextColor = Melyviz.ink, cursorColor = Melyviz.glow,
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ListScreen(host: FeatureHost, id: String, onBack: () -> Unit, onText: () -> Unit) {
    val ctx = LocalContext.current
    val kit = remember { Lists.kit(ctx) }
    val all by Notes.all.collectAsStateWithLifecycle()
    val n = all.firstOrNull { it.id == id }
    if (n == null || n.purged) { LaunchedEffect(id) { onBack() }; return }
    LaunchedEffect(id) { if (n.unread) Notes.replace { Notebook.seen(it, id) } }

    var title by remember(id) { mutableStateOf(n.title) }
    LaunchedEffect(n.title) { if (n.title != title) title = n.title }
    val body = n.body
    val now = { System.currentTimeMillis() }
    var undo by remember { mutableStateOf<Pair<String, String>?>(null) }   // what happened, the body before it
    LaunchedEffect(undo) { if (undo != null) { delay(6_000); undo = null } }
    fun commit(b: String, said: String? = null) {
        if (b == body) return
        if (said != null) undo = said to body
        Notes.change { Notebook.edit(it, id, title, b, now()) }
    }

    var sort by remember { mutableStateOf(Lists.sort(ctx)) }
    var hideDone by remember { mutableStateOf(Lists.hideDone(ctx)) }
    var order by remember { mutableStateOf(Lists.order(ctx)) }
    var typed by rememberSaveable(id) { mutableStateOf("") }
    var editing by remember { mutableStateOf<ListItem?>(null) }
    var ordering by remember { mutableStateOf(false) }

    // every list's body: the suggestions' history and the categories the user set by hand
    val bodies = remember(all) { all.filter { it.live && NoteList.isList(it.body) }.map { it.body } }
    val learned = remember(bodies) { NoteList.learned(bodies, kit) }
    val rows = remember(body) { NoteList.items(body, kit) }
    val sections = remember(rows, sort, order, hideDone, learned) { NoteList.sections(rows, kit, sort, order, learned, hideDone) }
    val totals = remember(rows) { NoteList.totals(rows) }
    val suggestions = remember(typed, bodies, rows) { NoteList.suggest(typed, bodies, rows, kit, limit = 10) }

    fun addText(text: String) {
        val r = NoteList.add(body, text, kit, learned) ?: return
        commit(r.body)
        if (r.merged) host.note("${r.item.name}: ${qtyText(r.item) ?: "1"} (már a listán volt)")
    }
    val dictate = rememberDictation { said -> said.split(Regex("\\s*(?:,|\\bés\\b)\\s*")).filter { it.isNotBlank() }.forEach { addText(it) } }

    Box(Modifier.fillMaxSize()) {
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(top = 8.dp)) {
                    Text("‹ Jegyzetek", style = Melyviz.label.copy(color = Melyviz.current),
                        modifier = Modifier.heightIn(min = 48.dp).clickable(role = Role.Button) { onBack() }.wrapContentHeight().padding(end = 12.dp))
                    Spacer(Modifier.weight(1f))
                    VrgChip("✎ Szöveg") { onText() }
                }
                OutlinedTextField(title, { title = it; Notes.change { ns -> Notebook.edit(ns, id, it, body, now()) } }, singleLine = true,
                    modifier = Modifier.fillMaxWidth(), placeholder = { Text("Lista neve (pl. Kovács fürdő anyag, Bolt)", style = Melyviz.small) },
                    colors = listFieldColors(), textStyle = Melyviz.label.copy(fontSize = 16.sp, fontWeight = FontWeight.SemiBold))
                ProgressLine(totals.done, totals.total)
                if (totals.priced > 0) Text("Összesen ${money(totals.sum)}" + (if (totals.openSum > 0 && totals.openSum != totals.sum) " · hátra ${money(totals.openSum)}" else ""),
                    style = Melyviz.readout.copy(fontSize = 12.sp), modifier = Modifier.padding(top = 2.dp))

                // the add bar
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(typed, { typed = it }, singleLine = true, modifier = Modifier.weight(1f),
                        placeholder = { Text("+ Tétel: 20 db Wago 221-413, 2 kg alma…", style = Melyviz.small) }, colors = listFieldColors(),
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { if (typed.isNotBlank()) { addText(typed); typed = "" } }))
                    Spacer(Modifier.width(6.dp))
                    VrgChip("+", selected = typed.isNotBlank()) { if (typed.isNotBlank()) { addText(typed); typed = "" } }
                    Spacer(Modifier.width(4.dp))
                    VrgChip("🎤") { if (!dictate()) host.note("Nincs beszédfelismerő ezen a telefonon.") }
                }
                if (typed.isNotBlank()) {
                    val p = NoteList.parse(typed, kit)
                    val c = NoteList.categoryOf(p, kit, learned)
                    Text("→ " + p.name.replaceFirstChar { it.uppercaseChar() } + (qtyText(p)?.let { " · $it" } ?: "") +
                        (p.price?.let { " · ${NoteList.fmt(it)} Ft" } ?: "") + " · ${c.sym} ${c.label}",
                        style = Melyviz.small.copy(color = Melyviz.glowDim), modifier = Modifier.padding(top = 3.dp))
                }
                if (suggestions.isNotEmpty()) {
                    Text(if (typed.isBlank()) "Gyakori tételeid" else "Javaslatok", style = Melyviz.small.copy(fontSize = 10.sp, color = Melyviz.muted),
                        modifier = Modifier.padding(top = 6.dp))
                    FlowRow(Modifier.padding(top = 3.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        suggestions.forEach { s ->
                            val q = if (s.onList) " ✓ ${NoteList.fmt(s.qty ?: 1.0)}" else ""
                            VrgChip((if (s.onList) "＋ " else "") + s.name + (s.unit?.let { " ($it)" } ?: "") + q, selected = s.onList) {
                                addText(s.name + (s.unit?.let { " · 1 $it" } ?: "") + (s.cat?.let { " · @$it" } ?: ""))
                                typed = ""
                            }
                        }
                    }
                }

                // list-level actions
                FlowRow(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf(ListSort.CATEGORY to "▦ Kategória", ListSort.ALPHA to "A–Z", ListSort.MANUAL to "↕ Saját sorrend").forEach { (s, l) ->
                        VrgChip(l, sort == s) { sort = s; Lists.setSort(ctx, s) }
                    }
                    if (sort == ListSort.CATEGORY) VrgChip("⇅ Kategóriák") { ordering = true }
                    if (totals.done > 0) {
                        VrgChip(if (hideDone) "Kész mutatása (${totals.done})" else "Kész elrejtése", hideDone) { hideDone = !hideDone; Lists.setHideDone(ctx, hideDone) }
                        VrgChip("Kész törlése (${totals.done})") { commit(NoteList.clearDone(body, kit), "${totals.done} kész tétel törölve") }
                    }
                    if (totals.open > 0) VrgChip("Mind kész") { commit(NoteList.setAll(body, true, kit), "Minden tétel kész") }
                    else if (totals.done > 0) VrgChip("Mind vissza") { commit(NoteList.setAll(body, false, kit), "Minden tétel vissza a listára") }
                    if (totals.total > 0) VrgChip("⇪ Megosztás") {
                        val i = Intent(Intent.ACTION_SEND).setType("text/plain")
                            .putExtra(Intent.EXTRA_SUBJECT, n.shown).putExtra(Intent.EXTRA_TEXT, NoteList.plain(title, body, kit))
                        try { host.activity.startActivity(Intent.createChooser(i, "Lista megosztása")) } catch (e: Exception) { host.note("Nincs mivel megosztani.") }
                    }
                }
                if (rows.isEmpty()) Text("Üres lista. Írd be fent, mi kell, vagy koppints egy javaslatra.",
                    style = Melyviz.small, modifier = Modifier.padding(vertical = 14.dp))
                Spacer(Modifier.height(6.dp))
            }
            sections.forEach { sec ->
                item(key = "h:" + (if (sec.done) "kesz" else sec.cat?.id ?: "all")) { SectionHeader(sec.cat, sec.done, sec.items.size) }
                items(sec.items, key = { "i:${it.line}:${it.name}" }) { it2 ->
                    ItemRow(it2, kit, learned, showCat = sort != ListSort.CATEGORY,
                        onToggle = { commit(NoteList.toggle(body, it2.line, kit)) },
                        onStep = { d -> commit(NoteList.step(body, it2.line, d, kit)) },
                        onEdit = { editing = it2 },
                        onDelete = { commit(NoteList.remove(body, it2.line, kit), "${it2.name} törölve") })
                }
            }
            item { Spacer(Modifier.height(80.dp)) }
        }

        undo?.let { (what, before) ->
            val shape = RoundedCornerShape(Melyviz.radiusSmall)
            Row(Modifier.align(Alignment.BottomCenter).padding(12.dp).fillMaxWidth().clip(shape).background(Melyviz.surface)
                .vrgBorder(1.dp, Melyviz.glow, shape).padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(what, style = Melyviz.small, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                VrgChip("Visszavonás", true) { Notes.change { Notebook.edit(it, id, title, before, now()) }; undo = null }
            }
        }
    }

    editing?.let { e ->
        ItemSheet(e, kit, learned, manual = sort == ListSort.MANUAL, neighbours = rows,
            onDone = { changed -> commit(NoteList.update(body, changed, kit)); editing = null },
            onMove = { to -> commit(NoteList.move(body, e.line, to)); editing = null },
            onDelete = { commit(NoteList.remove(body, e.line, kit), "${e.name} törölve"); editing = null },
            onDismiss = { editing = null })
    }
    if (ordering) CategoryOrderSheet(kit, order, onChange = { order = it; Lists.setOrder(ctx, it) }, onDismiss = { ordering = false })
}

@Composable
private fun ProgressLine(done: Int, total: Int) {
    if (total == 0) return
    val shape = RoundedCornerShape(50)
    Row(Modifier.padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.weight(1f).height(6.dp).clip(shape).background(Melyviz.line)) {
            Box(Modifier.fillMaxWidth(done.toFloat() / total).height(6.dp).clip(shape).background(Melyviz.glow))
        }
        Text("  $done / $total kész", style = Melyviz.readout.copy(fontSize = 11.sp))
    }
}

/** The progress of a list in the notes list (NotesUi's rows). */
@Composable
internal fun ListBadge(body: String) {
    val ctx = LocalContext.current
    val kit = remember { Lists.kit(ctx) }
    val t = remember(body) { NoteList.totals(NoteList.items(body, kit)) }
    if (t.total == 0) return
    val shape = RoundedCornerShape(50)
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text("🛒 ${t.done}/${t.total} ", style = Melyviz.small.copy(fontSize = 10.sp))
        Box(Modifier.width(48.dp).height(4.dp).clip(shape).background(Melyviz.line)) {
            Box(Modifier.fillMaxWidth(t.done.toFloat() / t.total).height(4.dp).clip(shape).background(Melyviz.glow))
        }
    }
}

@Composable
private fun SectionHeader(cat: ListCategory?, done: Boolean, count: Int) {
    if (cat == null && !done) return
    val c = if (done) Melyviz.faint else hex(cat?.color, Melyviz.glowDim)
    Row(Modifier.fillMaxWidth().padding(top = 12.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.width(4.dp).height(16.dp).clip(RoundedCornerShape(2.dp)).background(c))
        Spacer(Modifier.width(8.dp))
        Text(if (done) "✓ A KOSÁRBAN" else "${cat!!.sym} ${cat.label.uppercase()}",
            style = Melyviz.small.copy(color = c, letterSpacing = 1.2.sp, fontWeight = FontWeight.SemiBold))
        Text("  $count", style = Melyviz.small.copy(color = Melyviz.muted, fontSize = 10.sp))
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
private fun ItemRow(i: ListItem, kit: ListKit, learned: Map<String, String>, showCat: Boolean,
                    onToggle: () -> Unit, onStep: (Int) -> Unit, onEdit: () -> Unit, onDelete: () -> Unit) {
    // never stays dismissed: the action runs and the row snaps back (a deleted row leaves the list by itself)
    val swipe = rememberSwipeToDismissBoxState(confirmValueChange = { v ->
        when (v) {
            SwipeToDismissBoxValue.StartToEnd -> onToggle()
            SwipeToDismissBoxValue.EndToStart -> onDelete()
            SwipeToDismissBoxValue.Settled -> {}
        }
        false
    })
    val cat = NoteList.categoryOf(i, kit, learned)
    val cc = hex(cat.color, Melyviz.glowDim)
    val shape = RoundedCornerShape(Melyviz.radiusSmall)
    SwipeToDismissBox(swipe, modifier = Modifier.padding(vertical = 2.dp), backgroundContent = {
        val toRight = swipe.dismissDirection == SwipeToDismissBoxValue.StartToEnd
        Row(Modifier.fillMaxSize().clip(shape).background(if (toRight) Melyviz.kelp else Melyviz.coral).padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically) {
            if (toRight) Text(if (i.done) "↺ Vissza" else "✓ Kész", style = Melyviz.label.copy(color = Melyviz.onGlow))
            Spacer(Modifier.weight(1f))
            if (!toRight) Text("🗑 Törlés", style = Melyviz.label.copy(color = Melyviz.onGlow))
        }
    }) {
        Row(Modifier.fillMaxWidth().clip(shape).background(Melyviz.surface).vrgBorder(1.dp, Melyviz.line, shape)
            .combinedClickable(onClick = onToggle, onLongClick = onEdit).heightIn(min = 52.dp).padding(start = 10.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically) {
            // the check: a ring in the category's colour, filled when in the basket
            Box(Modifier.size(22.dp).clip(CircleShape).background(if (i.done) Melyviz.faint else Color.Transparent).vrgBorder(2.dp, if (i.done) Melyviz.faint else cc, CircleShape),
                contentAlignment = Alignment.Center) { if (i.done) Text("✓", style = Melyviz.small.copy(color = Melyviz.surface, fontSize = 12.sp)) }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Text(i.name, style = Melyviz.label.copy(fontSize = 15.sp, color = if (i.done) Melyviz.faint else Melyviz.ink,
                    textDecoration = if (i.done) TextDecoration.LineThrough else null), maxLines = 2, overflow = TextOverflow.Ellipsis)
                val sub = listOfNotNull(
                    if (showCat && !i.done) "${cat.sym} ${cat.label}" else null,
                    i.price?.let { p -> money(p * (i.qty ?: 1.0)) + if ((i.qty ?: 1.0) != 1.0) " (${NoteList.fmt(p)} Ft/${i.unit ?: "db"})" else "" },
                    i.note.takeIf { it.isNotBlank() },
                ).joinToString(" · ")
                if (sub.isNotBlank()) Text(sub, style = Melyviz.small.copy(fontSize = 11.sp, color = Melyviz.muted), maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            val q = qtyText(i)
            if (!i.done) {
                StepButton("−") { onStep(-1) }
                Text(q ?: "1", style = Melyviz.readout.copy(fontSize = 13.sp), modifier = Modifier.widthIn(min = 40.dp).padding(horizontal = 2.dp), maxLines = 1)
                StepButton("+") { onStep(1) }
            } else if (q != null) Text(q, style = Melyviz.readout.copy(fontSize = 12.sp, color = Melyviz.faint))
        }
    }
}

@Composable
private fun StepButton(label: String, onClick: () -> Unit) {
    Box(Modifier.size(40.dp).clip(CircleShape).clickable(role = Role.Button, onClick = onClick), contentAlignment = Alignment.Center) {
        Text(label, style = Melyviz.label.copy(fontSize = 18.sp, color = Melyviz.current))
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
private fun ItemSheet(item: ListItem, kit: ListKit, learned: Map<String, String>, manual: Boolean, neighbours: List<ListItem>,
                      onDone: (ListItem) -> Unit, onMove: (Int) -> Unit, onDelete: () -> Unit, onDismiss: () -> Unit) {
    var name by remember { mutableStateOf(item.name) }
    var qty by remember { mutableStateOf(item.qty?.let { NoteList.fmt(it) } ?: "") }
    var unit by remember { mutableStateOf(item.unit) }
    var price by remember { mutableStateOf(item.price?.let { NoteList.fmt(it) } ?: "") }
    var cat by remember { mutableStateOf(item.cat) }
    var note by remember { mutableStateOf(item.note) }
    fun num(s: String) = s.trim().replace(',', '.').toDoubleOrNull()
    fun result() = item.copy(name = name.trim().ifEmpty { item.name }, qty = num(qty), unit = unit, price = num(price),
        cat = cat, note = note.trim())
    val auto = kit.categorize(name, learned)

    ModalBottomSheet(onDismissRequest = { onDone(result()) }, containerColor = Melyviz.surface, contentColor = Melyviz.ink) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 24.dp)) {
            OutlinedTextField(name, { name = it }, singleLine = true, modifier = Modifier.fillMaxWidth(), colors = listFieldColors(),
                label = { Text("Megnevezés", style = Melyviz.small) })
            Row(Modifier.padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                StepButton("−") { val u = kit.unit(unit)?.step ?: 1.0; val q = (num(qty) ?: 1.0) - u; if (q >= u) qty = NoteList.fmt(q) }
                OutlinedTextField(qty, { qty = it }, singleLine = true, modifier = Modifier.width(96.dp), colors = listFieldColors(),
                    label = { Text("Mennyiség", style = Melyviz.small) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
                StepButton("+") { val u = kit.unit(unit)?.step ?: 1.0; qty = NoteList.fmt((num(qty) ?: 1.0) + u) }
                Spacer(Modifier.width(8.dp))
                OutlinedTextField(price, { price = it }, singleLine = true, modifier = Modifier.weight(1f), colors = listFieldColors(),
                    label = { Text("Egységár, Ft", style = Melyviz.small) }, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
            }
            VrgSectionTitle("Egység")
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                VrgChip("—", unit == null) { unit = null }
                kit.units.forEach { u -> VrgChip(u.id, unit == u.id) { unit = u.id } }
            }
            VrgSectionTitle("Kategória")
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                kit.categories.forEach { c ->
                    val sel = (cat ?: auto) == c.id
                    VrgChip(c.sym + " " + c.label + if (cat == null && c.id == auto) " (auto)" else "", sel) { cat = if (c.id == auto) null else c.id }
                }
            }
            OutlinedTextField(note, { note = it }, modifier = Modifier.fillMaxWidth().padding(top = 8.dp), colors = listFieldColors(),
                label = { Text("Megjegyzés (márka, szín, hol kapható…)", style = Melyviz.small) })
            FlowRow(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                VrgChip("Kész", true) { onDone(result()) }
                if (manual) {
                    val open = neighbours.filter { !it.done }
                    val at = open.indexOfFirst { it.line == item.line }
                    if (at > 0) VrgChip("▲ Feljebb") { onMove(open[at - 1].line) }
                    if (at >= 0 && at < open.size - 1) VrgChip("▼ Lejjebb") { onMove(open[at + 1].line) }
                }
                VrgChip("🗑 Törlés") { onDelete() }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun CategoryOrderSheet(kit: ListKit, order: List<String>, onChange: (List<String>) -> Unit, onDismiss: () -> Unit) {
    val ids = (order + kit.categories.map { it.id }).distinct().filter { kit.category(it) != null }
    ModalBottomSheet(onDismissRequest = onDismiss, containerColor = Melyviz.surface, contentColor = Melyviz.ink) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp).padding(bottom = 24.dp)) {
            Text("Kategóriák sorrendje", style = Melyviz.title.copy(fontSize = 16.sp))
            Text("Ahogy a boltban vagy a raktárban végigmész: a lista ebben a sorrendben mutatja a tételeket.", style = Melyviz.small)
            ids.forEachIndexed { i, cid ->
                val c = kit.category(cid)!!
                Row(Modifier.fillMaxWidth().heightIn(min = 44.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.width(4.dp).height(18.dp).background(hex(c.color, Melyviz.glowDim)))
                    Text("  ${c.sym} ${c.label}", style = Melyviz.label, modifier = Modifier.weight(1f))
                    if (i > 0) StepButton("▲") { onChange(ids.toMutableList().apply { add(i - 1, removeAt(i)) }) }
                    if (i < ids.size - 1) StepButton("▼") { onChange(ids.toMutableList().apply { add(i + 1, removeAt(i)) }) }
                }
            }
            Row(Modifier.padding(top = 8.dp)) { VrgChip("Alapsorrend") { onChange(emptyList()) }; Spacer(Modifier.width(6.dp)); VrgChip("Kész", true) { onDismiss() } }
        }
    }
}
