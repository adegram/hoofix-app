package com.hoofix.app.core

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job as Work
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.util.concurrent.TimeUnit

/** Things the server tells us about while the app is open. */
sealed interface LiveEvent {
    data class JobChanged(val id: String) : LiveEvent
    data object Requests : LiveEvent
    data class Message(val thread: String) : LiveEvent
    data class FixerMoved(val job: String, val to: Place) : LiveEvent
    data object Profile : LiveEvent

    /** We were cut off, or the app was in the background, so anything on screen may be out of date. */
    data object CatchUp : LiveEvent
}

/** Keeps one open line to the server. The server speaks Socket.IO, which is short text messages over a WebSocket. */
class LiveUpdates(private val scope: CoroutineScope) {
    val events = MutableSharedFlow<LiveEvent>(extraBufferCapacity = 64)
    private var running: Work? = null
    private var wasConnected = false

    // The server checks in every 25 seconds. If it goes quiet for much longer, the line is dead.
    private val client by lazy { Api.client.newBuilder().readTimeout(50, TimeUnit.SECONDS).build() }

    fun start(token: String) {
        stop()
        running = scope.launch(Dispatchers.IO) {
            var wait = 1000L
            while (isActive) {
                val worked = listen(token)
                wait = if (worked) 1000L else minOf(wait * 2, 20_000L)
                delay(wait)
            }
        }
    }

    fun stop() {
        running?.cancel()
        running = null
        wasConnected = false
    }

    /** Listens until the line drops. Returns true if it had connected. */
    private suspend fun listen(token: String): Boolean {
        val ended = CompletableDeferred<Boolean>()
        var connected = false
        val request = Request.Builder().url(Api.base + "/api/live/?EIO=4&transport=websocket").build()
        val socket = client.newWebSocket(request, object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, text: String) {
                when {
                    text.startsWith("0") -> webSocket.send("40" + Api.toJson(mapOf("token" to token))) // hello: say who we are
                    text == "2" -> webSocket.send("3") // are you there?
                    text.startsWith("40") -> {
                        connected = true
                        if (wasConnected) events.tryEmit(LiveEvent.CatchUp)
                        wasConnected = true
                    }
                    text.startsWith("42") -> runCatching { read(text.drop(2)) }.getOrNull()?.let(events::tryEmit)
                    text.startsWith("44") || text.startsWith("41") || text.startsWith("1") -> ended.complete(connected) // refused, or closed
                }
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) { ended.complete(connected) }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) { ended.complete(connected) }
        })
        try { return ended.await() } finally { socket.cancel() }
    }

    private fun read(text: String): LiveEvent? {
        val list = Api.json.parseToJsonElement(text).jsonArray
        val d = list.getOrNull(1) as? JsonObject ?: JsonObject(emptyMap())
        fun word(key: String) = d[key]?.jsonPrimitive?.contentOrNull.orEmpty()
        return when (list[0].jsonPrimitive.content) {
            "job" -> LiveEvent.JobChanged(word("id"))
            "requests" -> LiveEvent.Requests
            "message" -> LiveEvent.Message(word("thread"))
            "profile" -> LiveEvent.Profile
            "fixer_at" -> LiveEvent.FixerMoved(word("id"), Place(d["lat"]?.jsonPrimitive?.doubleOrNull ?: return null, d["lng"]?.jsonPrimitive?.doubleOrNull ?: return null))
            else -> null
        }
    }
}
