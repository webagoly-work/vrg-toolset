package hu.vrg.mobile.mirror

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.VrgLog
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.ui.FeatureTop
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.kit.ui.VrgSectionTitle
import hu.vrg.mobile.kit.ui.VrgToggle
import hu.vrg.mobile.mirror.core.Cam
import hu.vrg.mobile.mirror.core.MirrorSettings
import hu.vrg.mobile.mirror.core.MirrorToggles
import hu.vrg.mobile.mirror.core.Orient

// Tükör (WP M78): the screen. The camera fills it; the header (mode, ⚙) sits on top, the controls along the bottom
// (MirrorControls.kt), the touch lock over everything (LockLayer.kt). The picture's pose comes from mirror-core
// Orient; the preview runs in PreviewView's COMPATIBLE mode (a TextureView) because a SurfaceView ignores the
// rotation / mirror transform and gives no still (D-211).

@Composable
internal fun MirrorScreen(host: FeatureHost) {
    val ctx = LocalContext.current
    val s by MirrorFeature.settings.collectAsStateWithLifecycle()
    var granted by remember { mutableStateOf(hasCameraPermission(ctx)) }
    // "Don't ask again": the request answers false at once, so Android's app settings are offered instead (as QR párosítás)
    var denied by remember { mutableStateOf(false) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        granted = ok
        denied = !ok && !ActivityCompat.shouldShowRequestPermissionRationale(host.activity, Manifest.permission.CAMERA)
    }
    LifecycleResumeEffect(Unit) {
        granted = hasCameraPermission(ctx)
        onPauseOrDispose { }
    }

    // the keys reach the view only while it is on screen; leaving always unlocks (the app never comes back stuck)
    DisposableEffect(Unit) {
        MirrorKeys.onScreen = true
        onDispose { MirrorKeys.onScreen = false; MirrorKeys.unlockNow() }
    }
    // keep awake (toggle `awake`): the window flag through the host, no wake lock; the shell clears it when we leave
    val awake = s.isOn(MirrorToggles.AWAKE)
    DisposableEffect(awake) {
        host.keepScreenOn(awake)
        onDispose { host.keepScreenOn(false) }
    }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        if (granted) CameraStage(host, s)
        else Column(Modifier.fillMaxSize().padding(16.dp)) {
            FeatureTop(host, MirrorFeature.info, bar = true)
            Spacer(Modifier.height(24.dp))
            if (denied) {
                Text("A kamera engedélyét a telefon Beállításaiban lehet megadni (Engedélyek → Kamera).", style = Melyviz.label)
                Row(Modifier.padding(top = 10.dp)) {
                    VrgChip("Beállítások megnyitása", true) {
                        runCatching {
                            ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", ctx.packageName, null))
                                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                        }
                    }
                }
            } else {
                Text("A tükörhöz és a vizsgálókamerához kamera engedély kell.", style = Melyviz.label)
                Text("A kép csak a képernyőn jelenik meg: semmi nem kerül rögzítésre vagy mentésre. A zseblámpa is a kamerán keresztül világít, külön engedély nélkül.",
                    style = Melyviz.small, modifier = Modifier.padding(top = 6.dp))
                Row(Modifier.padding(top = 12.dp)) { VrgChip("Kamera engedélyezése", true) { ask.launch(Manifest.permission.CAMERA) } }
            }
        }
    }
}

private fun hasCameraPermission(ctx: Context) =
    ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

/** The live view: camera, picture pose, overlays, header and controls. */
@Composable
private fun CameraStage(host: FeatureHost, s: MirrorSettings) {
    val ctx = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val view = remember {
        PreviewView(ctx).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
            scaleType = PreviewView.ScaleType.FILL_CENTER
        }
    }
    val st = remember { StageState() }
    var camError by remember { mutableStateOf<String?>(null) }
    var camTry by remember { mutableIntStateOf(0) }
    var sheet by remember { mutableStateOf(false) }
    val cam = s.cam

    key(cam, camTry) {
        DisposableEffect(owner) {
            st.reset()
            var gone = false   // a fast camera switch: this bind must not land after its effect has left
            val future = ProcessCameraProvider.getInstance(ctx)
            future.addListener({
                if (gone) return@addListener
                val provider = future.get()
                val selector = if (cam == Cam.FRONT) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
                try {
                    if (!provider.hasCamera(selector)) {
                        camError = if (cam == Cam.FRONT) "Ezen a telefonon nincs elülső kamera." else "Ezen a telefonon nincs hátsó kamera."
                        return@addListener
                    }
                    val preview = Preview.Builder().build().also { it.setSurfaceProvider(view.surfaceProvider) }
                    provider.unbindAll()
                    st.attach(provider.bindToLifecycle(owner, selector, preview), owner)
                } catch (e: Exception) {
                    VrgLog.w(MirrorFeature.info.id, "Kamera hiba: ${e.message}")
                    camError = e.message ?: e.javaClass.simpleName
                }
            }, ContextCompat.getMainExecutor(ctx))
            onDispose {
                // unbinding also puts the torch out: leaving the view or switching camera never leaves it lit
                gone = true
                if (future.isDone) runCatching { future.get().unbindAll() }
                st.detach(owner)
            }
        }
    }

    BackHandler(enabled = sheet) { sheet = false }

    Box(Modifier.fillMaxSize()) {
        // the picture: live preview and, over it, the frozen still; posed by mirror-core
        BoxWithConstraints(Modifier.fillMaxSize()) {
            val w = with(LocalDensity.current) { maxWidth.toPx() }
            val h = with(LocalDensity.current) { maxHeight.toPx() }
            val pose = Orient.viewPose(Orient.picture(s, st.stillTurnsNow()), cam)
            val scale = if (st.frozen != null) Orient.fitScale(w, h, pose.turns) else Orient.coverScale(w, h, pose.turns)
            Box(Modifier.fillMaxSize().stillGestureLayer(st, view)) {
                Box(Modifier.fillMaxSize().graphicsLayer {
                    scaleX = (if (pose.mirror) -1f else 1f) * scale
                    scaleY = scale
                    rotationZ = pose.degrees
                }) {
                    AndroidView({ view }, Modifier.fillMaxSize())
                    StillImage(st)
                }
            }
        }
        PictureOverlays(s, st)

        // header: back, the two modes, ⚙
        Column(Modifier.fillMaxWidth().background(Color.Black.copy(alpha = 0.45f)).padding(horizontal = 8.dp, vertical = 2.dp)) {
            FeatureTop(host, MirrorFeature.info, title = cam.hu, bar = true) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Cam.entries.forEach { c -> VrgChip(c.hu, c == cam) { if (c != cam) MirrorFeature.update { it.withCam(c) } } }
                    VrgChip("⚙", sheet) { sheet = !sheet }
                }
            }
        }

        val err = camError
        if (err != null) {
            Column(Modifier.align(Alignment.Center).padding(24.dp).clip(RoundedCornerShape(Melyviz.radius)).background(Melyviz.raised).padding(16.dp)) {
                Text("A kamera nem indult: $err", style = Melyviz.label.copy(color = Melyviz.coral))
                Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    VrgChip("Újra", true) { camError = null; camTry++ }
                    val other = if (cam == Cam.FRONT) Cam.REAR else Cam.FRONT
                    VrgChip(other.hu) { camError = null; MirrorFeature.update { it.withCam(other) } }
                }
            }
        }

        MirrorControls(s, st, view, Modifier.align(Alignment.BottomCenter))

        if (sheet) SettingsSheet(s, Modifier.align(Alignment.TopEnd).padding(top = 56.dp, end = 8.dp)) { sheet = false }

        // over everything: while locked nothing underneath gets a touch (D-213)
        LockLayer(s)
    }
    StageEffects(host, s, st, view)
}

/** ⚙: every toggle of the registry that means something for this camera, drawn from MirrorToggles (one place). */
@Composable
private fun SettingsSheet(s: MirrorSettings, modifier: Modifier, close: () -> Unit) {
    val shape = RoundedCornerShape(Melyviz.radius)
    Column(
        modifier.widthIn(max = 380.dp).fillMaxWidth(0.92f).clip(shape).background(Melyviz.raised.copy(alpha = 0.96f))
            .verticalScroll(rememberScrollState()).padding(horizontal = 14.dp, vertical = 10.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Funkciók · ${s.cam.hu}", style = Melyviz.title, modifier = Modifier.weight(1f))
            VrgChip("Kész", true, onClick = close)
        }
        MirrorToggles.forCam(s.cam).forEach { t ->
            VrgToggle(t.hu, s.isOn(t)) { on -> MirrorFeature.update { it.with(t, on) } }
            Text(t.hint, style = Melyviz.small, modifier = Modifier.padding(bottom = 6.dp))
        }
        if (s.turns != 0 || s.flip) {
            VrgSectionTitle("Kézi állás")
            Row { VrgChip("⟳ ⇋ alaphelyzetbe") { MirrorFeature.update(MirrorSettings::straight) } }
        }
    }
}
