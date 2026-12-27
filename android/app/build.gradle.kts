import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Az aláíró kulcs soha nem kerül a repóba: keystore.properties (storeFile, storePassword, keyAlias, keyPassword).
// Ugyanazzal a kulccsal aláírt új verzió frissítésként telepíthető a tévére.
val keys = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "hu.laachi.sportical"
    compileSdk = 35

    defaultConfig {
        applicationId = "hu.laachi.sportical"
        minSdk = 28
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
        buildConfigField("String", "ORIGIN", "\"${providers.gradleProperty("origin").getOrElse("https://sportradar.simon-laci85.workers.dev")}\"")
    }
    signingConfigs {
        if (!keys.isEmpty) create("stable") {
            storeFile = rootProject.file(keys.getProperty("storeFile"))
            storePassword = keys.getProperty("storePassword")
            keyAlias = keys.getProperty("keyAlias")
            keyPassword = keys.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("stable") ?: signingConfigs.getByName("debug")
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
