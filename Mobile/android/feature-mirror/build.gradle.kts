// Tükör (WP M78) as a VRG Mobile feature module: the camera mirror (front) and the inspection view (rear) with torch,
// zoom, freeze frame, flip / rotate, touch lock. Its logic is mirror-core (pure Kotlin, tested on the JVM); this is
// the screen, the camera and the window state.
plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "hu.vrg.mobile.mirror"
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
    implementation(project(":mirror-core"))
    // CameraX, the same version feature-pair (QR) and feature-sketch (Saját kamera) already put in the APK: no new
    // dependency (D-211)
    val camerax = "1.4.1"
    implementation("androidx.camera:camera-camera2:$camerax")
    implementation("androidx.camera:camera-lifecycle:$camerax")
    implementation("androidx.camera:camera-view:$camerax")
}
