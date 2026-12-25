package hu.vrg.mobile.core

// Diktálás (WP M79, D-220 … D-223): which speech engine the 🎤 of every feature tries, in which order, and what an
// engine's error means. Pure Kotlin, so `gradlew :kit-core:test` checks the decisions; kit's ui/Dictation.kt runs them.
//
// Before M79 every 🎤 launched RecognizerIntent.ACTION_RECOGNIZE_SPEECH, i.e. the Google app's voice window, and
// ignored its result code: when that window refused (Google app without microphone permission, its speech service
// switched off or missing on HyperOS, no Hungarian pack offline) nothing came back and nothing was said. Now the app
// listens itself through android.speech.SpeechRecognizer (the system's default recognition service, the on-device
// recogniser of Android 12+, every other installed recognition service) and keeps the Google window as the last step.

/** One way of turning speech into text. */
enum class DictEngine(val id: String, val label: String) {
    /** SpeechRecognizer bound to a recognition service: the system default (service = null) or a named one. */
    SERVICE("service", "beszédszolgáltatás"),
    /** SpeechRecognizer.createOnDeviceSpeechRecognizer (Android 12+): offline, no Google app UI. */
    ON_DEVICE("ondevice", "a telefon saját (offline) felismerője"),
    /** RecognizerIntent.ACTION_RECOGNIZE_SPEECH: the Google app's (or the ROM's) voice window. The old path. */
    DIALOG("dialog", "a Google hangbeviteli ablaka"),
}

/** Which engine comes first (⚙ → Diktálás). */
enum class DictMode(val id: String, val label: String) {
    AUTO("auto", "Automatikus (az app maga hallgat, a Google ablak a végén)"),
    DIALOG_FIRST("dialog", "Google ablak először (a régi mód)"),
    IN_APP_ONLY("inapp", "Csak az app saját felismerése");

    companion object { fun of(id: String?) = entries.firstOrNull { it.id == id } ?: AUTO }
}

/** What the phone offers, as kit's Dictation reads it. */
data class DictCaps(
    val sdk: Int,
    /** SpeechRecognizer.isOnDeviceRecognitionAvailable (Android 13+); null = cannot tell (Android 12): worth a try. */
    val onDevice: Boolean?,
    /** The installed RecognitionService components as "package/class". */
    val services: List<String>,
    /** The system's default recognition service ("package/class"), when the phone tells it. */
    val defaultService: String?,
    /** An activity answers ACTION_RECOGNIZE_SPEECH. */
    val dialog: Boolean,
    /** The user refused this app the microphone: the in-app engines cannot listen, only the dialog can. */
    val micRefused: Boolean = false,
)

/** One step of the plan. [service] is a "package/class" for a named SERVICE, null for the default one. */
data class DictStep(val engine: DictEngine, val service: String? = null) {
    val key: String get() = if (service == null) engine.id else engine.id + ":" + service
    val inApp: Boolean get() = engine != DictEngine.DIALOG
    /** Hungarian, for the listening sheet and the final message. */
    val label: String get() = when {
        engine == DictEngine.SERVICE && service == null -> "a telefon alapértelmezett beszédszolgáltatása"
        engine == DictEngine.SERVICE -> "beszédszolgáltatás: " + DictationPlan.shortName(service!!)
        else -> engine.label
    }
}

/** What an error means for the plan. */
enum class DictErrClass {
    /** This engine cannot do it now: try the next step. */
    NEXT,
    /** The engine works but heard nothing usable: say so, do not fall back. */
    NOTHING_HEARD,
    /** The user backed out: stop silently. */
    CANCELLED,
}

object DictationPlan {
    /** A step that failed with a NEXT-class error goes to the end of the plan for this long (then gets a new chance). */
    const val DEMOTE_MS = 6 * 60 * 60 * 1000L
    /** At most this many named services are tried (a phone may list a dozen). */
    const val MAX_SERVICES = 3

    // android.speech.SpeechRecognizer.ERROR_* (API values; the newer ones arrived in Android 12-14).
    const val ERROR_NETWORK_TIMEOUT = 1
    const val ERROR_NETWORK = 2
    const val ERROR_AUDIO = 3
    const val ERROR_SERVER = 4
    const val ERROR_CLIENT = 5
    const val ERROR_SPEECH_TIMEOUT = 6
    const val ERROR_NO_MATCH = 7
    const val ERROR_RECOGNIZER_BUSY = 8
    const val ERROR_INSUFFICIENT_PERMISSIONS = 9
    const val ERROR_TOO_MANY_REQUESTS = 10
    const val ERROR_SERVER_DISCONNECTED = 11
    const val ERROR_LANGUAGE_NOT_SUPPORTED = 12
    const val ERROR_LANGUAGE_UNAVAILABLE = 13
    const val ERROR_CANNOT_CHECK_SUPPORT = 14
    const val ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS = 15
    /** Ours, not Android's: the engine could not even start (createSpeechRecognizer threw, no activity, …). */
    const val ERROR_START_FAILED = 100
    /** Ours: the engine never answered within the time limit. */
    const val ERROR_NO_ANSWER = 101
    /** Ours: the dialog came back RESULT_CANCELED. */
    const val ERROR_DIALOG_CANCELED = 102

    private val NAMES = mapOf(
        1 to "ERROR_NETWORK_TIMEOUT", 2 to "ERROR_NETWORK", 3 to "ERROR_AUDIO", 4 to "ERROR_SERVER", 5 to "ERROR_CLIENT",
        6 to "ERROR_SPEECH_TIMEOUT", 7 to "ERROR_NO_MATCH", 8 to "ERROR_RECOGNIZER_BUSY", 9 to "ERROR_INSUFFICIENT_PERMISSIONS",
        10 to "ERROR_TOO_MANY_REQUESTS", 11 to "ERROR_SERVER_DISCONNECTED", 12 to "ERROR_LANGUAGE_NOT_SUPPORTED",
        13 to "ERROR_LANGUAGE_UNAVAILABLE", 14 to "ERROR_CANNOT_CHECK_SUPPORT", 15 to "ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS",
        100 to "START_FAILED", 101 to "NO_ANSWER", 102 to "DIALOG_CANCELED",
    )

    /** "ERROR_LANGUAGE_UNAVAILABLE (13)": the form the autolog and the diagnosis use. */
    fun codeName(code: Int): String = (NAMES[code] ?: "ERROR_UNKNOWN") + " ($code)"

    /** Hungarian reason, short (one line of the final message). */
    fun reason(code: Int): String = when (code) {
        ERROR_NETWORK_TIMEOUT, ERROR_NETWORK -> "nincs hálózat (online felismerő)"
        ERROR_AUDIO -> "a mikrofon nem adott hangot (más app használja?)"
        ERROR_SERVER, ERROR_SERVER_DISCONNECTED -> "a felismerő szolgáltatás hibát adott"
        ERROR_CLIENT -> "a felismerő elutasította a kérést"
        ERROR_SPEECH_TIMEOUT -> "nem hallottam beszédet"
        ERROR_NO_MATCH -> "nem értettem, mit mondtál"
        ERROR_RECOGNIZER_BUSY -> "a felismerő foglalt"
        ERROR_INSUFFICIENT_PERMISSIONS -> "a beszédszolgáltatásnak nincs mikrofon-engedélye"
        ERROR_TOO_MANY_REQUESTS -> "túl sok kérés, a szolgáltatás most nem fogad"
        ERROR_LANGUAGE_NOT_SUPPORTED -> "nem tud magyarul"
        ERROR_LANGUAGE_UNAVAILABLE -> "a magyar nyelvi csomag nincs letöltve"
        ERROR_CANNOT_CHECK_SUPPORT, ERROR_CANNOT_LISTEN_TO_DOWNLOAD_EVENTS -> "a nyelvi csomag állapota nem kérdezhető le"
        ERROR_START_FAILED -> "el sem indult"
        ERROR_NO_ANSWER -> "nem válaszolt"
        ERROR_DIALOG_CANCELED -> "az ablak eredmény nélkül zárult"
        else -> "ismeretlen hiba"
    }

    fun classify(code: Int): DictErrClass = when (code) {
        ERROR_SPEECH_TIMEOUT, ERROR_NO_MATCH -> DictErrClass.NOTHING_HEARD
        else -> DictErrClass.NEXT
    }

    /**
     * The Google window's result (RecognizerIntent) as an error code, or null when it brought text.
     * Activity.RESULT_OK = -1, RESULT_CANCELED = 0, RecognizerIntent.RESULT_NO_MATCH = 1, CLIENT = 2, SERVER = 3,
     * NETWORK = 4, AUDIO = 5. [hasText]: the result carried a non-blank EXTRA_RESULTS line.
     */
    fun dialogError(resultCode: Int, hasText: Boolean): Int? = when {
        resultCode == -1 && hasText -> null
        resultCode == -1 -> ERROR_NO_MATCH
        resultCode == 0 -> ERROR_DIALOG_CANCELED
        resultCode == 1 -> ERROR_NO_MATCH
        resultCode == 2 -> ERROR_CLIENT
        resultCode == 3 -> ERROR_SERVER
        resultCode == 4 -> ERROR_NETWORK
        resultCode == 5 -> ERROR_AUDIO
        else -> ERROR_CLIENT
    }

    /** "com.google.android.tts/…GoogleTTSRecognitionService" → "com.google.android.tts". */
    fun shortName(component: String): String = component.substringBefore('/')

    /**
     * The order to try. AUTO: the default service, the on-device recogniser, the other services (Google's first), the
     * dialog. DIALOG_FIRST: the dialog, then the same in-app steps. IN_APP_ONLY: no dialog. Then: the step that worked
     * last ([lastGood]) goes first; a step that failed within [DEMOTE_MS] ([failed]: key → when) goes to the end; with the
     * microphone refused only the dialog is left.
     */
    fun plan(c: DictCaps, mode: DictMode = DictMode.AUTO, lastGood: String? = null, failed: Map<String, Long> = emptyMap(), now: Long = 0L): List<DictStep> {
        val inApp = mutableListOf<DictStep>()
        val named = c.services.distinct()
        val def = c.defaultService?.takeIf { it in named }
        if (named.isNotEmpty()) inApp += DictStep(DictEngine.SERVICE, def)          // the default, by name when known
        if (c.sdk >= 31 && c.onDevice != false) inApp += DictStep(DictEngine.ON_DEVICE)
        named.filter { it != def }
            .sortedBy { if (it.startsWith("com.google.")) 0 else 1 }             // stable: Google's first, then as listed
            .take(MAX_SERVICES)
            .forEach { inApp += DictStep(DictEngine.SERVICE, it) }
        val usable = if (c.micRefused) emptyList() else inApp
        val dialog = if (c.dialog && mode != DictMode.IN_APP_ONLY) listOf(DictStep(DictEngine.DIALOG)) else emptyList()
        var steps = if (mode == DictMode.DIALOG_FIRST) dialog + usable else usable + dialog
        lastGood?.let { k -> steps.firstOrNull { it.key == k }?.let { s -> steps = listOf(s) + (steps - s) } }
        val (fresh, demoted) = steps.partition { s -> failed[s.key]?.let { now - it >= DEMOTE_MS } ?: true }
        return fresh + demoted
    }

    /** The message when every step failed: what each said, and what still works. */
    fun giveUp(tried: List<Pair<DictStep, Int>>, keyboardHint: Boolean = true): String {
        val head = if (tried.isEmpty()) "Nincs beszédfelismerő ezen a telefonon."
        else "Nem sikerült diktálni. " + tried.joinToString("; ") { (s, code) -> s.label + ": " + reason(code) } + "."
        val tip = if (keyboardHint) " A billentyűzet 🎤 gombjával a mezőbe még diktálhatsz." else ""
        val mic = if (tried.any { it.second == ERROR_INSUFFICIENT_PERMISSIONS && it.first.engine == DictEngine.DIALOG })
            " A Google alkalmazásnak mikrofon-engedély kell (Beállítások → Alkalmazások → Google → Engedélyek)." else ""
        val pack = if (tried.any { it.second == ERROR_LANGUAGE_UNAVAILABLE || it.second == ERROR_LANGUAGE_NOT_SUPPORTED })
            " Offline magyarhoz: Google beállítások → Hang → Offline beszédfelismerés → Magyar." else ""
        return head + mic + pack + tip
    }

    /** ⚙ → Diktálás → Diagnózis: what the phone offers and the plan it gives, one line each (Hungarian). */
    fun diagnosis(c: DictCaps, mode: DictMode = DictMode.AUTO): List<String> = buildList {
        add("Android API: ${c.sdk}")
        add("Beszédszolgáltatások: " + if (c.services.isEmpty()) "nincs (vagy nem látszik)" else c.services.joinToString(", ") { shortName(it) })
        add("Alapértelmezett: " + (c.defaultService?.let { shortName(it) } ?: "nem derül ki"))
        add("Offline felismerő: " + when (c.onDevice) { true -> "van"; false -> "nincs"; null -> if (c.sdk >= 31) "kipróbálható" else "Android 12 alatt nincs" })
        add("Google hangbeviteli ablak: " + if (c.dialog) "van" else "nincs")
        if (c.micRefused) add("Mikrofon: az appnak megtagadva (csak a Google ablak marad)")
        val p = plan(c, mode)
        add("Sorrend (${mode.label}): " + if (p.isEmpty()) "nincs mivel diktálni" else p.joinToString(" → ") { it.label })
    }
}
