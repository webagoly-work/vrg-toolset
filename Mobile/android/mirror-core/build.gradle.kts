// Tükör (WP M78): the camera mirror and inspection view's logic, pure Kotlin. The toggle registry, the settings
// store's encoding, the touch-lock state machine, the picture's flip / rotate rule and the zoom steps. No Android,
// no CameraX here: those live in feature-mirror, so `gradlew :mirror-core:test` runs on any JDK (cloud included).
plugins {
    id("org.jetbrains.kotlin.jvm")
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

dependencies {
    testImplementation(kotlin("test"))
}

tasks.test {
    useJUnitPlatform()
}
