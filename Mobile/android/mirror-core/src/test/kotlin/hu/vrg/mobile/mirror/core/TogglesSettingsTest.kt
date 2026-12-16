package hu.vrg.mobile.mirror.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class TogglesSettingsTest {

    @Test fun everyToggleIdIsUniqueAndAStableKey() {
        val ids = MirrorToggles.ALL.map { it.id }
        assertEquals(ids.size, ids.toSet().size, "duplicate toggle id")
        ids.forEach { assertTrue(Regex("[a-z][a-z0-9]*").matches(it), "id '$it' must be a lowercase word (it is a settings key)") }
        MirrorToggles.ALL.forEach {
            assertTrue(it.hu.isNotBlank() && it.hint.isNotBlank(), it.id)
            assertTrue(it.cams.isNotEmpty(), "${it.id}: applies to no camera")
        }
    }

    @Test fun theFoundersFunctionsAreAllThere() {
        // the brief's list (M78): mirror flip, grid, zoom, torch, freeze, fill light, picture flip/rotate, brightness
        // boost, keep awake, touch lock, and the volume key
        val want = setOf("flip", "grid", "zoom", "torch", "freeze", "fill", "rotate", "turn", "boost", "awake", "lock", "volume")
        assertEquals(want, MirrorToggles.ALL.map { it.id }.toSet())
    }

    @Test fun cameraSpecificToggles() {
        assertEquals(setOf(Cam.FRONT), MirrorToggles.FLIP.cams)
        assertEquals(setOf(Cam.FRONT), MirrorToggles.FILL.cams)
        assertEquals(setOf(Cam.REAR), MirrorToggles.TORCH.cams)
        assertFalse(MirrorToggles.TORCH in MirrorToggles.forCam(Cam.FRONT))
        assertFalse(MirrorToggles.FLIP in MirrorToggles.forCam(Cam.REAR))
        assertTrue(MirrorToggles.LOCK in MirrorToggles.forCam(Cam.FRONT) && MirrorToggles.LOCK in MirrorToggles.forCam(Cam.REAR))
        assertEquals(MirrorToggles.TORCH, MirrorToggles.byId("torch"))
        assertNull(MirrorToggles.byId("nincs"))
    }

    @Test fun defaultsAndActive() {
        val s = MirrorSettings.DEFAULT
        assertEquals(Cam.FRONT, s.cam)
        assertTrue(s.isOn(MirrorToggles.FLIP), "a mirror is mirrored by default")
        assertTrue(s.isOn(MirrorToggles.AWAKE), "keep awake by default")
        assertFalse(s.isOn(MirrorToggles.BOOST))
        assertTrue(s.isOn(MirrorToggles.TORCH))
        assertFalse(s.active(MirrorToggles.TORCH), "no torch control on the front camera")
        assertTrue(s.withCam(Cam.REAR).active(MirrorToggles.TORCH))
        assertFalse(s.with(MirrorToggles.TORCH, false).withCam(Cam.REAR).active(MirrorToggles.TORCH))
    }

    @Test fun volumeKeyFreezesOnlyWithBothToggles() {
        val s = MirrorSettings.DEFAULT
        assertTrue(s.volumeFreezes(), "default: the volume key is the shutter for the overhead hold")
        assertFalse(s.with(MirrorToggles.VOLUME, false).volumeFreezes())
        assertFalse(s.with(MirrorToggles.FREEZE, false).volumeFreezes(), "no freeze, nothing to freeze with")
    }

    @Test fun manualTurnAndFlip() {
        var s = MirrorSettings.DEFAULT
        repeat(5) { s = s.turned() }
        assertEquals(1, s.turns, "five quarter turns = one")
        s = s.flipped()
        assertTrue(s.flip)
        assertEquals(MirrorSettings.DEFAULT.copy(turns = 0, flip = false), s.straight())
    }

    @Test fun roundTrip() {
        val s = MirrorSettings.DEFAULT.withCam(Cam.REAR).with(MirrorToggles.GRID, true).with(MirrorToggles.AWAKE, false).turned().turned().flipped()
        val enc = s.encode()
        assertEquals("1", enc["v"])
        assertEquals("rear", enc["cam"])
        assertEquals("2", enc["turns"])
        assertEquals("1", enc["flip"])
        assertEquals("1", enc["t.grid"])
        assertEquals("0", enc["t.awake"])
        // every registered toggle is written, so a later default change does not flip a stored choice
        MirrorToggles.ALL.forEach { assertTrue(("t." + it.id) in enc, it.id) }
        val back = MirrorSettings.decode(enc)
        MirrorToggles.ALL.forEach { assertEquals(s.isOn(it), back.isOn(it), it.id) }
        assertEquals(s.cam, back.cam)
        assertEquals(s.turns, back.turns)
        assertEquals(s.flip, back.flip)
    }

    @Test fun missingAndGarbledValuesAreDefaults() {
        val back = MirrorSettings.decode(mapOf("v" to "1", "cam" to "oldalso", "turns" to "x", "flip" to "talán", "t.grid" to "1", "t.zzz" to "1", "t.boost" to null))
        assertEquals(Cam.FRONT, back.cam)
        assertEquals(0, back.turns)
        assertFalse(back.flip)
        assertTrue(back.isOn(MirrorToggles.GRID))
        assertEquals(MirrorToggles.BOOST.default, back.isOn(MirrorToggles.BOOST))
        assertFalse("zzz" in back.toggles, "an unknown toggle is dropped")
        assertEquals(3, MirrorSettings.decode(mapOf("v" to "1", "turns" to "-1")).turns, "turns are normalised")
        assertEquals(Cam.REAR, MirrorSettings.decode(mapOf("v" to " 1 ", "cam" to "REAR")).cam)
    }

    @Test fun anUnknownVersionIsNotRead() {
        assertEquals(MirrorSettings.DEFAULT, MirrorSettings.decode(mapOf("v" to "2", "cam" to "rear", "t.grid" to "1")))
        assertEquals(MirrorSettings.DEFAULT, MirrorSettings.decode(mapOf("cam" to "rear")), "no version: not ours")
        assertEquals(MirrorSettings.DEFAULT, MirrorSettings.decode(null))
        assertEquals(MirrorSettings.DEFAULT, MirrorSettings.decode(emptyMap()))
    }
}
