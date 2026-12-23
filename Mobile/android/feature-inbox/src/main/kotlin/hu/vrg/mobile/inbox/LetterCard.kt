package hu.vrg.mobile.inbox

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import hu.vrg.mobile.kit.ui.VrgChip

private val Phosphor = Color(0xFFFFB000)

/** A letter card over the list; Back or a tap outside closes it. */
@Composable
fun LetterCardDialog(card: LetterCardData, onClose: () -> Unit) {
    var crt by rememberSaveable(card.id) { mutableStateOf(card.crt) }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxWidth().padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            LetterCard(card, crt)
            Spacer(Modifier.height(8.dp))
            VrgChip("CRT", selected = crt) { crt = !crt }
            Spacer(Modifier.height(6.dp))
            VrgChip("Bezárás") { onClose() }
        }
    }
}

/** The card itself: a rounded frame in the accent, centred text; a tap turns it over. [crt] tints it like a tube. */
@Composable
fun LetterCard(card: LetterCardData, crt: Boolean, modifier: Modifier = Modifier) {
    var flipped by rememberSaveable(card.id) { mutableStateOf(false) }
    // Compose animations follow the system's animator duration scale, so "remove animations" flips at once
    val angle by animateFloatAsState(if (flipped) 180f else 0f, tween(550), label = "flip")
    val showBack = angle > 90f && card.back != null
    val side = if (showBack) card.back!! else card.front
    val accent = if (crt) Phosphor else Color(0xFF000000 or card.accent.toLong())
    val ink = if (crt) Phosphor else Color(0xFFE9E7E2)
    val style = TextStyle(
        color = ink, fontFamily = FontFamily.Monospace, fontSize = 14.sp, lineHeight = 22.sp, textAlign = TextAlign.Center,
        shadow = if (crt) Shadow(Phosphor.copy(alpha = 0.7f), Offset.Zero, 12f) else null,
    )
    val shape = RoundedCornerShape(13.dp)
    val uri = LocalUriHandler.current
    val canFlip = card.back != null

    Column(modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        Column(
            Modifier.fillMaxWidth()
                .graphicsLayer {
                    rotationY = if (showBack) angle - 180f else angle
                    cameraDistance = 14f * density
                }
                .clip(shape)
                .background(if (crt) Color(0xFF0A0700) else Color(0xFF0D0C0B))
                .drawWithContent {
                    drawContent()
                    if (crt) {
                        val step = 3.dp.toPx()
                        var y = 0f
                        while (y < size.height) {
                            drawRect(Color.Black.copy(alpha = 0.32f), Offset(0f, y), Size(size.width, step / 3))
                            y += step
                        }
                    }
                }
                .border(1.5.dp, accent, shape)
                .clickable(enabled = canFlip, onClickLabel = "Megfordítás") { flipped = !flipped }
                .heightIn(min = 260.dp, max = 480.dp)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            side.lines.forEach { Text(it, style = style) }
            if (side.links.isNotEmpty()) Spacer(Modifier.height(14.dp))
            side.links.forEach { link ->
                Text(
                    link.text, style = style.copy(textDecoration = TextDecoration.Underline),
                    modifier = Modifier.clickable(onClickLabel = link.url) { runCatching { uri.openUri(link.url) } }.padding(vertical = 8.dp),
                )
            }
        }
        Text(
            if (canFlip) "koppints a megfordításhoz · vissza a bezáráshoz" else "vissza a bezáráshoz",
            style = style.copy(fontSize = 11.sp, color = ink.copy(alpha = 0.6f), shadow = null),
            modifier = Modifier.padding(top = 8.dp),
        )
    }
}
