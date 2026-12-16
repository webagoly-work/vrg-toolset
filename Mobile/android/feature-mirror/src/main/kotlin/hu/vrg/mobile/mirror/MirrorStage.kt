package hu.vrg.mobile.mirror

import android.view.WindowManager
import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.camera.core.Camera
import androidx.camera.core.TorchState
import androidx.camera.view.PreviewView
import androidx.lifecycle.LifecycleOwner
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.mirror.core.GravityFilter
import hu.vrg.mobile.mirror.core.MirrorSettings
import hu.vrg.mobile.mirror.core.MirrorToggles
import hu.vrg.mobile.mirror.core.Orient
import hu.vrg.mobile.mirror.core.Zoom
import kotlin.math.abs

// Tükör (WP M78): the view's session state (camera, zoom, the frozen still) and the parts drawn round the picture.
// Session state is never stored: the view always opens live, unlit and at 1× (D-217).

internal class StageState {
    var camera by mutableStateOf<Camera?>(null)
        private set
    var zoom by mutableFloatStateOf(1f)
        private set
    var zoomMin by mutableFloatStateOf(1f)
        private set
    var zoomMax by mutableFloatStateOf(1f)
        private set

    /** The frozen still (a copy of the preview as shown, in memory only, D-212), or null while live. */
    var frozen by mutableStateOf<ImageBitmap?>(null)
        private set
    /** The screen frame's turn in the world when the still was taken, and now (mirror-core Orient.screenTurns). */
    var frozenTurns by mutableIntStateOf(0)
        private set
    var screenTurns by mutableIntStateOf(0)
    /** The still's own pinch and drag (live, a pinch zooms the camera instead). */
    var stillScale by mutableFloatStateOf(1f)
        private set
    var stillOffset by mutableStateOf(Offset.Zero)
        private set

    /** The camera has a flash unit (the torch chip is offered), and whether it is lit (CameraX's own torch state). */
    var hasTorch by mutableStateOf(false)
        private set
    var torch by mutableStateOf(false)
        private set

    /** The camera's zoom range and torch state arrive once it is open: they are observed, not read at bind time. */
    fun attach(c: Camera, owner: LifecycleOwner) {
        camera = c
        hasTorch = c.cameraInfo.hasFlashUnit()
        c.cameraInfo.zoomState.observe(owner) { z ->
            if (z != null && (z.minZoomRatio != zoomMin || z.maxZoomRatio != zoomMax)) {
                zoomMin = z.minZoomRatio; zoomMax = z.maxZoomRatio
                zoom = Zoom.clamp(zoom, zoomMin, zoomMax)
            }
        }
        c.cameraInfo.torchState.observe(owner) { t -> torch = t == TorchState.ON }
        zoomTo(1f)
    }

    fun detach(owner: LifecycleOwner) {
        camera?.cameraInfo?.let { it.zoomState.removeObservers(owner); it.torchState.removeObservers(owner) }
        camera = null; hasTorch = false; torch = false
    }

    /** A camera change: live, 1×. */
    fun reset() { release(); zoom = 1f; zoomMin = 1f; zoomMax = 1f }

    fun zoomTo(r: Float) {
        zoom = Zoom.clamp(r, zoomMin, zoomMax)
        camera?.cameraControl?.setZoomRatio(zoom)
    }

    /** The torch, through the camera (no flashlight permission, no second camera user). */
    fun torchTo(on: Boolean) {
        if (!hasTorch) return
        camera?.cameraControl?.enableTorch(on)
    }

    /** Hold the picture as it is now, or let it go. */
    fun toggleFreeze(view: PreviewView) {
        if (frozen != null) { release(); return }
        val b = view.bitmap ?: return   // no frame yet
        frozen = b.asImageBitmap()
        frozenTurns = screenTurns
        stillScale = 1f; stillOffset = Offset.Zero
    }

    fun release() { frozen = null; stillScale = 1f; stillOffset = Offset.Zero }

    /** The still's own turn now (0 while live): how far the phone turned since the freeze. */
    fun stillTurnsNow(): Int = if (frozen != null) Orient.stillTurns(frozenTurns, screenTurns) else 0

    fun pinchStill(factor: Float, pan: Offset) {
        stillScale = (stillScale * factor).coerceIn(1f, Zoom.STILL_MAX)
        stillOffset = if (stillScale <= 1.001f) Offset.Zero else stillOffset + pan
    }

    fun stillUnzoom() { stillScale = 1f; stillOffset = Offset.Zero }
}

/**
 * Taps and pinches on the picture: a tap freezes / releases (toggle `freeze`); a pinch zooms the camera while live and
 * the still while frozen (toggle `zoom`). The still's own zoom and drag are applied here too, in the screen's frame.
 */
internal fun Modifier.stillGestureLayer(st: StageState, view: PreviewView): Modifier = this
    .pointerInput(st) {
        detectTapGestures(onTap = {
            if (MirrorFeature.settings.value.isOn(MirrorToggles.FREEZE)) st.toggleFreeze(view)
        })
    }
    .pointerInput(st) {
        detectTransformGestures { _, pan, factor, _ ->
            if (!MirrorFeature.settings.value.isOn(MirrorToggles.ZOOM)) return@detectTransformGestures
            if (st.frozen != null) st.pinchStill(factor, pan)
            else if (factor != 1f) st.zoomTo(Zoom.pinch(st.zoom, factor, st.zoomMin, st.zoomMax))
        }
    }
    .graphicsLayer {
        scaleX = st.stillScale
        scaleY = st.stillScale
        translationX = st.stillOffset.x
        translationY = st.stillOffset.y
    }

/** The frozen still over the live preview, in the preview's own size (it was taken from it). */
@Composable
internal fun StillImage(st: StageState) {
    val still = st.frozen ?: return
    Image(still, contentDescription = "Kimerevített kép", modifier = Modifier.fillMaxSize().background(Color.Black), contentScale = ContentScale.FillBounds)
}

/** What lies over the picture but under the controls: the fill light, the grid, the "frozen" pill. */
@Composable
internal fun PictureOverlays(s: MirrorSettings, st: StageState) {
    Box(Modifier.fillMaxSize()) {
        if (s.active(MirrorToggles.GRID)) {
            Canvas(Modifier.fillMaxSize()) {
                val c = Color.White.copy(alpha = 0.45f)
                val stroke = 1.dp.toPx()
                for (i in 1..2) {
                    drawLine(c, Offset(size.width * i / 3f, 0f), Offset(size.width * i / 3f, size.height), stroke)
                    drawLine(c, Offset(0f, size.height * i / 3f), Offset(size.width, size.height * i / 3f), stroke)
                }
                val arm = 14.dp.toPx()
                val m = center
                drawLine(c, Offset(m.x - arm, m.y), Offset(m.x + arm, m.y), stroke * 1.5f)
                drawLine(c, Offset(m.x, m.y - arm), Offset(m.x, m.y + arm), stroke * 1.5f)
            }
        }
        if (s.active(MirrorToggles.FILL)) {
            // the fill light: a white frame lights the face from the screen itself (with `boost` the screen is at full brightness)
            Box(Modifier.fillMaxSize().border(FILL_WIDTH, Color.White))
        }
        if (st.frozen != null) {
            Text(
                if (st.stillScale > 1.001f) "KIMEREVÍTVE · ${Zoom.label(st.stillScale)}" else "KIMEREVÍTVE · koppints az élő képhez",
                style = Melyviz.readout.copy(color = Melyviz.onGlow),
                modifier = Modifier.align(Alignment.TopCenter).padding(top = 64.dp)
                    .clip(RoundedCornerShape(50)).background(Melyviz.sand).padding(horizontal = 12.dp, vertical = 5.dp),
            )
        }
    }
}

private val FILL_WIDTH = 36.dp

/** The bottom bar: a control for each toggle that is on and means something for this camera. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun MirrorControls(s: MirrorSettings, st: StageState, view: PreviewView, modifier: Modifier) {
    FlowRow(
        modifier.fillMaxWidth().background(Color.Black.copy(alpha = 0.45f)).padding(horizontal = 10.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (s.active(MirrorToggles.ZOOM)) {
            if (st.frozen != null) {
                if (st.stillScale > 1.001f) VrgChip("1×") { st.stillUnzoom() }
            } else Zoom.chips(st.zoomMin, st.zoomMax).takeIf { it.size > 1 }?.forEach { r ->
                VrgChip(Zoom.label(r), abs(st.zoom - r) < 0.05f) { st.zoomTo(r) }
            }
        }
        if (s.active(MirrorToggles.TORCH) && st.hasTorch) {
            VrgChip(if (st.torch) "🔦 Lámpa ki" else "🔦 Lámpa", st.torch) { st.torchTo(!st.torch) }
        }
        if (s.active(MirrorToggles.FREEZE)) {
            VrgChip(if (st.frozen != null) "▶ Élő kép" else "❚❚ Kimerevítés", st.frozen != null) { st.toggleFreeze(view) }
        }
        if (s.active(MirrorToggles.TURN)) {
            VrgChip(if (s.turns != 0) "⟳ ${s.turns * 90}°" else "⟳", s.turns != 0) { MirrorFeature.update { it.turned() } }
            VrgChip("⇋", s.flip) { MirrorFeature.update { it.flipped() } }
        }
        if (s.active(MirrorToggles.LOCK)) {
            VrgChip("🔒 Zár") { MirrorKeys.lockNow() }
        }
    }
}

/** Window and sensor effects that last while the view is open, each undone when it leaves. */
@Composable
internal fun StageEffects(host: FeatureHost, s: MirrorSettings, st: StageState, view: PreviewView) {
    // the brightness override (toggle `boost`, and the fill light, which is no light at half brightness): set by the
    // feature and restored when it leaves (D-216: FeatureHost offers only keepScreenOn)
    val bright = s.active(MirrorToggles.BOOST) || s.active(MirrorToggles.FILL)
    DisposableEffect(bright) {
        val window = host.activity.window
        val before = window.attributes.screenBrightness
        if (bright) window.attributes = window.attributes.apply { screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL }
        onDispose { if (bright) window.attributes = window.attributes.apply { screenBrightness = before } }
    }
    // a volume key asked to freeze / release (MirrorKeys, D-214)
    LaunchedEffect(st, view) { MirrorKeys.freeze.collect { st.toggleFreeze(view) } }
    // the screen frame's turn in the world, for the still (toggle `rotate`): gravity, smoothed, snapped with hysteresis,
    // kept while the phone lies flat (mirror-core Orient). Only while the view is open and the toggle is on.
    val rotate = s.isOn(MirrorToggles.ROTATE)
    DisposableEffect(rotate) {
        val sm = host.activity.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        val acc = sm?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        if (!rotate || sm == null || acc == null) return@DisposableEffect onDispose { }
        val filter = GravityFilter()
        var physical = 0
        val listener = object : SensorEventListener {
            override fun onSensorChanged(e: SensorEvent) {
                val g = filter.add(e.values[0], e.values[1], e.values[2])
                physical = Orient.physicalTurns(g[0], g[1], g[2], physical)
                @Suppress("DEPRECATION")
                val display = host.activity.windowManager.defaultDisplay.rotation
                st.screenTurns = Orient.screenTurns(physical, display)
            }
            override fun onAccuracyChanged(s: Sensor?, a: Int) {}
        }
        sm.registerListener(listener, acc, SensorManager.SENSOR_DELAY_UI)
        onDispose { sm.unregisterListener(listener) }
    }
}
