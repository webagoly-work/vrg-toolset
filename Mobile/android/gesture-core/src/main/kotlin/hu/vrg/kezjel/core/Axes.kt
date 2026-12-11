package hu.vrg.kezjel.core

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.exp

/** The One Euro filter (Casiez, Roussel, Vogel, CHI 2012): smooth when slow, quick when fast. */
class OneEuro(var minCutoff: Float = 1.2f, var beta: Float = 8f, var dCutoff: Float = 1f) {
    private var x = 0f
    private var dx = 0f
    private var lastMs = -1L

    fun reset() { lastMs = -1L }

    private fun alpha(cutoff: Float, dt: Float): Float {
        val tau = 1f / (2f * PI.toFloat() * cutoff)
        return 1f / (1f + tau / dt)
    }

    fun filter(v: Float, tMs: Long): Float {
        if (lastMs < 0) { x = v; dx = 0f; lastMs = tMs; return v }
        val dt = ((tMs - lastMs).coerceAtLeast(1L)) / 1000f
        lastMs = tMs
        val rawD = (v - x) / dt
        dx += alpha(dCutoff, dt) * (rawD - dx)
        val cutoff = minCutoff + beta * abs(dx)
        x += alpha(cutoff, dt) * (v - x)
        return x
    }
}

/**
 * From hand motion to screen motion. The input is the anchor's motion in the image and the change of
 * its scale: (dx, dy, dLogScale). The output is screen (right, down) in "hand units" (≈ image widths).
 *
 * The phone can stand in many ways (portrait or landscape, tilted, front or back camera), and what
 * "forward" looks like in the image depends on it: with the lens at hand height, a hand pushed towards
 * the phone mostly grows; with the phone looking down on it, it also moves up the frame. So the map is
 * a 2×3 matrix, and two strokes made by the user (→ right, then ↑ forward) set it ([calibrated]).
 */
data class AxisMap(val m: FloatArray) {
    init { require(m.size == 6) }

    fun apply(dx: Float, dy: Float, ds: Float): Pair<Float, Float> =
        (m[0] * dx + m[1] * dy + m[2] * ds) to (m[3] * dx + m[4] * dy + m[5] * ds)

    override fun equals(other: Any?) = other is AxisMap && other.m.contentEquals(m)
    override fun hashCode() = m.contentHashCode()

    companion object {
        /**
         * Front camera, phone standing in front of the hand, no calibration: the unmirrored frame shows the
         * user's right on its left, so x flips; pushing the hand forward (a mouse pushed up) grows it.
         */
        val FRONT_DEFAULT = AxisMap(floatArrayOf(-1f, 0f, 0f, 0f, 0f, -0.85f))

        /**
         * Solve M so that the right stroke r maps to (|r|, 0) and the forward stroke f to (0, −|r|):
         * M = T · (AᵀA)⁻¹ · Aᵀ, A = [r f] (3×2). Null when the strokes are too short or parallel.
         */
        fun calibrated(r: V3, f: V3): AxisMap? {
            val len = r.len()
            if (len < 0.03f || f.len() < 0.03f) return null
            val a = r.dot(r); val b = r.dot(f); val d = f.dot(f)
            val det = a * d - b * b
            if (abs(det) < 1e-4f * a * d) return null           // the two strokes are (almost) the same direction
            // (AᵀA)⁻¹ = 1/det [[d, −b], [−b, a]]; rows of (AᵀA)⁻¹Aᵀ:
            val p0 = (r * d - f * b) * (1f / det)             // picks the r component
            val p1 = (f * a - r * b) * (1f / det)             // picks the f component
            val sx = p0 * len
            val sy = p1 * (-len)
            return AxisMap(floatArrayOf(sx.x, sx.y, sx.z, sy.x, sy.y, sy.z))
        }

        /** Is the map usable at all (no NaN, not all zero)? */
        fun sane(m: AxisMap) = m.m.all { it.isFinite() } && m.m.any { abs(it) > 1e-6f }
    }
}

/** Records one calibration stroke: the smoothed anchor where it starts and where it ends. */
class Stroke {
    private var first: V3? = null
    private var last: V3? = null

    fun feed(f: Features) {
        val p = V3(f.anchorX, f.anchorY, f.logScale)
        if (first == null) first = p
        last = p
    }

    /** (dx, dy, dLogScale) from the first frame to the last, or null if nothing was seen. */
    fun delta(): V3? { val a = first ?: return null; val b = last ?: return null; return b - a }
}

/** A decaying average of the hand's speed, for the pointer's acceleration curve. */
internal fun ease(prev: Float, now: Float, dtS: Float, tauS: Float = 0.08f): Float =
    prev + (now - prev) * (1f - exp(-dtS / tauS))
