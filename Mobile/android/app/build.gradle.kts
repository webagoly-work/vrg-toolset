// VRG Mobile: the shell and the APK. It holds the home screen, the links and the Activity; every
// feature lives in its own feature-<id> module and is listed in Registry.kt.
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// CI: `git rev-list --count HEAD` (mobile-release.yml). A desktop build stays 1, so it never looks newer.
val buildCode = System.getenv("VRG_VERSION_CODE")?.toIntOrNull() ?: 1
// All four come from mobile-release.yml. Without them a local release build keeps the debug key.
val keystore = System.getenv("MOBILE_KEYSTORE_FILE")

android {
    namespace = "hu.vrg.mobile"
    compileSdk = 35

    if (keystore != null) signingConfigs.create("release") {
        storeFile = file(keystore)
        storePassword = System.getenv("MOBILE_KEYSTORE_PASS")
        keyAlias = System.getenv("MOBILE_KEY_ALIAS")
        keyPassword = System.getenv("MOBILE_KEY_PASS")
    }

    defaultConfig {
        applicationId = "hu.vrg.mobile"   // D-1 = A: a new app beside the old Légegér APK
        minSdk = 28                       // BluetoothHidDevice (Légegér) arrived in Android 9
        targetSdk = 35
        versionCode = buildCode
        versionName = "0.9.$buildCode"
        // GitHub Actions sets GITHUB_SHA; a desktop build says so instead. Beállítások -> Névjegy shows it.
        // The "git:" prefix keeps an all-digit SHA from being read back as a number from the manifest.
        // Kamera 2 (D-55): ML Kit's bundled text model ships native code per CPU; phones are ARM, so the x86 copies
        // (emulators only) are left out of the APK.
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") }
        manifestPlaceholders["gitSha"] = "git:" + (System.getenv("GITHUB_SHA")?.take(7) ?: "helyi")
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.getByName(if (keystore != null) "release" else "debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true; buildConfig = true }
    // the Varler power ON splash (PowerSplash.kt): the same page + module the VRG Desktop shell plays, one source
    sourceSets.getByName("main").assets.srcDir("../../../shared/varler-logo/splash")
}

dependencies {
    implementation(project(":kit"))
    implementation(project(":feature-airdeck"))
    implementation(project(":feature-settings"))
    implementation(project(":feature-pair"))
    implementation(project(":feature-account"))
    implementation(project(":feature-notes"))
    implementation(project(":feature-update"))
    implementation(project(":feature-pulse"))
    implementation(project(":feature-sphere"))
    implementation(project(":feature-ports"))
    implementation(project(":feature-launch"))
    implementation(project(":feature-drop"))
    implementation(project(":feature-screen"))
    implementation(project(":feature-city"))
    implementation(project(":feature-stack"))
    implementation(project(":feature-inbox"))
    implementation(project(":feature-net"))
    implementation(project(":feature-archive"))
    implementation(project(":feature-apps"))
    implementation(project(":feature-claude"))
    implementation(project(":feature-mezo"))     // WP M75 Mező
    implementation(project(":feature-review"))   // WP M74 Átnézés
    implementation(project(":feature-pcwin"))
    implementation(project(":feature-sketch"))
    implementation(project(":feature-pager"))
    implementation(project(":feature-devices"))
    implementation(project(":feature-vault"))
    implementation(project(":feature-workflow"))
    implementation(project(":feature-map"))
    implementation(project(":feature-weather"))   // WP M44 VRG Időjárás
    implementation(project(":feature-tag"))       // WP M61 Tárgykereső
    implementation(project(":feature-watch"))     // WP M65 Óra
    implementation(project(":feature-radar"))     // WP M67 Radar
    implementation(project(":feature-web"))       // WP M68 Böngésző
    implementation(project(":feature-notebook"))  // WP M70 VRG Füzet
    implementation(project(":feature-tokens"))    // WP M76 Tokenek
    implementation(project(":feature-quick"))     // WP M77 Gyorspanel
}
