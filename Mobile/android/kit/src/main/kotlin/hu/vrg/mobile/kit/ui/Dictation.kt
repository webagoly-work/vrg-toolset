package hu.vrg.mobile.kit.ui

import android.content.ActivityNotFoundException
import android.content.Intent
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.Composable

// Dictation (🎤), shared: Jegyzetek (M69) had it alone; the decision card (M75 Mező, M74 Átnézés) uses it for the note. The phone's
// own speech service in Hungarian; the said text comes back to [onText]. The call returns false when the phone has no speech service.
@Composable
fun rememberDictation(prompt: String = "Mondd a jegyzetet", onText: (String) -> Unit): () -> Boolean {
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val said = r.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        if (!said.isNullOrBlank()) onText(said)
    }
    return {
        val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "hu-HU")
            .putExtra(RecognizerIntent.EXTRA_PROMPT, prompt)
        try { launcher.launch(i); true } catch (e: ActivityNotFoundException) { false }
    }
}
