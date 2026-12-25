package hu.vrg.mobile.kit.errors

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.PixelCopy
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.core.ErrorLog
import hu.vrg.mobile.core.ErrorReport
import hu.vrg.mobile.kit.files.FileStore
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.kit.ui.VrgToggle
import kotlinx.coroutines.suspendCancellableCoroutine
import java.io.File
import kotlin.coroutines.resume

// The repeat → screenshot → question → preview → send path of the Hibanapló (WP M79). Placed last-but-one in the shell's root
// Box (ShellActivity), it draws nothing until VrgErrors raises an Ask. Rules (the brief, D-225 … D-228):
//  - the screenshot is the app's OWN window only (PixelCopy of this activity's window), never a system-wide capture;
//  - it is taken before anything is asked and stays in the app's private cache; "Most nem" deletes it at once;
//  - nothing is sent by itself: the user sees the redacted lines, can drop any of them, cover parts of the screenshot or
//    leave it out, add a note, and only then opens the pre-filled GitHub issue or the share sheet.

private const val COLS = 6
private const val ROWS = 10

/** PixelCopy of [activity]'s own window into a bitmap; null when it fails (a secure window, a window not drawn yet). */
suspend fun captureOwnWindow(activity: Activity): Bitmap? {
    val w = activity.window ?: return null
    val v = w.decorView
    if (v.width <= 0 || v.height <= 0) return null
    val bmp = try { Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888) } catch (e: Throwable) { return null }
    return suspendCancellableCoroutine { cont ->
        try {
            PixelCopy.request(w, bmp, { result -> cont.resume(if (result == PixelCopy.SUCCESS) bmp else null) }, Handler(Looper.getMainLooper()))
        } catch (e: Exception) { cont.resume(null) }
    }
}

/** The screenshot with the covered cells painted black: what would actually leave the phone. */
private fun covered(src: Bitmap, cells: Set<Int>): Bitmap {
    val out = src.copy(Bitmap.Config.ARGB_8888, true)
    if (cells.isEmpty()) return out
    val c = Canvas(out); val p = Paint().apply { color = android.graphics.Color.BLACK }
    val cw = out.width / COLS.toFloat(); val ch = out.height / ROWS.toFloat()
    cells.forEach { i -> val x = i % COLS; val y = i / COLS; c.drawRect(x * cw, y * ch, (x + 1) * cw, (y + 1) * ch, p) }
    return out
}

private enum class Stage { CAPTURE, ASK, PREVIEW }

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ErrorReportLayer(activity: Activity, onNote: (String) -> Unit) {
    val ask by VrgErrors.ask.collectAsStateWithLifecycle()
    val a = ask ?: return
    val settings by VrgErrors.settings.collectAsStateWithLifecycle()
    val log by VrgErrors.entries.collectAsStateWithLifecycle()
    var stage by remember(a.id) { mutableStateOf(if (a.shot) Stage.CAPTURE else Stage.ASK) }
    var shot by remember(a.id) { mutableStateOf<Bitmap?>(null) }
    LaunchedEffect(a.id) {
        if (a.shot) { shot = captureOwnWindow(activity); stage = Stage.ASK }
    }
    val drop = { shot = null; VrgErrors.clearOut(); VrgErrors.done() }
    val t = a.trigger
    val hits = ErrorLog.hits(log, t.sig, t.at, settings.windowSec * 1000L)

    when (stage) {
        Stage.CAPTURE -> Unit
        Stage.ASK -> AlertDialog(
            onDismissRequest = drop, containerColor = Melyviz.raised,
            title = { Text("⚠ Ismétlődő hiba", style = Melyviz.label.copy(color = Melyviz.sand)) },
            text = {
                Column {
                    Text("${t.kind.label} · ${t.feature} · ${t.code}", style = Melyviz.label)
                    Text("$hits× ${settings.windowSec} másodpercen belül.", style = Melyviz.small)
                    Text("Küldesz hibajelentést? Előbb megmutatom, pontosan mi menne el" +
                        (if (shot != null) " (a képernyőképpel együtt, amit takarhatsz vagy elhagyhatsz)" else "") + ".",
                        style = Melyviz.small, modifier = Modifier.padding(top = 6.dp))
                }
            },
            confirmButton = { TextButton({ stage = Stage.PREVIEW }) { Text("Megnézem", color = Melyviz.glow) } },
            dismissButton = {
                Row {
                    TextButton({ VrgErrors.mute(t.sig); drop(); onNote("Erre a hibára nem kérdezek többet (⚙ → Hibanapló).") }) { Text("Ne kérdezd erre", color = Melyviz.muted) }
                    TextButton(drop) { Text("Most nem", color = Melyviz.muted) }
                }
            },
        )
        Stage.PREVIEW -> Preview(activity, a, shot, settings.windowSec, log, onClose = drop, onNote = onNote)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Preview(activity: Activity, a: VrgErrors.Ask, shot: Bitmap?, windowSec: Int, log: List<hu.vrg.mobile.core.ErrEntry>, onClose: () -> Unit, onNote: (String) -> Unit) {
    val base = remember(a.id) { ErrorReport.draft(log, a.trigger, VrgErrors.settings.value) }
    var keep by remember(a.id) { mutableStateOf(base.lines.indices.toSet()) }
    var note by remember(a.id) { mutableStateOf("") }
    var withShot by remember(a.id) { mutableStateOf(shot != null) }
    var cells by remember(a.id) { mutableStateOf(emptySet<Int>()) }
    val shown = remember(shot, cells) { shot?.let { covered(it, cells) } }
    val stamp = remember(a.id) { java.text.SimpleDateFormat("yyyyMMdd-HHmmss", java.util.Locale.ROOT).format(java.util.Date(a.trigger.at)) }
    val shotName = "vrg-hiba-$stamp.png"

    fun draft() = base.copy(lines = base.lines.filterIndexed { i, _ -> i in keep }, note = note.trim(), screenshot = if (withShot && shown != null) shotName else null)

    /** The files the share sheet gets: the report JSON and, when kept, the covered screenshot. */
    fun files(): List<File> {
        val d = VrgErrors.outDir.apply { mkdirs() }
        val out = mutableListOf<File>()
        File(d, "vrg-hiba-$stamp.json").apply { writeText(ErrorReport.json(draft(), System.currentTimeMillis())) }.let(out::add)
        if (withShot && shown != null) File(d, shotName).apply { outputStream().use { shown.compress(Bitmap.CompressFormat.PNG, 100, it) } }.let(out::add)
        return out
    }

    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().background(Melyviz.abyss).verticalScroll(rememberScrollState()).padding(14.dp)) {
            Text("Hibajelentés — előnézet", style = Melyviz.title.copy(fontSize = 18.sp))
            Text(ErrorReport.title(base), style = Melyviz.label, modifier = Modifier.padding(top = 4.dp))
            Text("App ${base.trigger.version} · ${base.trigger.device}", style = Melyviz.readout)
            Text("A személyes adatok (e-mail, telefonszám, IP, hely, tokenek) már ki vannak cserélve. Vedd ki, amit nem küldenél.",
                style = Melyviz.small, modifier = Modifier.padding(top = 6.dp))

            Text("Sorok (${keep.size}/${base.lines.size})", style = Melyviz.label, modifier = Modifier.padding(top = 10.dp))
            base.lines.forEachIndexed { i, e ->
                Row(Modifier.fillMaxWidth().clickable { keep = if (i in keep) keep - i else keep + i }, verticalAlignment = Alignment.Top) {
                    Checkbox(i in keep, { on -> keep = if (on) keep + i else keep - i },
                        colors = CheckboxDefaults.colors(checkedColor = Melyviz.glow, uncheckedColor = Melyviz.faint))
                    Text("${ErrorReport.stamp(e.at).substring(11)}  ${e.feature}  ${e.code}\n${e.message}",
                        style = Melyviz.readout.copy(fontSize = 11.sp, color = if (i in keep) Melyviz.ink else Melyviz.faint),
                        modifier = Modifier.padding(top = 12.dp))
                }
            }

            OutlinedTextField(note, { note = it.take(500) }, modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                placeholder = { Text("Mit csináltál épp? (nem kötelező)", style = Melyviz.small) },
                colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = Melyviz.glow, unfocusedBorderColor = Melyviz.line,
                    focusedTextColor = Melyviz.ink, unfocusedTextColor = Melyviz.ink, cursorColor = Melyviz.glow))

            if (shown != null) {
                VrgToggle("Képernyőkép csatolása (csak ez az app, a saját ablaka)", withShot) { withShot = it }
                if (withShot) {
                    Text("Takarás: koppints a rácson arra, amit nem küldenél (fekete lesz); újra koppintva visszajön.", style = Melyviz.small)
                    Box(Modifier.fillMaxWidth(0.8f).align(Alignment.CenterHorizontally).aspectRatio(shown.width / shown.height.toFloat()).padding(top = 6.dp)) {
                        Image(shown.asImageBitmap(), "A hibajelentés képernyőképe", Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
                        Column(Modifier.fillMaxSize()) {
                            repeat(ROWS) { y ->
                                Row(Modifier.fillMaxWidth().weight(1f)) {
                                    repeat(COLS) { x ->
                                        val i = y * COLS + x
                                        Box(Modifier.weight(1f).fillMaxSize().background(Color.White.copy(alpha = 0.04f))
                                            .clickable { cells = if (i in cells) cells - i else cells + i })
                                    }
                                }
                            }
                        }
                    }
                    if (cells.isNotEmpty()) Row(Modifier.padding(top = 4.dp)) { VrgChip("Takarás törlése") { cells = emptySet() } }
                }
            } else Text("Képernyőkép: nincs (összeomlás után nincs ablak, vagy ki van kapcsolva).", style = Melyviz.small, modifier = Modifier.padding(top = 8.dp))

            Text("Küldés", style = Melyviz.label, modifier = Modifier.padding(top = 12.dp))
            Text("① GitHub hibajegy: a böngészőben nyílik kitöltve, a saját GitHub-fiókoddal küldöd el (az app nem tárol hozzá kulcsot). " +
                "A képernyőkép oda nem megy magától: a ② megosztással küldd, vagy húzd be a hibajegybe.", style = Melyviz.small)
            FlowRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                VrgChip("① Hibajegy megnyitása", enabled = keep.isNotEmpty() || note.isNotBlank()) {
                    val url = ErrorReport.issueUrl(draft())
                    try { activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))); onNote("A hibajegy a böngészőben: ott küldd el.") }
                    catch (e: ActivityNotFoundException) { onNote("Nincs böngésző a hibajegyhez.") }
                }
                VrgChip("② Megosztás (jelentés + kép)") {
                    val fs = try { files() } catch (e: Exception) { emptyList() }
                    if (fs.isEmpty()) onNote("A jelentés nem írható ki.")
                    else try {
                        val uris = ArrayList(fs.map { FileStore.uri(activity, it) })
                        activity.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND_MULTIPLE).setType("*/*")
                            .putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
                            .putExtra(Intent.EXTRA_SUBJECT, ErrorReport.title(draft()))
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Hibajelentés küldése"))
                    } catch (e: Exception) { onNote("Nincs megosztó alkalmazás.") }
                }
                VrgChip("Kész") { VrgErrors.done() }
                VrgChip("Elvetés (törli a képet)") { onClose() }
            }
            Text("A kép és a jelentésfájl csak ezen a telefonon van, amíg meg nem osztod; ⚙ → Hibanapló → Törlés mindet törli.",
                style = Melyviz.small.copy(color = Melyviz.faint), modifier = Modifier.padding(top = 10.dp))
        }
    }
}
