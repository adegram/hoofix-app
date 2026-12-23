package com.hoofix.app

import androidx.test.ext.junit.runners.AndroidJUnit4
import com.hoofix.app.core.Api
import com.hoofix.app.core.Loader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import java.net.URL

/** People often leave a screen while it's still loading. That must never crash the app, whatever the timing. */
@RunWith(AndroidJUnit4::class)
class LeavingEarly {
    /** The old copy of a screen asks again just as it closes. The new copy's answer must still show. */
    @Test
    fun aCancelledRequestDoesNotHideAnEarlierAnswer() = runBlocking {
        withContext(Dispatchers.Main) {
            val loader = Loader { delay(100); "fresh" }
            loader.value = "old"
            val kept = launch { loader.load() }
            delay(20)
            val closed = launch { loader.load() }
            delay(20)
            closed.cancel()
            kept.join()
            assertEquals("fresh", loader.value)
        }
    }

    /** A slow old answer must never replace a newer one. */
    @Test
    fun aSlowOldAnswerIsIgnored() = runBlocking {
        withContext(Dispatchers.Main) {
            var turn = 0
            val loader = Loader { if (++turn == 1) { delay(150); "old" } else { delay(20); "new" } }
            val slow = launch { loader.load() }
            delay(20)
            loader.load()
            slow.join()
            assertEquals("new", loader.value)
        }
    }

    @Test
    fun leaveAtEveryPossibleMoment() = runBlocking {
        val port = withContext(Dispatchers.IO) { JSONObject(URL("http://10.0.2.2:8090/new?demo=1").readText()).getInt("port") }
        Api.base = "http://10.0.2.2:$port"
        withContext(Dispatchers.Main) {
            repeat(1500) { turn ->
                val loading = launch { runCatching { Api.fetch(Api.request("GET", "config")) } }
                if (turn % 3 == 0) Thread.sleep(turn % 12L) else delay(turn % 12L) // sometimes the phone itself is busy
                loading.cancel()
            }
        }
    }
}
