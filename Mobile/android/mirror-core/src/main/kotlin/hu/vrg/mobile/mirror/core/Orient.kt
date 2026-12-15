package hu.vrg.mobile.mirror.core

import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.max
import kotlin.math.sqrt

// Tükör (WP M78, D-215): how the picture is turned and mirrored.
//
// A picture transform is an element of D4, the square's eight symmetries: an optional horizontal mirror, then
// [turns] quarter turns clockwise. That is the order Android's view matrix applies them (scale first, then
// rotation), so feature-mirror sets graphicsLayer { scaleX = if (mirror) -1 else 1; rotationZ = turns * 90 } and
// nothing else.
//
// The live picture needs no automatic turn: a camera preview is a window, upright to the eye however the phone is
// held (CameraX's PreviewView keeps it so through every display rotation). The FROZEN still does: it was taken in the
// screen's frame, and once the phone is brought down from overhead or turned back from upside down, the still turns
// with the phone and shows the world on its side or upside down. So the still is turned by how much the screen's
// frame turned in the world since the freeze (toggle `rotate`), and stays upright to the eye.
//
// The screen frame's turn in the world comes from gravity: the accelerometer's x / y in the screen plane give the
// phone's physical quarter turn, in the numbering of Surface.ROTATION_* (0 upright, 1 = top to the left, 2 upside
// down, 3 = top to the right), minus the display's own rotation. Lying flat — overhead looking up into a ceiling, or
// down into a floor box — gravity has no direction in the screen plane, so the last turn is kept.

data class Pose(val turns: Int = 0, val mirror: Boolean = false) {
    /** This after [first]: (this ∘ first)(p) = this(first(p)). */
    fun after(first: Pose): Pose = Pose(Orient.norm(turns + if (mirror) -first.turns else first.turns), mirror != first.mirror)

    /** The pose that undoes this one. */
    fun inverse(): Pose = if (mirror) this else Pose(Orient.norm(-turns), false)

    val degrees: Float get() = Orient.norm(turns) * 90f

    companion object {
        val IDENTITY = Pose()
        val MIRROR = Pose(0, true)
        /** Upside down, i.e. a vertical flip: a half turn after a horizontal mirror. */
        val FLIP_VERTICAL = Pose(2, true)
    }
}

object Orient {
    /** Degrees past the half-way line before the turn changes (no flicker at 45°). */
    const val HYSTERESIS_DEG = 15.0
    /** Within this many degrees of lying flat, gravity gives no direction and the last turn is kept. */
    const val FLAT_DEG = 25.0

    fun norm(t: Int): Int = ((t % 4) + 4) % 4

    /**
     * The phone's physical quarter turn from the accelerometer (m/s², device axes: x right, y to the top, z out of the
     * screen), or [previous] when it lies flat or the reading is empty. Switches only once the angle is
     * [HYSTERESIS_DEG] past the half-way line to the next quarter.
     */
    fun physicalTurns(ax: Float, ay: Float, az: Float, previous: Int): Int {
        val inPlane = sqrt((ax * ax + ay * ay).toDouble())
        val all = sqrt((ax * ax + ay * ay + az * az).toDouble())
        if (all < 1e-3 || inPlane < 1e-3) return norm(previous)
        // tilt from flat: the in-plane share of gravity is sin(tilt)
        val tiltDeg = Math.toDegrees(kotlin.math.asin((inPlane / all).coerceIn(0.0, 1.0)))
        if (tiltDeg < FLAT_DEG) return norm(previous)
        val angle = (Math.toDegrees(atan2(ax.toDouble(), ay.toDouble())) + 360.0) % 360.0   // 0 upright, 90 top-left …
        val prev = norm(previous)
        if (angularDistance(angle, prev * 90.0) <= 45.0 + HYSTERESIS_DEG) return prev
        return norm(Math.round(angle / 90.0).toInt())
    }

    /** The screen frame's quarter turn in the world (counter-clockwise): the phone's physical turn less the display's. */
    fun screenTurns(physical: Int, display: Int): Int = norm(physical - display)

    /**
     * Quarter turns clockwise a still taken with the screen frame at [then] needs now that it is at [now] (both from
     * [screenTurns]), so it stays upright to the eye. Upside down at the freeze and upright now = 2.
     */
    fun stillTurns(then: Int, now: Int): Int = norm(now - then)

    /**
     * The transform the user should see: the front camera's mirror (toggle `flip`) first, then the manual flip and
     * turn (toggle `turn`), then, on a frozen still only, [stillTurns] (toggle `rotate`; 0 for the live picture).
     */
    fun picture(s: MirrorSettings, stillTurns: Int = 0): Pose {
        val camMirror = s.cam == Cam.FRONT && s.isOn(MirrorToggles.FLIP)
        var p = if (camMirror) Pose.MIRROR else Pose.IDENTITY
        if (s.isOn(MirrorToggles.TURN)) p = Pose(s.turns, s.flip).after(p)
        if (s.isOn(MirrorToggles.ROTATE)) p = Pose(stillTurns, false).after(p)
        return p
    }

    /**
     * CameraX's PreviewView already shows the front camera mirrored. The view must add a mirror only where what the
     * user should see differs from that: returns the transform to apply on top of the PreviewView.
     */
    fun viewPose(want: Pose, cam: Cam): Pose = if (cam == Cam.FRONT) want.after(Pose.MIRROR) else want

    /**
     * A w × h picture turned by an odd number of quarters no longer covers the w × h screen: the scale that makes it
     * cover again (1 for an even number of quarters).
     */
    fun coverScale(w: Float, h: Float, turns: Int): Float {
        if (norm(turns) % 2 == 0 || w <= 0f || h <= 0f) return 1f
        return max(w / h, h / w)
    }

    /** The other way round, for a still that must be seen whole: the scale that makes a turned w × h box fit inside w × h. */
    fun fitScale(w: Float, h: Float, turns: Int): Float {
        if (norm(turns) % 2 == 0 || w <= 0f || h <= 0f) return 1f
        return kotlin.math.min(w / h, h / w)
    }

    private fun angularDistance(a: Double, b: Double): Double {
        val d = abs(((a - b) % 360.0 + 360.0) % 360.0)
        return if (d > 180.0) 360.0 - d else d
    }
}

/** A plain low-pass filter for the accelerometer, so a shaking hand does not turn the picture. */
class GravityFilter(private val alpha: Float = 0.15f) {
    private var g: FloatArray? = null

    fun add(x: Float, y: Float, z: Float): FloatArray {
        val cur = g
        val next = if (cur == null) floatArrayOf(x, y, z)
        else floatArrayOf(cur[0] + alpha * (x - cur[0]), cur[1] + alpha * (y - cur[1]), cur[2] + alpha * (z - cur[2]))
        g = next
        return next
    }

    fun reset() { g = null }
}
