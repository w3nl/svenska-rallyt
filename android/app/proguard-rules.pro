# R8 rules for the Svenska Rallyt app (release only).
# The app has one Activity (kept automatically through the manifest). The game calls MainActivity.Bridge by name
# (window.RallytApp), so its methods keep their names.
-keepclassmembers class nl.w3nl.svenskarallyt.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
# Keep line numbers, so crash reports in Google Play point to the right line.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
