package hu.vrg.mobile.kit

import android.content.Context

// The home-screen widget's refresh hook (WP M76/M77). The widget lives in the app module (it needs the shell's Activity
// and resources); the features that change what it shows (Tokenek's summary, the Gyorspanel's pins) call [refresh],
// which the app sets in MobileApp.onCreate. Before that, and in a feature's own tests, it does nothing.

object HomeWidget {
    @Volatile var refresh: (Context) -> Unit = {}
}
