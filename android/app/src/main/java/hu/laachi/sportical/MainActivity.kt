package hu.laachi.sportical

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.inputmethod.InputMethodManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import org.json.JSONObject

/**
 * A SportiCal tévés felülete (/tv) teljes képernyőn. A felület és a frissítése a weben van, így az új funkciókhoz
 * nem kell új APK; itt csak a távirányító, a hivatkozások és a launcher kártyáinak azonosítója van.
 */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var offline: View
    private lateinit var retry: Button
    private var failed = false

    private companion object {
        val CHANNEL = Regex("[a-z0-9]{1,20}")
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this).apply {
            setBackgroundColor(getColor(R.color.bg))
            defaultFocusHighlightEnabled = false
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                // a lap 960 px széles képre készült (viewport), minden felbontáson kitölti a képernyőt
                useWideViewPort = true
                loadWithOverviewMode = true
                textZoom = 100
                allowFileAccess = false
                allowContentAccess = false
            }
            addJavascriptInterface(Bridge(), "SportiCalTv")
            webViewClient = Client()
        }
        offline = offlineView().apply { visibility = View.GONE }
        setContentView(FrameLayout(this).apply {
            addView(web, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
            addView(offline, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        })
        web.requestFocus()
        web.loadUrl(page(intent))
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val id = eventId(intent) ?: return
        if (failed) load() else web.evaluateJavascript("window.__tvOpen?(window.__tvOpen(${JSONObject.quote(id)}),true):false") { if (it != "true") load() }
    }

    /** Teljes újratöltés. A cím azért más, mert azonos címnél a # utáni rész változása nem töltene be semmit. */
    private fun load() = web.loadUrl(page(intent, "?r=${System.currentTimeMillis()}"))

    private fun eventId(i: Intent?): String? = i?.data?.takeIf { it.scheme == "sportical" && it.host == "event" }?.lastPathSegment?.takeIf { it.isNotBlank() }

    private fun page(i: Intent?, query: String = ""): String = "${BuildConfig.ORIGIN}/tv$query" + (eventId(i)?.let { "#/event/" + Uri.encode(it) } ?: "")

    override fun onResume() {
        super.onResume()
        web.onResume()
        web.resumeTimers()
    }

    override fun onPause() {
        web.onPause()
        web.pauseTimers()
        super.onPause()
    }

    override fun onStop() {
        // Kilépés után a launcher már a most módosított követés szerint kérje a kártyákat.
        CardProvider.stale(this)
        super.onStop()
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    /** Az OK gomb a weben Enter; a Vissza előbb a felületé (lap bezárása, fülre lépés), csak utána kilépés. */
    override fun dispatchKeyEvent(e: KeyEvent): Boolean {
        if (offline.visibility == View.VISIBLE) return super.dispatchKeyEvent(e)
        return when (e.keyCode) {
            KeyEvent.KEYCODE_DPAD_CENTER -> super.dispatchKeyEvent(KeyEvent(e.downTime, e.eventTime, e.action, KeyEvent.KEYCODE_ENTER, e.repeatCount, e.metaState, e.deviceId, e.scanCode, e.flags, e.source))
            KeyEvent.KEYCODE_BACK -> {
                if (e.action == KeyEvent.ACTION_UP && !e.isCanceled) web.evaluateJavascript("window.__tvBack?window.__tvBack():false") { if (it != "true") finish() }
                true
            }
            else -> super.dispatchKeyEvent(e)
        }
    }

    private fun external(uri: Uri) {
        if (uri.scheme != "https" && uri.scheme != "http") return
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, R.string.no_app, Toast.LENGTH_LONG).show()
        }
    }

    private fun showOffline(on: Boolean) {
        failed = on
        offline.visibility = if (on) View.VISIBLE else View.GONE
        web.visibility = if (on) View.INVISIBLE else View.VISIBLE
        if (on) retry.requestFocus() else web.requestFocus()
    }

    private inner class Client : WebViewClient() {
        private var error = false

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) { error = false }
        override fun onPageFinished(view: WebView, url: String) = showOffline(error)

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val home = Uri.parse(BuildConfig.ORIGIN)
            if (request.url.scheme == home.scheme && request.url.authority == home.authority) return false
            external(request.url)
            return true
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, e: WebResourceError) {
            if (request.isForMainFrame) error = true
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
            if (request.isForMainFrame) error = true
        }

        // A tévé kevés memóriánál leállíthatja a weboldal folyamatát: az app újraindul, nem omlik össze.
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            if (!isFinishing) recreate()
            return true
        }
    }

    /** A weboldal műveletei. Csak a saját címünk tölthető be (shouldOverrideUrlLoading), más oldal nem éri el. */
    private inner class Bridge {
        @JavascriptInterface
        fun setToken(token: String) = CardProvider.setToken(applicationContext, token)

        @JavascriptInterface
        fun keyboard() = runOnUiThread { getSystemService(InputMethodManager::class.java).showSoftInput(web, 0) }

        @JavascriptInterface
        fun version(): String = BuildConfig.VERSION_NAME

        /** Van-e a tévén olyan Otthon launcher, amelyik megnyitja a csatornát. */
        @JavascriptInterface
        fun canWatch(): Boolean = packageManager.resolveActivity(channel("m4"), 0) != null

        @JavascriptInterface
        fun watch(id: String) {
            if (!CHANNEL.matches(id)) return
            runOnUiThread {
                try {
                    startActivity(channel(id))
                } catch (_: ActivityNotFoundException) {
                    Toast.makeText(this@MainActivity, R.string.no_otthon, Toast.LENGTH_LONG).show()
                }
            }
        }

        /** Csak az Otthon kaphatja meg; ott a Vissza gomb ide hoz vissza. */
        private fun channel(id: String) = Intent(Intent.ACTION_VIEW, Uri.parse("otthon://live/$id")).setPackage(CardProvider.LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    private fun offlineView(): View {
        fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
        retry = Button(this).apply {
            setText(R.string.retry)
            isAllCaps = false
            setOnClickListener { load() }
        }
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(getColor(R.color.bg))
            fun text(res: Int, sp: Float) = addView(TextView(context).apply { setText(res); textSize = sp; setTextColor(0xFFF4F4F5.toInt()); gravity = Gravity.CENTER }, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { bottomMargin = dp(12) })
            text(R.string.offline_title, 28f)
            text(R.string.offline_text, 16f)
            addView(retry, LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT).apply { topMargin = dp(12) })
        }
    }
}
