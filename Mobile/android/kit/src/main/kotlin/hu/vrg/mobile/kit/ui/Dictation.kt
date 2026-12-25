package hu.vrg.mobile.kit.ui

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognitionService
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import hu.vrg.mobile.core.DictCaps
import hu.vrg.mobile.core.DictEngine
import hu.vrg.mobile.core.DictErrClass
import hu.vrg.mobile.core.DictMode
import hu.vrg.mobile.core.DictStep
import hu.vrg.mobile.core.DictationPlan
import hu.vrg.mobile.core.ErrKind
import hu.vrg.mobile.kit.VrgLog
import hu.vrg.mobile.kit.errors.VrgErrors
import hu.vrg.mobile.kit.theme.Melyviz
import kotlinx.coroutines.delay

// Dictation (🎤), shared by every feature (WP M79; before it Jegyzetek M69 and the decision card M74/M75 had this file,
// the Sketcher, Füzet and Légegér their own copies of the same Google-window launch). The plan (kit-core DictationPlan)
// decides the order: the app listens itself through SpeechRecognizer (the default recognition service, the on-device
// recogniser, the other installed services), and the Google app's voice window comes last. An engine that fails moves
// the run to the next one; each failure goes to the error autolog with its Android code. The said text comes back to
// [onText]; the call returns false only when the phone has nothing to dictate with at all.

/** The phone's speech capabilities and this app's dictation memory (SharedPreferences "dictation"). */
object Dictation {
    private const val PREFS = "dictation"
    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    @Suppress("DEPRECATION")
    fun caps(ctx: Context): DictCaps {
        val pm = ctx.packageManager
        val services = try {
            pm.queryIntentServices(Intent(RecognitionService.SERVICE_INTERFACE), 0)
                .mapNotNull { it.serviceInfo?.let { s -> s.packageName + "/" + s.name } }
        } catch (e: Exception) { emptyList() }
        // a hidden Secure key: readable on most phones, refused on some (then the default is tried without a name)
        val def = try {
            Settings.Secure.getString(ctx.contentResolver, "voice_recognition_service")
                ?.let { ComponentName.unflattenFromString(it) }?.let { it.packageName + "/" + it.className }
        } catch (e: Exception) { null }
        val onDevice = if (Build.VERSION.SDK_INT >= 33) {
            try { SpeechRecognizer.isOnDeviceRecognitionAvailable(ctx) } catch (e: Exception) { false }
        } else null
        val dialog = try { pm.queryIntentActivities(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH), 0).isNotEmpty() } catch (e: Exception) { false }
        val granted = ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        return DictCaps(Build.VERSION.SDK_INT, onDevice, services, def, dialog, micRefused = !granted && prefs(ctx).getBoolean("micRefused", false))
    }

    fun mode(ctx: Context): DictMode = DictMode.of(prefs(ctx).getString("mode", null))
    fun setMode(ctx: Context, m: DictMode) = prefs(ctx).edit().putString("mode", m.id).apply()

    fun plan(ctx: Context): List<DictStep> {
        val p = prefs(ctx)
        val failed = p.getString("failed", "").orEmpty().split(';').mapNotNull { e ->
            val k = e.substringBeforeLast('=', ""); val t = e.substringAfterLast('=', "").toLongOrNull()
            if (k.isEmpty() || t == null) null else k to t
        }.toMap()
        return DictationPlan.plan(caps(ctx), mode(ctx), p.getString("lastGood", null), failed, System.currentTimeMillis())
    }

    /** Anything at all to dictate with. */
    fun available(ctx: Context): Boolean = plan(ctx).isNotEmpty()

    internal fun worked(ctx: Context, s: DictStep) {
        val p = prefs(ctx)
        val failed = p.getString("failed", "").orEmpty().split(';').filter { it.isNotEmpty() && it.substringBeforeLast('=') != s.key }
        p.edit().putString("lastGood", s.key).putString("failed", failed.joinToString(";")).apply()
    }

    internal fun failed(ctx: Context, s: DictStep) {
        val p = prefs(ctx)
        val rest = p.getString("failed", "").orEmpty().split(';').filter { it.isNotEmpty() && it.substringBeforeLast('=') != s.key }
        val e = p.edit().putString("failed", (rest + (s.key + "=" + System.currentTimeMillis())).joinToString(";"))
        if (p.getString("lastGood", null) == s.key) e.remove("lastGood")
        e.apply()
    }

    internal fun micRefused(ctx: Context, refused: Boolean) = prefs(ctx).edit().putBoolean("micRefused", refused).apply()

    /** ⚙ → Diktálás → Alaphelyzet: forget what worked and what failed. */
    fun reset(ctx: Context) = prefs(ctx).edit().remove("lastGood").remove("failed").remove("micRefused").apply()
}

/** The listening sheet's state: null = not shown. */
private data class Sheet(val label: String, val partial: String = "", val error: String? = null, val retry: Boolean = false, val final: Boolean = false)

/**
 * The 🎤 of a feature. [feature] names it in the autolog; [lang] is the BCP-47 tag (Légegér passes en-US for the English
 * layout). [onGiveUp] hears the final message when every engine failed (the Sketcher then offers a sound note).
 */
@Composable
fun rememberDictation(
    prompt: String = "Mondd a jegyzetet",
    feature: String = "dictation",
    lang: String = "hu-HU",
    onGiveUp: ((String) -> Unit)? = null,
    onText: (String) -> Unit,
): () -> Boolean {
    val ctx = LocalContext.current
    val textSink by rememberUpdatedState(onText)
    val giveUpSink by rememberUpdatedState(onGiveUp)
    var sheet by remember { mutableStateOf<Sheet?>(null) }
    var level by remember { mutableIntStateOf(0) }
    // one run: its plan, where it is, what failed; [attempt] tells a stale callback from the live one
    val run = remember { object {
        var steps: List<DictStep> = emptyList(); var at = 0; var attempt = 0; var ready = false
        val tried = mutableListOf<Pair<DictStep, Int>>()
        var rec: SpeechRecognizer? = null
    } }

    fun drop() { run.rec?.let { r -> try { r.cancel() } catch (e: Exception) { }; try { r.destroy() } catch (e: Exception) { } }; run.rec = null }

    lateinit var next: () -> Unit

    fun fail(step: DictStep, code: Int, attempt: Int) {
        if (attempt != run.attempt) return
        run.attempt++
        drop()
        val name = DictationPlan.codeName(code)
        VrgLog.w(feature, "Diktálás: ${step.label}: $name")
        val cls = DictationPlan.classify(code)
        if (cls != DictErrClass.NOTHING_HEARD) {
            VrgErrors.report(feature, ErrKind.RECOGNIZER, "dict.${step.engine.id}.$code", "${step.key}: $name")
            Dictation.failed(ctx, step)
        }
        when (cls) {
            DictErrClass.NOTHING_HEARD -> sheet = Sheet(step.label, error = DictationPlan.reason(code).replaceFirstChar { it.uppercase() } + ".", retry = true)
            DictErrClass.CANCELLED -> sheet = null
            DictErrClass.NEXT -> { run.tried += step to code; run.at++; next() }
        }
    }

    fun success(step: DictStep, text: String) {
        run.attempt++
        drop()
        Dictation.worked(ctx, step)
        sheet = null
        textSink(text)
    }

    val dialog = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val step = run.steps.getOrNull(run.at) ?: return@rememberLauncherForActivityResult
        val said = r.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        when (val code = DictationPlan.dialogError(r.resultCode, !said.isNullOrBlank())) {
            null -> success(step, said!!)
            else -> fail(step, code, run.attempt)
        }
    }

    fun startInApp(step: DictStep) {
        val attempt = run.attempt
        run.ready = false
        val service = step.service   // a local copy: no smart cast on a property of another module
        val r = try {
            when {
                step.engine == DictEngine.ON_DEVICE && Build.VERSION.SDK_INT >= 31 -> SpeechRecognizer.createOnDeviceSpeechRecognizer(ctx)
                step.engine == DictEngine.SERVICE && service != null -> SpeechRecognizer.createSpeechRecognizer(ctx, ComponentName.unflattenFromString(service))
                step.engine == DictEngine.SERVICE -> SpeechRecognizer.createSpeechRecognizer(ctx)
                else -> null
            }
        } catch (e: Exception) { null }
        if (r == null) { fail(step, DictationPlan.ERROR_START_FAILED, attempt); return }
        run.rec = r
        sheet = Sheet(step.label)
        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) { if (attempt == run.attempt) run.ready = true }
            override fun onBeginningOfSpeech() { if (attempt == run.attempt) run.ready = true }
            override fun onRmsChanged(rmsdB: Float) { if (attempt == run.attempt) level = rmsdB.coerceIn(0f, 10f).toInt() }
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onError(error: Int) = fail(step, error, attempt)
            override fun onResults(results: Bundle?) {
                if (attempt != run.attempt) return
                val said = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                if (said.isNullOrBlank()) fail(step, DictationPlan.ERROR_NO_MATCH, attempt) else success(step, said)
            }
            override fun onPartialResults(partial: Bundle?) {
                if (attempt != run.attempt) return
                partial?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.let { p -> sheet = sheet?.copy(partial = p) }
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, ctx.packageName)
        if (step.engine == DictEngine.ON_DEVICE) i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
        try { r.startListening(i) } catch (e: Exception) { fail(step, DictationPlan.ERROR_START_FAILED, attempt) }
    }

    val askMic = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        Dictation.micRefused(ctx, !ok)
        if (!ok) {   // only the steps that need no microphone of ours are left (the Google window has its own)
            VrgErrors.report(feature, ErrKind.PERMISSION, "perm.RECORD_AUDIO", "mikrofon-engedély megtagadva (diktálás)")
            run.steps = run.steps.drop(run.at).filter { !it.inApp }; run.at = 0
        }
        next()
    }

    next = next@{
        val step = run.steps.getOrNull(run.at)
        if (step == null) {
            val msg = DictationPlan.giveUp(run.tried)
            sheet = Sheet("", error = msg, final = true)
            giveUpSink?.invoke(msg)
            return@next
        }
        if (step.inApp && ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            askMic.launch(Manifest.permission.RECORD_AUDIO); return@next
        }
        if (step.inApp) startInApp(step)
        else {
            sheet = null
            val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                .putExtra(RecognizerIntent.EXTRA_PROMPT, prompt)
            try { dialog.launch(i) } catch (e: ActivityNotFoundException) { fail(step, DictationPlan.ERROR_START_FAILED, run.attempt) }
        }
    }

    // an engine that never says it is ready (a dead service binding) is given up after 6 s
    val watching = sheet?.takeIf { it.error == null }
    LaunchedEffect(watching?.label, run.attempt) {
        if (watching == null) return@LaunchedEffect
        val attempt = run.attempt
        delay(6000)
        val step = run.steps.getOrNull(run.at)
        if (attempt == run.attempt && !run.ready && step != null && step.inApp) fail(step, DictationPlan.ERROR_NO_ANSWER, attempt)
    }
    DisposableEffect(Unit) { onDispose { run.attempt++; drop() } }

    sheet?.let { s ->
        val close = { run.attempt++; drop(); sheet = null }
        AlertDialog(
            onDismissRequest = close, containerColor = Melyviz.raised,
            title = { Text("🎤 Diktálás", style = Melyviz.label) },
            text = {
                Column {
                    when {
                        s.error != null -> Text(s.error, style = Melyviz.small.copy(color = if (s.final) Melyviz.coral else Melyviz.ink))
                        else -> {
                            Text(prompt, style = Melyviz.label)
                            Text("Hallgatlak… (" + s.label + ")", style = Melyviz.small, modifier = Modifier.padding(top = 4.dp))
                            Box(Modifier.padding(top = 8.dp).fillMaxWidth(0.1f + level * 0.09f).height(6.dp).background(Melyviz.glow))
                            if (s.partial.isNotEmpty()) Text(s.partial, style = Melyviz.label.copy(color = Melyviz.ink), modifier = Modifier.padding(top = 8.dp))
                        }
                    }
                }
            },
            confirmButton = {
                when {
                    s.retry -> TextButton({ run.attempt++; startInAppOrNext(run.steps.getOrNull(run.at), ::startInApp, next) }) { Text("Újra", color = Melyviz.glow) }
                    s.error != null -> TextButton(close) { Text("Rendben", color = Melyviz.glow) }
                    else -> TextButton({ try { run.rec?.stopListening() } catch (e: Exception) { } }) { Text("Kész", color = Melyviz.glow) }
                }
            },
            dismissButton = { if (s.error == null || s.retry) TextButton(close) { Text("Mégse", color = Melyviz.muted) } },
        )
    }

    return start@{
        val steps = Dictation.plan(ctx)
        if (steps.isEmpty()) { VrgErrors.report(feature, ErrKind.RECOGNIZER, "dict.none", "nincs beszédfelismerő"); return@start false }
        drop()
        run.steps = steps; run.at = 0; run.attempt++; run.tried.clear()
        next()
        true
    }
}

/** "Újra" after a NOTHING_HEARD: the same engine again (it works, it just heard nothing). */
private fun startInAppOrNext(step: DictStep?, startInApp: (DictStep) -> Unit, next: () -> Unit) {
    if (step != null && step.inApp) startInApp(step) else next()
}
