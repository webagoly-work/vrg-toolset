package hu.vrg.mobile.mirror.core

import kotlin.math.cos
import kotlin.math.sin
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class OrientZoomTest {

    private val all: List<Pose> = (0..3).flatMap { t -> listOf(Pose(t, false), Pose(t, true)) }

    /** The pose applied to a point of the plane, the way Android's view matrix does it (mirror x, then turn clockwise). */
    private fun apply(p: Pose, x: Int, y: Int): Pair<Int, Int> {
        var px = if (p.mirror) -x else x
        var py = y
        repeat(Orient.norm(p.turns)) { val nx = -py; val ny = px; px = nx; py = ny }   // clockwise on screen (y down)
        return px to py
    }

    @Test fun poseCompositionMatchesThePoints() {
        val pts = listOf(1 to 2, -3 to 1, 2 to -5)
        for (a in all) for (b in all) {
            val ab = a.after(b)
            pts.forEach { (x, y) ->
                val (bx, by) = apply(b, x, y)
                assertEquals(apply(a, bx, by), apply(ab, x, y), "$a after $b at ($x,$y)")
            }
        }
    }

    @Test fun groupLaws() {
        for (a in all) {
            assertEquals(a, a.after(Pose.IDENTITY))
            assertEquals(a, Pose.IDENTITY.after(a))
            assertEquals(Pose.IDENTITY, a.after(a.inverse()), "$a")
            assertEquals(Pose.IDENTITY, a.inverse().after(a), "$a")
        }
        assertEquals(Pose.IDENTITY, Pose.MIRROR.after(Pose.MIRROR))
        // a vertical flip turns (x, y) into (x, -y)
        assertEquals(3 to -4, apply(Pose.FLIP_VERTICAL, 3, 4))
        assertEquals(-3 to 4, apply(Pose.MIRROR, 3, 4))
        assertEquals(270f, Pose(-1).degrees)
    }

    private fun g(deg: Double, tiltDeg: Double = 90.0): Triple<Float, Float, Float> {
        // gravity's reaction (what the accelerometer reads): in-plane part pointing to the world's up
        val r = Math.toRadians(deg)
        val inPlane = 9.81 * sin(Math.toRadians(tiltDeg))
        val z = 9.81 * cos(Math.toRadians(tiltDeg))
        return Triple((inPlane * sin(r)).toFloat(), (inPlane * cos(r)).toFloat(), z.toFloat())
    }

    private fun turns(deg: Double, prev: Int, tilt: Double = 90.0): Int {
        val (x, y, z) = g(deg, tilt)
        return Orient.physicalTurns(x, y, z, prev)
    }

    @Test fun gravityGivesTheSurfaceRotationNumbers() {
        assertEquals(0, turns(0.0, 0), "upright")
        assertEquals(1, turns(90.0, 0), "top to the left (x reads +g) = ROTATION_90")
        assertEquals(2, turns(180.0, 0), "upside down")
        assertEquals(3, turns(270.0, 0), "top to the right = ROTATION_270")
        assertEquals(3, turns(-90.0, 0))
    }

    @Test fun hysteresisHoldsTheTurnPastHalfWay() {
        assertEquals(0, turns(55.0, 0), "55° is not enough to leave upright")
        assertEquals(0, turns(60.0, 0), "exactly at the margin: stay")
        assertEquals(1, turns(61.0, 0))
        assertEquals(1, turns(35.0, 1), "and back: 35° still counts as the left turn")
        assertEquals(0, turns(29.0, 1))
        assertEquals(2, turns(225.0 - 1.0, 2))
        assertEquals(0, turns(350.0, 3), "350° from the right turn is upright")
    }

    @Test fun flatKeepsTheLastTurn() {
        assertEquals(2, turns(0.0, 2, tilt = 10.0), "overhead looking up: keep")
        assertEquals(1, turns(180.0, 1, tilt = 24.0))
        assertEquals(2, turns(180.0, 1, tilt = 30.0), "tilted enough: gravity decides again")
        assertEquals(3, Orient.physicalTurns(0f, 0f, 9.81f, 3))
        assertEquals(1, Orient.physicalTurns(0f, 0f, 0f, 5), "no reading: the previous, normalised")
    }

    @Test fun screenFrameIsPhysicalMinusDisplay() {
        assertEquals(0, Orient.screenTurns(1, 1), "the system rotated with the phone: the screen frame is upright")
        assertEquals(2, Orient.screenTurns(2, 0), "upside down on a portrait-only screen")
        assertEquals(1, Orient.screenTurns(1, 0))
        assertEquals(3, Orient.screenTurns(0, 1))
    }

    @Test fun theStillFollowsThePhone() {
        assertEquals(2, Orient.stillTurns(then = 2, now = 0), "frozen upside down, read upright: half a turn")
        assertEquals(0, Orient.stillTurns(1, 1), "not moved: nothing")
        assertEquals(3, Orient.stillTurns(1, 0), "frozen top-left, brought upright: a quarter back")
        assertEquals(1, Orient.stillTurns(3, 0))
        // through the screen frame: a system that rotated the display in between is accounted for
        val then = Orient.screenTurns(physical = 1, display = 1)
        val now = Orient.screenTurns(physical = 0, display = 0)
        assertEquals(0, Orient.stillTurns(then, now), "the display followed the phone both times: the still is already upright")
        // and the still turned this way really is upright: content fixed to the screen turns with it, the pose undoes it
        // (the screen turned t1 − t0 quarters counter-clockwise in the world; the pose turns the still back clockwise)
        for (t0 in 0..3) for (t1 in 0..3) assertEquals(0, Orient.norm((t1 - t0) - Orient.stillTurns(t0, t1)), "$t0 → $t1")
    }

    @Test fun picturePose() {
        val front = MirrorSettings.DEFAULT
        assertEquals(Pose.MIRROR, Orient.picture(front), "a mirror by default")
        assertEquals(Pose.IDENTITY, Orient.picture(front.with(MirrorToggles.FLIP, false)))
        val rear = front.withCam(Cam.REAR)
        assertEquals(Pose.IDENTITY, Orient.picture(rear), "flip means nothing on the rear camera; the live picture never auto-turns")
        assertEquals(Pose(2), Orient.picture(rear, 2), "a still frozen upside down")
        assertEquals(Pose.IDENTITY, Orient.picture(rear.with(MirrorToggles.ROTATE, false), 2), "rotate off")
        val manual = rear.turned().flipped()
        assertEquals(Pose(1, true), Orient.picture(manual))
        assertEquals(Pose(0, false), Orient.picture(manual.with(MirrorToggles.TURN, false)), "turn off hides the manual pose")
        assertEquals(Pose(3, true), Orient.picture(manual, 2), "the still's turn on top of the manual one")
        // front: manual flip undoes the mirror
        assertEquals(Pose.IDENTITY, Orient.picture(front.flipped()))
    }

    @Test fun viewPoseAccountsForPreviewViewsOwnMirror() {
        // the front preview arrives mirrored already: a mirror wanted = nothing to add
        assertEquals(Pose.IDENTITY, Orient.viewPose(Pose.MIRROR, Cam.FRONT))
        assertEquals(Pose.MIRROR, Orient.viewPose(Pose.IDENTITY, Cam.FRONT))
        assertEquals(Pose(2), Orient.viewPose(Pose(2), Cam.REAR))
        for (p in all) {
            // what the user sees = the view's pose after PreviewView's mirror
            assertEquals(p, Orient.viewPose(p, Cam.FRONT).after(Pose.MIRROR))
            assertEquals(p, Orient.viewPose(p, Cam.REAR))
        }
    }

    @Test fun coverScale() {
        assertEquals(1f, Orient.coverScale(1080f, 2400f, 0))
        assertEquals(1f, Orient.coverScale(1080f, 2400f, 2))
        assertEquals(2400f / 1080f, Orient.coverScale(1080f, 2400f, 1), 0.0001f)
        assertEquals(2400f / 1080f, Orient.coverScale(2400f, 1080f, 3), 0.0001f)
        assertEquals(1f, Orient.coverScale(0f, 100f, 1))
        assertEquals(1080f / 2400f, Orient.fitScale(1080f, 2400f, 1), 0.0001f)
        assertEquals(1f, Orient.fitScale(1080f, 2400f, 2))
        assertEquals(1f, Orient.fitScale(1080f, 0f, 3))
    }

    @Test fun gravityFilterSmooths() {
        val f = GravityFilter(0.5f)
        assertEquals(listOf(0f, 10f, 0f), f.add(0f, 10f, 0f).toList())
        assertEquals(listOf(5f, 5f, 0f), f.add(10f, 0f, 0f).toList())
        f.reset()
        assertEquals(listOf(1f, 2f, 3f), f.add(1f, 2f, 3f).toList())
    }

    @Test fun zoomChipsFitTheCamera() {
        assertEquals(listOf(1f, 2f, 4f, 8f), Zoom.chips(1f, 8f))
        assertEquals(listOf(1f, 2f, 4f, 5f), Zoom.chips(1f, 5f), "the camera's max is offered")
        assertEquals(listOf(1f, 2f, 4f, 8f, 10f), Zoom.chips(1f, 10f))
        assertEquals(listOf(1f), Zoom.chips(1f, 1f), "no zoom on this camera: one chip")
        assertEquals(listOf(1f, 2f), Zoom.chips(0.6f, 2f), "an ultra-wide min below 1× is not a chip of its own")
        assertEquals(listOf(1f), Zoom.chips(0f, 0f), "unknown range")
    }

    @Test fun zoomNextPinchClamp() {
        assertEquals(2f, Zoom.next(1f, 1f, 8f))
        assertEquals(4f, Zoom.next(2.5f, 1f, 8f))
        assertEquals(1f, Zoom.next(8f, 1f, 8f), "after the last, back to 1×")
        assertEquals(3f, Zoom.pinch(2f, 1.5f, 1f, 8f))
        assertEquals(8f, Zoom.pinch(6f, 2f, 1f, 8f))
        assertEquals(1f, Zoom.pinch(1.2f, 0.5f, 1f, 8f))
        assertEquals(2f, Zoom.pinch(2f, Float.NaN, 1f, 8f))
        assertEquals(1f, Zoom.clamp(0.5f, 0f, 0f))
        assertEquals(0.6f, Zoom.clamp(0.5f, 0.6f, 5f))
    }

    @Test fun zoomLabels() {
        assertEquals("1×", Zoom.label(1f))
        assertEquals("2,5×", Zoom.label(2.5f))
        assertEquals("10×", Zoom.label(10.02f))
        assertFalse(Zoom.label(4f).contains('.'))
        assertTrue(Zoom.label(1.25f).endsWith("×"))
    }
}
