package hu.vrg.kezjel.core

import kotlin.math.hypot
import kotlin.math.ln
import kotlin.math.min

// What the engine measures on one hand. Everything that decides a pose is measured in WORLD space and
// as a ratio (straightness, pinch distance over palm length), so the same hand gives the same numbers
// whether it is seen from above or with the fingertips pointing into the lens. Only the pointer's
// motion uses the IMAGE, and there only points that a pinch does not move (the knuckles and the wrist).

data class Features(
    /** Straightness of index, middle, ring, pinky: |MCP→TIP| / bone length sum. ~1 straight, ~0.5 curled. */
    val straight: FloatArray,
    /** Thumb straightness, CMC→TIP over its bones. */
    val thumbStraight: Float,
    /** Thumb tip ↔ index tip, over the palm length (wrist ↔ middle MCP). */
    val pinchIndex: Float,
    /** Thumb tip ↔ middle tip, over the palm length. */
    val pinchMiddle: Float,
    /** Palm length in metres (world). */
    val palmM: Float,
    /** The pointer anchor in the image: the mean of the wrist and the four knuckles (0..1). */
    val anchorX: Float,
    val anchorY: Float,
    /** ln of the knuckle span in the image (index MCP ↔ pinky MCP): grows as the hand nears the lens. */
    val logScale: Float,
    /** Knuckle span in the image, 0..1 of the frame width. */
    val span: Float,
    /** How much the middle finger points INTO the camera: 1 = straight at it, 0 = across, −1 = away. */
    val toward: Float,
    /** The smallest distance of any landmark to the frame's edge (0..0.5); < 0 = part of the hand is outside. */
    val margin: Float,
    val score: Float,
) {
    override fun equals(other: Any?) = this === other
    override fun hashCode() = System.identityHashCode(this)
}

object Measure {
    fun straightness(p: List<V3>, ids: IntArray): Float {
        var bones = 0f
        for (i in 0 until ids.size - 1) bones += p[ids[i]].dist(p[ids[i + 1]])
        if (bones < 1e-6f) return 0f
        return p[ids.first()].dist(p[ids.last()]) / bones
    }

    fun of(h: HandFrame): Features {
        val w = h.world
        val im = h.image
        val palm = w[Lm.WRIST].dist(w[Lm.MIDDLE_MCP]).coerceAtLeast(1e-4f)
        val straight = FloatArray(4) { straightness(w, Lm.FINGERS[it]) }
        val thumb = straightness(w, intArrayOf(Lm.THUMB_CMC, Lm.THUMB_MCP, Lm.THUMB_IP, Lm.THUMB_TIP))
        val anchorIds = intArrayOf(Lm.WRIST, Lm.INDEX_MCP, Lm.MIDDLE_MCP, Lm.RING_MCP, Lm.PINKY_MCP)
        var ax = 0f; var ay = 0f
        for (i in anchorIds) { ax += im[i].x; ay += im[i].y }
        ax /= anchorIds.size; ay /= anchorIds.size
        val span = hypot(im[Lm.INDEX_MCP].x - im[Lm.PINKY_MCP].x, im[Lm.INDEX_MCP].y - im[Lm.PINKY_MCP].y)
            .coerceAtLeast(1e-4f)
        val dir = (w[Lm.MIDDLE_TIP] - w[Lm.MIDDLE_MCP]).unit()
        var margin = 0.5f
        for (p in im) margin = min(margin, min(min(p.x, 1f - p.x), min(p.y, 1f - p.y)))
        return Features(
            straight = straight,
            thumbStraight = thumb,
            pinchIndex = w[Lm.THUMB_TIP].dist(w[Lm.INDEX_TIP]) / palm,
            pinchMiddle = w[Lm.THUMB_TIP].dist(w[Lm.MIDDLE_TIP]) / palm,
            palmM = palm,
            anchorX = ax, anchorY = ay,
            logScale = ln(span),
            span = span,
            toward = -dir.z,
            margin = margin,
            score = h.score,
        )
    }
}
