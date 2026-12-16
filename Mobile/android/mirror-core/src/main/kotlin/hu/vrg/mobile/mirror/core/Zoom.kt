package hu.vrg.mobile.mirror.core

import kotlin.math.abs

// Tükör (WP M78): the zoom rules. Live, the ratio goes to CameraX (its own min / max, which differ per camera and per
// phone); on a frozen still the same rules scale the still itself, between 1× and [STILL_MAX].

object Zoom {
    /** The chips' ratios; only those inside the camera's range are offered, plus the camera's max. */
    val PRESETS: List<Float> = listOf(1f, 2f, 4f, 8f)
    const val STILL_MAX = 8f

    fun clamp(ratio: Float, min: Float, max: Float): Float {
        val lo = if (min > 0f) min else 1f
        val hi = if (max >= lo) max else lo
        return ratio.coerceIn(lo, hi)
    }

    /** The chips for a camera's range: the presets inside it, then its max if that is not one of them already. */
    fun chips(min: Float, max: Float): List<Float> {
        val lo = if (min > 0f) min else 1f
        val inside = PRESETS.filter { it >= lo - EPS && it <= max + EPS }
        val withMax = if (max > lo + EPS && inside.none { near(it, max) }) inside + max else inside
        return withMax.ifEmpty { listOf(lo) }
    }

    /** The next chip up from [current], back to the first after the last (a one-button zoom). */
    fun next(current: Float, min: Float, max: Float): Float {
        val c = chips(min, max)
        return c.firstOrNull { it > current + EPS } ?: c.first()
    }

    /** A pinch: the current ratio times the gesture's scale factor, kept inside the range. */
    fun pinch(current: Float, factor: Float, min: Float, max: Float): Float =
        if (factor.isNaN() || factor <= 0f) clamp(current, min, max) else clamp(current * factor, min, max)

    /** The chip's caption: "1×", "2×", "2,5×" (Hungarian decimal comma), "10×". */
    fun label(ratio: Float): String {
        val r = Math.round(ratio * 10f) / 10f
        val s = if (abs(r - Math.round(r)) < EPS) Math.round(r).toString() else r.toString().replace('.', ',')
        return s + "×"
    }

    private const val EPS = 0.01f
    private fun near(a: Float, b: Float) = abs(a - b) < 0.05f
}
