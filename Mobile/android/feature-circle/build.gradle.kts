// Kör (WP M76) as a VRG Mobile feature module: Circle to Search / Circle to Text on a photo or a shared screenshot.
// The rules (what a stroke selects, the clip bundle) are kit-core's Circle.kt, the twin of shared/circle/circle-core.js;
// the text is read on the phone by sketch-vision's TextReader (ML Kit's bundled Latin model: no network, no download).
plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "hu.vrg.mobile.circle"
    compileSdk = 35
    defaultConfig { minSdk = 28 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true }
}

dependencies {
    implementation(project(":kit"))
    implementation(project(":sketch-vision"))   // TextReader: the one on-device recogniser the app already ships
}
