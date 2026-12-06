package hu.vrg.mobile.circle

import android.app.Application
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.graphics.Paint
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.core.Circle
import hu.vrg.mobile.core.CircleClip
import hu.vrg.mobile.core.Pt
import hu.vrg.mobile.core.Selection
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.kit.files.FileStore
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.ui.FeatureTop
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.sketch.vision.TextReader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.max
import kotlin.math.min

// Kör (WP M76): Circle to Search / Circle to Text on the phone. A photo from the system picker, or a screenshot shared
// to "Kör: bekarikázás" (ShellActivity's ShareToCircle alias), is shown; a finger circles, underlines or taps a part;
// Circle.selection says what was meant; the part is cut out (outside the circle painted white) and read on the phone
// by sketch-vision's TextReader. The text goes onto the clipboard at once and is kept as a clip in filesDir/circle/
// clips.json (the vrg-circle-clips bundle itself); "Export a Data Vaultnak" shares that bundle as one file, which the
// Data Vault's circle-text plugin imports. Keresés opens a web search for the text; Képkeresés hands the cut-out picture
// to the share sheet (Google Lens takes it). Nothing leaves the phone unless the user presses one of those two.
object CircleFeature : VrgFeature {
    override val info = Catalogue.CIRCLE

    private lateinit var app: Application
    private val pending = MutableStateFlow<Pair<Uri, String>?>(null)
    private val clips = MutableStateFlow<List<CircleClip>>(emptyList())
    val count: StateFlow<List<CircleClip>> get() = clips

    override fun init(app: Application) { this.app = app }

    /** A picture shared to the ShareToCircle alias (a screenshot, a photo from the gallery). */
    fun receive(uri: Uri) { pending.value = uri to "shared" }

    // ---- the clip store ----------------------------------------------------------------------------------------
    private fun storeFile(ctx: Context) = File(ctx.filesDir, "circle/clips.json")

    private fun load(ctx: Context): List<CircleClip> =
        storeFile(ctx).takeIf { it.exists() }?.let { f -> try { Circle.readStore(f.readText()) } catch (e: Exception) { emptyList() } } ?: emptyList()

    private fun save(ctx: Context, list: List<CircleClip>) {
        val f = storeFile(ctx); f.parentFile?.mkdirs()
        val tmp = File(f.parentFile, "clips.json.tmp")
        tmp.writeText(Circle.bundle("mobile", list))
        if (!tmp.renameTo(f)) { f.delete(); tmp.renameTo(f) }
        clips.value = list
    }

    private fun keep(ctx: Context, clip: CircleClip) { save(ctx, Circle.merge(load(ctx), listOf(clip)).clips) }

    private fun exportIntent(ctx: Context): Intent? {
        val all = load(ctx).ifEmpty { return null }
        val stamp = SimpleDateFormat("yyyyMMdd-HHmm", Locale.ROOT).format(Date())
        val f = File(FileStore.cacheDir(ctx, "circle"), "vrg-circle-clips-$stamp.json")
        f.writeText(Circle.bundle("mobile", all))
        return FileStore.shareIntent(ctx, f, "application/json", "Kör kivágások → Data Vault")
    }

    // ---- pictures ------------------------------------------------------------------------------------------------
    private const val MAX_SIDE = 2400

    private fun decode(ctx: Context, uri: Uri): Bitmap? = try {
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(ctx.contentResolver, uri)) { d, info, _ ->
            d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE                 // a software bitmap: it is drawn onto a Canvas below
            val side = max(info.size.width, info.size.height)
            if (side > MAX_SIDE) { val k = MAX_SIDE.toFloat() / side; d.setTargetSize((info.size.width * k).toInt(), (info.size.height * k).toInt()) }
        }
    } catch (e: Exception) { null }

    /** The selected part: the rectangle cut out, everything outside the circled shape painted white, small parts doubled. */
    internal fun cutOut(src: Bitmap, sel: Selection): Bitmap? {
        val r = sel.rect
        val w = r.w.toInt(); val h = r.h.toInt()
        if (w < 4 || h < 4) return null
        val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = android.graphics.Canvas(out)
        c.drawColor(android.graphics.Color.WHITE)
        val path = android.graphics.Path()
        sel.poly.forEachIndexed { i, p -> val x = (p.x - r.x).toFloat(); val y = (p.y - r.y).toFloat(); if (i == 0) path.moveTo(x, y) else path.lineTo(x, y) }
        path.close()
        c.save(); c.clipPath(path)
        c.drawBitmap(src, -r.x.toFloat(), -r.y.toFloat(), Paint(Paint.FILTER_BITMAP_FLAG))
        c.restore()
        return if (max(w, h) < 640) Bitmap.createScaledBitmap(out, w * 2, h * 2, true) else out
    }

    private fun copy(ctx: Context, text: String) {
        val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("Kör", text))
    }

    private fun lastCut(ctx: Context) = File(FileStore.cacheDir(ctx, "circle"), "kor-kivagas.png")

    // ---- the screen ----------------------------------------------------------------------------------------------
    /** How the picture sits in its box (ContentScale.Fit): view ⇄ picture coordinates. */
    private data class Fit(val scale: Float, val dx: Float, val dy: Float) {
        fun toImage(o: Offset) = Pt(((o.x - dx) / scale).toDouble(), ((o.y - dy) / scale).toDouble())
        fun toView(p: Pt) = Offset(p.x.toFloat() * scale + dx, p.y.toFloat() * scale + dy)
        companion object {
            fun of(iw: Int, ih: Int, box: IntSize): Fit {
                if (iw <= 0 || ih <= 0 || box.width <= 0 || box.height <= 0) return Fit(1f, 0f, 0f)
                val s = min(box.width.toFloat() / iw, box.height.toFloat() / ih)
                return Fit(s, (box.width - iw * s) / 2, (box.height - ih * s) / 2)
            }
        }
    }

    @OptIn(ExperimentalLayoutApi::class)
    @Composable
    override fun Screen(host: FeatureHost) {
        val ctx = host.activity
        val scope = rememberCoroutineScope()
        var bmp by remember { mutableStateOf<Bitmap?>(null) }
        var source by remember { mutableStateOf("photo") }
        val stroke = remember { mutableStateListOf<Offset>() }
        var sel by remember { mutableStateOf<Selection?>(null) }
        var text by remember { mutableStateOf("") }
        var savedText by remember { mutableStateOf<String?>(null) }
        var busy by remember { mutableStateOf(false) }
        var cutReady by remember { mutableStateOf(false) }
        var box by remember { mutableStateOf(IntSize.Zero) }
        val shared by pending.collectAsStateWithLifecycle()
        val all by clips.collectAsStateWithLifecycle()

        LaunchedEffect(Unit) { clips.value = withContext(Dispatchers.IO) { load(ctx) } }

        fun show(uri: Uri, from: String) {
            scope.launch {
                busy = true
                val b = withContext(Dispatchers.IO) { decode(ctx, uri) }
                busy = false
                if (b == null) { host.note("A kép nem nyílt meg."); return@launch }
                bmp = b; source = from; stroke.clear(); sel = null; text = ""; savedText = null; cutReady = false
            }
        }
        LaunchedEffect(shared) { shared?.let { (u, from) -> pending.value = null; show(u, from) } }
        val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> if (uri != null) show(uri, "photo") }

        fun read(b: Bitmap, s: Selection) {
            scope.launch {
                busy = true
                val cut = withContext(Dispatchers.Default) { cutOut(b, s) }
                if (cut == null) { busy = false; host.note("Túl kicsi a kijelölés."); return@launch }
                withContext(Dispatchers.IO) { lastCut(ctx).outputStream().use { cut.compress(Bitmap.CompressFormat.PNG, 100, it) } }
                cutReady = true
                val raw = TextReader.default.read(cut)
                busy = false
                val t = Circle.cleanText(raw)
                text = t
                if (raw == null) { host.note("A szövegfelismerés nem sikerült; a Képkeresés így is működik."); return@launch }
                if (t.isEmpty()) { host.note("Nincs olvasható szöveg a karikában; próbáld a Képkeresést."); return@launch }
                copy(ctx, t)                                                    // Circle to Text: on the clipboard at once
                val clip = Circle.makeClip(t, platform = "mobile", source = source, mode = "text", engine = "mlkit-latin", w = cut.width, h = cut.height)
                withContext(Dispatchers.IO) { keep(ctx, clip) }
                savedText = t
                host.note("Vágólapon · mentve (${t.length} karakter)")
            }
        }

        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
            FeatureTop(host, info, trailing = { VrgChip("🖼 Fotó") { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) } })
            val b = bmp
            if (b == null) {
                Hint("Válassz egy fotót (🖼 Fotó), vagy egy képernyőképet oszd meg ide: Megosztás → „Kör: bekarikázás”. Utána karikázd körbe, húzd alá vagy koppints rá arra, amit keresel.")
            } else {
                val fit = Fit.of(b.width, b.height, box)
                Box(
                    Modifier.fillMaxWidth().height(440.dp).background(Melyviz.deep)
                        .onSizeChanged { box = it }
                        .semantics { contentDescription = "A kép: karikázd körbe a részt" }
                        .pointerInput(b) {
                            awaitEachGesture {
                                val down = awaitFirstDown()
                                stroke.clear(); sel = null; stroke.add(down.position)
                                while (true) {
                                    val ev = awaitPointerEvent()
                                    val ch = ev.changes.firstOrNull() ?: break
                                    if (!ch.pressed) break
                                    stroke.add(ch.position); ch.consume()
                                }
                                val f = Fit.of(b.width, b.height, IntSize(size.width, size.height))
                                val s = Circle.selection(stroke.map { f.toImage(it) }, b.width.toDouble(), b.height.toDouble())
                                sel = s
                                read(b, s)
                            }
                        },
                ) {
                    Image(b.asImageBitmap(), contentDescription = null, contentScale = ContentScale.Fit, modifier = Modifier.fillMaxSize())
                    Canvas(Modifier.fillMaxSize()) {
                        if (stroke.size > 1) {
                            val p = Path().apply { moveTo(stroke[0].x, stroke[0].y); stroke.drop(1).forEach { lineTo(it.x, it.y) } }
                            drawPath(p, Melyviz.glow.copy(alpha = 0.85f), style = Stroke(width = 6f))
                        }
                        sel?.let { s ->
                            val pts = s.poly.map { fit.toView(it) }
                            if (pts.size > 2) {
                                val p = Path().apply { moveTo(pts[0].x, pts[0].y); pts.drop(1).forEach { lineTo(it.x, it.y) }; close() }
                                drawPath(p, Color.White.copy(alpha = 0.18f))
                                drawPath(p, Melyviz.glow, style = Stroke(width = 3f))
                            }
                        }
                    }
                    if (busy) Text("Olvasom…", style = Melyviz.label.copy(color = Melyviz.onGlow), modifier = Modifier.background(Melyviz.glow).padding(8.dp))
                }
                Hint(when {
                    busy -> "Olvasom a kijelölt részt…"
                    sel == null -> "Karikázz körbe egy részt; aláhúzás egy sort, koppintás egy szót jelöl."
                    else -> "Kijelölés: " + when (sel?.kind?.id) { "lasso" -> "karika"; "line" -> "sor"; else -> "szó" } + ". Új karikával újra olvas."
                })
                OutlinedTextField(
                    value = text, onValueChange = { text = it }, modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                    label = { Text("Kiolvasott szöveg") }, minLines = 3,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Melyviz.ink, unfocusedTextColor = Melyviz.ink, focusedBorderColor = Melyviz.glow,
                        unfocusedBorderColor = Melyviz.line, focusedLabelColor = Melyviz.glow, unfocusedLabelColor = Melyviz.muted, cursorColor = Melyviz.glow,
                    ),
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    VrgChip("⧉ Másolás", enabled = text.isNotBlank()) { copy(ctx, text); host.note("Vágólapon.") }
                    VrgChip("🔎 Keresés", enabled = text.isNotBlank()) {
                        val url = Circle.searchUrl(text, "google")
                        try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                        catch (e: ActivityNotFoundException) { host.note("Nincs böngésző a telefonon.") }
                    }
                    VrgChip("◎ Képkeresés", enabled = cutReady) {
                        val f = lastCut(ctx)
                        if (f.exists()) ctx.startActivity(FileStore.shareIntent(ctx, f, "image/png", "Képkeresés: válaszd a Google Lenst"))
                    }
                    VrgChip("💾 Mentés", enabled = text.isNotBlank()) {
                        val t = Circle.cleanText(text)
                        if (t == savedText) { host.note("Már mentve."); return@VrgChip }
                        scope.launch {
                            withContext(Dispatchers.IO) { keep(ctx, Circle.makeClip(t, platform = "mobile", source = source, mode = "text", engine = "mlkit-latin", note = "javítva")) }
                            savedText = t; host.note("Mentve.")
                        }
                    }
                }
            }
            Text("Kivágások a telefonon: ${all.size}", style = Melyviz.label.copy(color = Melyviz.ink), modifier = Modifier.padding(top = 14.dp, bottom = 4.dp))
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                VrgChip("⇪ Export a Data Vaultnak", enabled = all.isNotEmpty()) {
                    val i = exportIntent(ctx)
                    if (i == null) host.note("Még nincs kivágás.") else ctx.startActivity(i)
                }
            }
            all.take(8).forEach { c ->
                Text(
                    c.at.take(16).replace('T', ' ') + " · " + c.text.lineSequence().firstOrNull().orEmpty(),
                    style = Melyviz.small.copy(color = Melyviz.muted), maxLines = 1, overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.fillMaxWidth().clickable { copy(ctx, c.text); host.note("Vágólapon.") }.padding(vertical = 6.dp),
                )
            }
        }
    }

    @Composable
    private fun Hint(s: String) = Text(s, style = Melyviz.small.copy(color = Melyviz.muted), modifier = Modifier.padding(vertical = 6.dp))
}
