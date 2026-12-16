// VRG_JVM_ONLY=1 (or -Pvrg.jvmOnly) builds only the pure Kotlin modules and never contacts Google's
// Maven, which is blocked in the cloud sandbox. That is what a cloud session runs (docs/mobile/CLOUD.md);
// the APK is built on a PC (Mobile\mobile.cmd) or by GitHub Actions (.github/workflows/mobile-android.yml).
val jvmOnly = System.getenv("VRG_JVM_ONLY") != null || providers.gradleProperty("vrg.jvmOnly").isPresent

pluginManagement {
    repositories {
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        if (!jvmOnly) google {
            content { includeGroupByRegex("(androidx|com\\.android|com\\.google)\\..*") }
        }
        mavenCentral()
    }
}

rootProject.name = "VRG-Mobile"

// The pure Kotlin modules: build and test on any JDK, no Android SDK.
include(":kit-core", ":airdeck-core", ":relay-core", ":sketch-core", ":pager-core", ":tag-core")
include(":kct-core")                       // WP M65 Óra: the Q71 watch codec (RC4 frames, KCT commands)
include(":weather-core")                    // WP M44 VRG Időjárás: fusion + field rules
include(":notebook-core")                   // WP M70 VRG Füzet: kits, store, search, views, open items
include(":gesture-core")                    // WP M76 Kézjel: camera hand gestures as a controller (engine only)
include(":mirror-core")                     // WP M78 Tükör: toggles, settings, touch lock, flip / rotate, zoom
if (!jvmOnly) include(":kit", ":feature-airdeck", ":feature-settings", ":feature-pair", ":feature-account", ":feature-notes", ":feature-update", ":feature-pulse", ":feature-sphere", ":feature-ports", ":feature-launch", ":feature-drop", ":feature-screen", ":feature-city", ":feature-inbox", ":feature-net", ":app")
if (!jvmOnly) include(":feature-stack")   // WP M17 Rétegverem
if (!jvmOnly) include(":feature-archive") // WP M18 Archívum
if (!jvmOnly) include(":feature-apps")    // WP M21 Alkalmazások
if (!jvmOnly) include(":feature-claude")  // WP M22 Claude
if (!jvmOnly) include(":feature-mezo")    // WP M75 Mező (the Vezérlőmező on the phone)
if (!jvmOnly) include(":feature-review")  // WP M74 Átnézés (.md briefs and decisions from the PC)
if (!jvmOnly) include(":feature-pcwin")   // WP M23 PC ablakok
if (!jvmOnly) include(":feature-sketch")  // WP M24 Vázlat
if (!jvmOnly) include(":feature-pager")   // WP M33 Csipogó
if (!jvmOnly) include(":feature-devices") // WP M35 Eszközök
if (!jvmOnly) include(":feature-vault")   // WP M45 Vault
if (!jvmOnly) include(":feature-workflow") // WP M42 Varler Workflow Kit
if (!jvmOnly) include(":feature-map")     // WP M43 VRG Térkép
if (!jvmOnly) include(":feature-weather") // WP M44 VRG Időjárás
if (!jvmOnly) include(":sketch-vision")   // Kamera 2: on-device text recognition (ML Kit, bundled)
if (!jvmOnly) include(":feature-tag")     // WP M61 Tárgykereső (experimental)
if (!jvmOnly) include(":feature-watch")   // WP M65 Óra (the Q71 watch, experimental)
if (!jvmOnly) include(":feature-radar")   // WP M67 Radar
if (!jvmOnly) include(":feature-web")     // WP M68 Böngésző
if (!jvmOnly) include(":feature-notebook") // WP M70 VRG Füzet
if (!jvmOnly) include(":feature-mirror")   // WP M78 Tükör
