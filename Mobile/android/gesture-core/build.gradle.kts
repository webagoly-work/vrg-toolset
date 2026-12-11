// Kézjel (WP M76): camera hand gestures as a controller, pure Kotlin. Hand landmarks in, controller
// events and feedback out. No Android, no MediaPipe, no CameraX here: those live in the thin Android
// module, so `gradlew :gesture-core:test` runs on any JDK (cloud sessions included).
plugins {
    id("org.jetbrains.kotlin.jvm")
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

dependencies {
    // Android ships org.json in the framework (same rule as airdeck-core); recordings and fixtures use it.
    compileOnly("org.json:json:20240303")
    testImplementation("org.json:json:20240303")
    testImplementation(kotlin("test"))
}

tasks.test {
    useJUnitPlatform()
    // The shared fixture both engines replay (Kotlin here, JS in Mobile/gesture/test.js).
    systemProperty("kezjel.fixture", rootProject.projectDir.resolve("../gesture/fixtures/hands-v1.json").absolutePath)
}
