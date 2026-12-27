plugins {
    id("com.android.application")
}

// Optional: a fixed key (the repository secrets ANDROID_KEYSTORE_BASE64 and ANDROID_KEYSTORE_PASSWORD), so a new version
// installs over the old one and Google Play accepts the bundle. Without it GitHub signs with a debug key that changes
// every time: then remove the old app first.
val keystoreFile = rootProject.file("keystore.jks")
val keystorePassword: String? = System.getenv("ANDROID_KEYSTORE_PASSWORD")
// The key alias: "rallyt" for a new key, or set ANDROID_KEY_ALIAS to use a key with another alias.
val keyAliasName: String = System.getenv("ANDROID_KEY_ALIAS")?.takeIf { it.isNotBlank() } ?: "rallyt"

android {
    // The package name is fixed forever after the first upload to Google Play (no hyphen allowed).
    namespace = "nl.w3nl.svenskarallyt"
    compileSdk = 36

    defaultConfig {
        applicationId = "nl.w3nl.svenskarallyt"
        minSdk = 24
        targetSdk = 36
        // the GitHub build number: goes up by itself with every build
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")
    }

    signingConfigs {
        if (keystoreFile.exists() && keystorePassword != null) {
            create("upload") {
                storeFile = keystoreFile
                storePassword = keystorePassword
                keyAlias = keyAliasName
                keyPassword = keystorePassword
            }
        }
    }

    buildTypes {
        getByName("debug") {
            signingConfigs.findByName("upload")?.let { signingConfig = it }
        }
        // The release bundle (.aab) for Google Play, signed with the same fixed key (the upload key).
        getByName("release") {
            signingConfigs.findByName("upload")?.let { signingConfig = it }
            // R8: one WebView and its small bridge to the game, which proguard-rules.pro keeps.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

// No libraries: the app serves the game's files itself (MainActivity.asset()).
