// Mező (WP M75) as a VRG Mobile feature module: the PC's Vezérlőmező board on the phone through the relay (--mezo): the band, the
// most urgent rows, the preflight, the night and the karantén; and its A/B/C decisions (stop a stuck session, start an offered pack).
plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "hu.vrg.mobile.mezo"
    compileSdk = 35
    defaultConfig { minSdk = 26 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { compose = true }
}

dependencies {
    implementation(project(":kit"))
}
