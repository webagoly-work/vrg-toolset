// HEX on Android: one Activity in plain Java, one WebView, one library. The pages come from Hex/phone/build/www (tools/build.mjs).
plugins { id("com.android.application") }

val www = rootDir.resolve("../build/www")

android {
    namespace = "hu.hexfields.phone"
    compileSdk = 35
    defaultConfig {
        applicationId = "hu.hexfields.phone"                          // its own, beside VRG Mobile (hu.vrg.mobile)
        minSdk = 28
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    sourceSets.getByName("main").assets.srcDir(www)
}

dependencies { implementation("androidx.webkit:webkit:1.12.1") }     // the message line that only the shell page gets

val pages by tasks.registering {
    val list = www.resolve("www.json")
    doLast { if (!list.isFile) throw GradleException("No pages yet. Run first: node Hex/phone/tools/build.mjs") }
}
tasks.named("preBuild") { dependsOn(pages) }
