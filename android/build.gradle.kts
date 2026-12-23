buildscript {
    // The Android plugin brings its own Kotlin. This picks the version we want instead.
    dependencies { classpath(libs.kotlin.plugin) }
}
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.compose) apply false
    alias(libs.plugins.kotlin.serialization) apply false
    alias(libs.plugins.google.services) apply false
}
