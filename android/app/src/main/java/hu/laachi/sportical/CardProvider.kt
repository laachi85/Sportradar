package hu.laachi.sportical

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri
import android.os.Bundle
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/**
 * A mai (élő és hátralévő) sportesemények a launchernek: content://hu.laachi.sportical.cards/today
 * Egy sor egy kártya, a követés szerint, időrendben. Az idők ezredmásodpercben; az élő állapot: start <= most < end és off üres.
 * A kurzor `state` extrája: setup (az appot még nem nyitották meg), ok, vagy error (nincs hálózat és nincs mai mentés).
 */
class CardProvider : ContentProvider() {
    override fun onCreate() = true

    override fun query(uri: Uri, projection: Array<out String>?, selection: String?, args: Array<out String>?, sort: String?): Cursor {
        val ctx = context!!
        if (callingPackage !in ALLOWED) throw SecurityException("A kártyákat csak a launcher olvashatja.")
        val out = Cards(MatrixCursor(COLUMNS))
        if (uri.path != "/today") return out.with("error")
        val token = prefs(ctx).getString("token", null) ?: return out.with("setup")
        val cards = load(ctx, token) ?: return out.with("error")
        val now = System.currentTimeMillis()
        for (i in 0 until cards.length()) {
            val c = cards.getJSONObject(i)
            val end = millis(c.getString("end"))
            if (end <= now) continue
            val sides = c.getJSONArray("sides"); val tv = c.getJSONArray("channels").optJSONObject(0)
            fun side(k: Int) = sides.optJSONObject(k).takeIf { sides.length() == 2 }
            fun JSONObject?.s(n: String) = this?.takeIf { !it.isNull(n) }?.getString(n).orEmpty()
            out.c.addRow(
                arrayOf(
                    c.getString("id"), c.s("title"), side(0).s("name"), side(0).s("logo"), side(1).s("name"), side(1).s("logo"),
                    c.s("sport"), c.s("comp"), c.s("stage"), c.s("place"), millis(c.getString("start")), end, c.s("off"), if (c.optBoolean("favorite")) 1 else 0,
                    tv.s("name"), tv.s("logo"), c.s("stream"), c.s("color"), "sportical://event/" + Uri.encode(c.getString("id")),
                ),
            )
        }
        return out.with("ok")
    }

    private class Cards(val c: MatrixCursor) {
        fun with(state: String): Cursor = c.apply { extras = Bundle().apply { putString("state", state) } }
    }

    override fun getType(uri: Uri) = "vnd.android.cursor.dir/vnd.sportical.card"
    override fun insert(uri: Uri, values: ContentValues?): Uri? = null
    override fun update(uri: Uri, values: ContentValues?, s: String?, a: Array<out String>?) = 0
    override fun delete(uri: Uri, s: String?, a: Array<out String>?) = 0

    companion object {
        /** Az Otthon launcher. */
        const val LAUNCHER = "hu.laachi.launcher"
        private val ALLOWED = setOf(LAUNCHER, "hu.laachi.sportical")
        val COLUMNS = arrayOf("id", "title", "side1", "logo1", "side2", "logo2", "sport", "comp", "stage", "place", "start", "end", "off", "favorite", "channel", "channel_logo", "stream", "color", "link")
        private val URI: Uri = Uri.parse("content://hu.laachi.sportical.cards/today")
        private val TOKEN = Regex("[A-Za-z0-9_-]{22,43}")
        private val LOCK = Any()
        private val refreshing = AtomicBoolean(false)
        private const val FRESH = 10 * 60_000L

        private fun prefs(ctx: Context) = ctx.getSharedPreferences("cards", Context.MODE_PRIVATE)
        private fun file(ctx: Context) = File(ctx.cacheDir, "today.json")
        private fun millis(iso: String) = OffsetDateTime.parse(iso).toInstant().toEpochMilli()

        fun setToken(ctx: Context, token: String) {
            if (!TOKEN.matches(token) || prefs(ctx).getString("token", null) == token) return
            prefs(ctx).edit().putString("token", token).commit()
            // másik készülék követése jön: a régi mentés nem használható
            synchronized(LOCK) { file(ctx).delete() }
            ctx.contentResolver.notifyChange(URI, null)
        }

        /** A következő kérés a hálózatról jöjjön; a mentés tartaléknak megmarad. */
        fun stale(ctx: Context) {
            file(ctx).setLastModified(1)
            ctx.contentResolver.notifyChange(URI, null)
        }

        /**
         * A mai mentés azonnal megy a launchernek; ha 10 percnél régebbi, közben a háttérben frissül, és a figyelők értesítést
         * kapnak. Csak mentés nélkül (új nap, első indítás) vár a hálózatra. A nap magyar idő szerinti, mint a szerveren.
         */
        private fun load(ctx: Context, token: String): JSONArray? {
            val f = file(ctx)
            val saved = synchronized(LOCK) { runCatching { JSONObject(f.readText()) }.getOrNull() }
                ?.takeIf { it.optString("day") == LocalDate.now(ZoneId.of("Europe/Budapest")).toString() }?.optJSONArray("cards")
                ?: return fetch(ctx, token)
            if (System.currentTimeMillis() - f.lastModified() !in 0 until FRESH && refreshing.compareAndSet(false, true)) thread {
                try { if (fetch(ctx, token) != null) ctx.contentResolver.notifyChange(URI, null) } finally { refreshing.set(false) }
            }
            return saved
        }

        private fun fetch(ctx: Context, token: String): JSONArray? = runCatching {
            val c = URL("${BuildConfig.ORIGIN}/api/tv/today?k=$token").openConnection() as HttpURLConnection
            val text = try {
                c.connectTimeout = 5000; c.readTimeout = 10_000
                check(c.responseCode == 200) { "HTTP ${c.responseCode}" }
                c.inputStream.bufferedReader().use { it.readText() }
            } finally { c.disconnect() }
            val cards = JSONObject(text).getJSONArray("cards")
            // közben párosították a tévét: a régi követés kártyái már nem kellenek
            synchronized(LOCK) { if (prefs(ctx).getString("token", null) == token) file(ctx).writeText(text) }
            cards
        }.onFailure { Log.w("SportiCal", "Kártyák: ${it.message}") }.getOrNull()
    }
}
