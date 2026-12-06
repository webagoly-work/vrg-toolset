package hu.vrg.mobile

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.delay
import java.util.concurrent.atomic.AtomicBoolean

/**
 * The Varler power ON studio logo over the first screen of a cold start (after a swipe-away too): the same page and
 * module the VRG Desktop shell plays (shared/varler-logo/splash, shipped as app assets by build.gradle.kts). It opens
 * black and still (#on-tap); the first tap starts ON (VrgSplash.started()), a later tap skips, and the page calls
 * VrgSplash.done() at the end. The splash can never hold the app: a load error ends it, a page that has not loaded in
 * LOAD_MS ends it, and once ON has started it ends after its own time plus a grace even if the page goes silent.
 * Waiting for the tap has no time limit. The caller fades it out onto the screen the app was left on.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PowerSplash(onDone: () -> Unit) {
    val done by rememberUpdatedState(onDone)
    val main = remember { Handler(Looper.getMainLooper()) }
    val finish: () -> Unit = remember {
        val fired = AtomicBoolean(false)
        val f: () -> Unit = { main.post { if (!fired.getAndSet(true)) done() } }
        f
    }
    var loaded by remember { mutableStateOf(false) }
    var started by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { delay(LOAD_MS); if (!loaded) finish() }
    LaunchedEffect(started) { if (started) { delay(DURATION_MS + GRACE_MS); finish() } }
    Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color.Black)) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                WebView(ctx).apply {
                    setBackgroundColor(Color.BLACK)
                    isVerticalScrollBarEnabled = false; isHorizontalScrollBarEnabled = false
                    settings.javaScriptEnabled = true
                    settings.allowContentAccess = false
                    addJavascriptInterface(object {
                        @JavascriptInterface fun done() { finish() }
                        @JavascriptInterface fun started() { main.post { started = true } }
                    }, "VrgSplash")
                    webViewClient = object : WebViewClient() {
                        // the page is ours and local; it never navigates anywhere
                        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
                        override fun onPageFinished(view: WebView, url: String) { loaded = true }
                        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                            if (request.isForMainFrame) finish()
                        }
                    }
                    loadUrl("file:///android_asset/power-splash.html#on-tap")
                }
            },
            onRelease = { it.stopLoading(); it.removeJavascriptInterface("VrgSplash"); it.destroy() },
        )
    }
}

private const val DURATION_MS = 4150L   // VarlerPower.DURATION
private const val GRACE_MS = 3500L
private const val LOAD_MS = 6000L       // the page itself (local asset) normally loads in well under a second
