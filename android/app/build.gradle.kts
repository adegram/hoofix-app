import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.google.services) apply false
}

// Notifications need google-services.json from Firebase. The app builds and runs without it.
if (file("google-services.json").exists()) apply(plugin = "com.google.gms.google-services")

// Private settings live in android/local.properties, which never goes to git.
val local = Properties().apply { rootProject.file("local.properties").takeIf { it.exists() }?.inputStream()?.use(::load) }
fun secret(name: String): String = local.getProperty(name) ?: System.getenv(name).orEmpty()

android {
    namespace = "com.hoofix.app"
    compileSdk { version = release(37) { minorApiLevel = 2 } }
    buildToolsVersion = "37.0.0"

    defaultConfig {
        applicationId = "com.hoofix.app"
        minSdk = 26
        targetSdk = 37
        versionCode = 1 // raise this by one for every upload to Google Play
        versionName = "1.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        manifestPlaceholders["mapsKey"] = secret("GOOGLE_MAPS_ANDROID_KEY")
        buildConfigField("boolean", "HAS_MAPS_KEY", secret("GOOGLE_MAPS_ANDROID_KEY").isNotEmpty().toString())
    }

    signingConfigs {
        if (secret("HOOFIX_KEYSTORE").isNotEmpty()) create("upload") {
            storeFile = rootProject.file(secret("HOOFIX_KEYSTORE"))
            storePassword = secret("HOOFIX_KEYSTORE_PASSWORD")
            keyAlias = secret("HOOFIX_KEY_ALIAS")
            keyPassword = secret("HOOFIX_KEYSTORE_PASSWORD")
        }
    }

    buildTypes {
        debug { buildConfigField("String", "SERVER", "\"${property("hoofix.server.debug")}\"") }
        release {
            buildConfigField("String", "SERVER", "\"${property("hoofix.server.release")}\"")
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("upload")
        }
    }

    buildFeatures { compose = true; buildConfig = true }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    packaging { resources.excludes += "/META-INF/{AL2.0,LGPL2.1}" }
}

// Stop a store build that points at a server without https.
val releaseServer = property("hoofix.server.release").toString()
tasks.matching { it.name == "preReleaseBuild" }.configureEach {
    val server = releaseServer
    doFirst { require(server.startsWith("https://")) { "Set hoofix.server.release in gradle.properties to your https address." } }
}

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.material3)
    implementation(libs.core)
    implementation(libs.splash)
    implementation(libs.activity)
    implementation(libs.lifecycle)
    implementation(libs.navigation)
    implementation(libs.browser)
    implementation(libs.exif)
    implementation(libs.fragment) // not used directly: Google’s map library asks for one that is too old
    implementation(libs.json)
    implementation(libs.coroutines)
    implementation(libs.okhttp)
    implementation(libs.okhttp.coroutines)
    implementation(libs.coil)
    implementation(libs.coil.network)
    implementation(libs.maps)
    implementation(libs.play.maps)
    implementation(libs.messaging)
    androidTestImplementation(libs.test.runner)
    androidTestImplementation(libs.test.junit)
    androidTestImplementation(libs.uiautomator)
}
