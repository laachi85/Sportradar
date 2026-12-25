# A weboldal név szerint hívja a híd műveleteit.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
