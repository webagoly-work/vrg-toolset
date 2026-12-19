package hu.vrg.mobile.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlin.test.assertFalse

class DictationPlanTest {
    private val google = "com.google.android.tts/com.google.android.apps.speech.tts.googletts.service.GoogleTTSRecognitionService"
    private val gsa = "com.google.android.googlequicksearchbox/com.google.android.voicesearch.serviceapi.GoogleRecognitionService"
    private val xiaomi = "com.miui.voiceassist/com.xiaomi.voiceassistant.VoiceService"

    /** A HyperOS phone on Android 15 with the Google app and Xiaomi's own assistant. */
    private val hyper = DictCaps(sdk = 35, onDevice = true, services = listOf(xiaomi, gsa, google), defaultService = gsa, dialog = true)

    private fun keys(p: List<DictStep>) = p.map { it.key }

    @Test fun autoListensInAppFirstAndKeepsTheDialogLast() {
        val p = DictationPlan.plan(hyper)
        assertEquals(listOf("service:$gsa", "ondevice", "service:$google", "service:$xiaomi", "dialog"), keys(p),
            "the default service, on-device, Google's other service before the ROM's, the Google window last")
        assertTrue(p.dropLast(1).all { it.inApp })
        assertFalse(p.last().inApp)
    }

    @Test fun dialogFirstIsTheOldBehaviourWithAFallback() {
        val p = DictationPlan.plan(hyper, DictMode.DIALOG_FIRST)
        assertEquals("dialog", p.first().key)
        assertEquals(5, p.size)
    }

    @Test fun inAppOnlyHasNoDialog() {
        assertTrue(DictationPlan.plan(hyper, DictMode.IN_APP_ONLY).none { it.engine == DictEngine.DIALOG })
    }

    @Test fun unknownDefaultStillTriesTheSystemDefaultFirst() {
        val p = DictationPlan.plan(hyper.copy(defaultService = null))
        assertEquals(DictStep(DictEngine.SERVICE, null), p.first(), "SpeechRecognizer.createSpeechRecognizer(ctx) with no component")
        assertEquals("a telefon alapértelmezett beszédszolgáltatása", p.first().label)
    }

    @Test fun androidVersionsAndMissingPieces() {
        val old = DictCaps(sdk = 29, onDevice = null, services = emptyList(), defaultService = null, dialog = true)
        assertEquals(listOf("dialog"), keys(DictationPlan.plan(old)), "Android 10 without a visible service: only the window")
        val twelve = old.copy(sdk = 31)
        assertEquals(listOf("ondevice", "dialog"), keys(DictationPlan.plan(twelve)), "Android 12: on-device cannot be checked, worth a try")
        val noOnDevice = hyper.copy(onDevice = false)
        assertTrue(DictationPlan.plan(noOnDevice).none { it.engine == DictEngine.ON_DEVICE })
        val nothing = DictCaps(sdk = 28, onDevice = null, services = emptyList(), defaultService = null, dialog = false)
        assertTrue(DictationPlan.plan(nothing).isEmpty())
        assertEquals("Nincs beszédfelismerő ezen a telefonon. A billentyűzet 🎤 gombjával a mezőbe még diktálhatsz.", DictationPlan.giveUp(emptyList()))
    }

    @Test fun refusedMicrophoneLeavesOnlyTheDialog() {
        assertEquals(listOf("dialog"), keys(DictationPlan.plan(hyper.copy(micRefused = true))))
        assertTrue(DictationPlan.plan(hyper.copy(micRefused = true), DictMode.IN_APP_ONLY).isEmpty())
    }

    @Test fun manyServicesAreCapped() {
        val many = (1..9).map { "x.y$it/S" }
        val p = DictationPlan.plan(DictCaps(34, false, many, "x.y1/S", true))
        assertEquals(1 + DictationPlan.MAX_SERVICES + 1, p.size, "the default + three named + the dialog")
        assertEquals(p.map { it.key }.distinct(), p.map { it.key }, "no step twice")
    }

    @Test fun lastGoodFirstAndRecentFailuresLast() {
        val now = 10 * DictationPlan.DEMOTE_MS
        val p = DictationPlan.plan(hyper, lastGood = "ondevice", failed = mapOf("service:$gsa" to now - 1000), now = now)
        assertEquals("ondevice", p.first().key)
        assertEquals("service:$gsa", p.last().key, "failed a second ago: tried last")
        val later = DictationPlan.plan(hyper, failed = mapOf("service:$gsa" to now - DictationPlan.DEMOTE_MS), now = now)
        assertEquals("service:$gsa", later.first().key, "the demotion runs out")
        assertEquals(DictationPlan.plan(hyper).size, p.size, "demoted, never dropped")
    }

    @Test fun errorClasses() {
        assertEquals(DictErrClass.NOTHING_HEARD, DictationPlan.classify(DictationPlan.ERROR_NO_MATCH))
        assertEquals(DictErrClass.NOTHING_HEARD, DictationPlan.classify(DictationPlan.ERROR_SPEECH_TIMEOUT))
        for (c in listOf(1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15, 100, 101, 102, 999))
            assertEquals(DictErrClass.NEXT, DictationPlan.classify(c), "code $c falls back")
        assertEquals("ERROR_LANGUAGE_UNAVAILABLE (13)", DictationPlan.codeName(13))
        assertEquals("ERROR_UNKNOWN (42)", DictationPlan.codeName(42))
    }

    @Test fun theDialogsResultCodes() {
        assertNull(DictationPlan.dialogError(-1, hasText = true))
        assertEquals(DictationPlan.ERROR_NO_MATCH, DictationPlan.dialogError(-1, hasText = false))
        assertEquals(DictationPlan.ERROR_DIALOG_CANCELED, DictationPlan.dialogError(0, hasText = false))
        assertEquals(DictationPlan.ERROR_CLIENT, DictationPlan.dialogError(2, false))
        assertEquals(DictationPlan.ERROR_SERVER, DictationPlan.dialogError(3, false))
        assertEquals(DictationPlan.ERROR_NETWORK, DictationPlan.dialogError(4, false))
        assertEquals(DictationPlan.ERROR_AUDIO, DictationPlan.dialogError(5, false))
    }

    @Test fun theGiveUpMessageNamesEachStepAndTheCure() {
        val m = DictationPlan.giveUp(listOf(
            DictStep(DictEngine.SERVICE, gsa) to DictationPlan.ERROR_LANGUAGE_UNAVAILABLE,
            DictStep(DictEngine.DIALOG) to DictationPlan.ERROR_INSUFFICIENT_PERMISSIONS,
        ))
        assertTrue(m.startsWith("Nem sikerült diktálni. beszédszolgáltatás: com.google.android.googlequicksearchbox: a magyar nyelvi csomag nincs letöltve;"), m)
        assertTrue("Google alkalmazásnak mikrofon-engedély kell" in m)
        assertTrue("Offline beszédfelismerés → Magyar" in m)
        assertTrue(m.endsWith("diktálhatsz."))
        assertFalse("🎤" in DictationPlan.giveUp(emptyList(), keyboardHint = false))
    }

    @Test fun diagnosisReadsLikeTheWpDoc() {
        val d = DictationPlan.diagnosis(hyper)
        assertEquals("Android API: 35", d[0])
        assertTrue(d.last().startsWith("Sorrend (Automatikus"))
        assertTrue(d.last().endsWith("a Google hangbeviteli ablaka"))
        assertEquals(DictMode.AUTO, DictMode.of("valami"))
        assertEquals(DictMode.IN_APP_ONLY, DictMode.of("inapp"))
    }
}
