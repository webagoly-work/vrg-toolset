package hu.vrg.mobile.mirror

import android.os.SystemClock
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.mirror.core.MirrorSettings
import hu.vrg.mobile.mirror.core.MirrorToggles
import hu.vrg.mobile.mirror.core.TouchLock
import kotlinx.coroutines.delay

// Tükör (WP M78, D-213): the touch lock on screen. While locked, a layer over the whole view swallows every touch
// (the controls, the picture, the header) and Back; the machine (mirror-core TouchLock, in MirrorKeys so the volume
// keys reach it too) decides when it opens: the badge held 0.8 s, two fingers held 1.2 s, or a volume key twice.
// The picture stays fully visible: only a thin frame, a label and the badge are drawn.

@Composable
internal fun LockLayer(s: MirrorSettings) {
    // read here, before the early return below, so a lock from the 🔒 chip or a key redraws this layer
    val rev = MirrorKeys.lockRev.collectAsStateWithLifecycle().value
    val lock = MirrorKeys.lock
    // switching the lock off in ⚙ never leaves a lock behind it
    val lockOn = s.isOn(MirrorToggles.LOCK)
    LaunchedEffect(lockOn) { if (!lockOn && lock.locked) MirrorKeys.unlockNow() }
    if (!lock.locked) return

    var now by remember { mutableLongStateOf(SystemClock.uptimeMillis()) }
    val badge = remember { mutableStateOf(Rect.Zero) }
    val layerAt = remember { mutableStateOf(Offset.Zero) }

    // the clock: every frame while a hold runs (the ring fills, the hold completes), slowly otherwise (the hint expires)
    LaunchedEffect(rev) {
        while (lock.locked) {
            if (lock.holding) withFrameMillis { } else delay(200)
            now = SystemClock.uptimeMillis()
            if (lock.tick(now)) { MirrorKeys.changed(); break }
        }
    }
    BackHandler(enabled = true) {
        // Back is a touch too: swallowed, but it explains how to open
        lock.pointers(1, false, SystemClock.uptimeMillis()); lock.pointers(0, false, SystemClock.uptimeMillis()); MirrorKeys.changed()
    }

    Box(
        Modifier.fillMaxSize()
            .semantics { contentDescription = "Érintészár bekapcsolva. " + TouchLock.HINT }
            // pointer positions are local to the layer; the badge is measured in the root: both compared in the root
            .onGloballyPositioned { layerAt.value = it.positionInRoot() }
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val e = awaitPointerEvent(PointerEventPass.Initial)
                        val down = e.changes.filter { it.pressed }
                        val onBadge = down.size == 1 && badge.value.contains(down[0].position + layerAt.value)
                        val before = Triple(lock.phase, lock.hold, lock.hint(SystemClock.uptimeMillis()))
                        lock.pointers(down.size, onBadge, SystemClock.uptimeMillis())
                        e.changes.forEach { it.consume() }   // nothing reaches the view underneath
                        if (Triple(lock.phase, lock.hold, lock.hint(SystemClock.uptimeMillis())) != before) MirrorKeys.changed()
                    }
                }
            }
            .border(3.dp, Melyviz.coral.copy(alpha = 0.8f)),
    ) {
        Text(
            "🔒 ZÁRVA",
            style = Melyviz.readout.copy(color = Color.White, fontSize = 12.sp),
            modifier = Modifier.align(Alignment.TopCenter).padding(top = 14.dp)
                .clip(RoundedCornerShape(50)).background(Melyviz.coral.copy(alpha = 0.85f)).padding(horizontal = 12.dp, vertical = 4.dp),
        )
        Column(
            Modifier.align(Alignment.BottomCenter).padding(bottom = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (lock.hint(now)) {
                Text(
                    TouchLock.HINT, style = Melyviz.small.copy(color = Color.White), textAlign = TextAlign.Center,
                    modifier = Modifier.widthIn(max = 300.dp).clip(RoundedCornerShape(Melyviz.radiusSmall))
                        .background(Color.Black.copy(alpha = 0.7f)).padding(horizontal = 12.dp, vertical = 8.dp),
                )
            }
            // the badge: hold it; the ring fills (two fingers anywhere fill it too, more slowly)
            val progress = lock.progress(now)
            Box(
                Modifier.size(76.dp).onGloballyPositioned { badge.value = it.boundsInRoot() }
                    .clip(CircleShape).background(Color.Black.copy(alpha = 0.6f)),
                contentAlignment = Alignment.Center,
            ) {
                Canvas(Modifier.fillMaxSize()) {
                    val w = 5.dp.toPx()
                    val inset = w / 2
                    drawArc(Color.White.copy(alpha = 0.25f), 0f, 360f, false, Offset(inset, inset), Size(size.width - w, size.height - w), style = Stroke(w))
                    if (progress > 0f) drawArc(Melyviz.kelp, -90f, 360f * progress, false, Offset(inset, inset), Size(size.width - w, size.height - w), style = Stroke(w))
                }
                Text("🔒", fontSize = 28.sp)
            }
        }
    }
}
