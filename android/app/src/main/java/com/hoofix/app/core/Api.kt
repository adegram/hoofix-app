package com.hoofix.app.core

import com.hoofix.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.coroutines.executeAsync
import java.io.IOException
import java.util.concurrent.TimeUnit

/** A problem to show the person, in plain words. */
class ApiException(override val message: String, val status: Int = 0, val code: String? = null) : Exception(message)

enum class PhotoKind(val key: String) { Id("id"), Face("face"), Work("work"), Job("job") }

/** Talks to the Hoofix server. */
object Api {
    /** Set per build in gradle.properties. Tests point it at their own server. */
    var base: String = BuildConfig.SERVER.trimEnd('/')

    var token: String? = null

    /** Called when the server says the session has ended. */
    var onSignedOut: (String) -> Unit = {}

    val client: OkHttpClient = OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(20, TimeUnit.SECONDS).writeTimeout(60, TimeUnit.SECONDS).build()
    val json = Json { ignoreUnknownKeys = true; coerceInputValues = true }

    fun page(path: String) = "$base/$path"
    fun photo(id: String) = "$base/api/files/$id"

    suspend inline fun <reified T> get(path: String, query: Map<String, String> = emptyMap()): T = read(request("GET", path, null, query))

    /** Send JSON. Values that are null are left out. */
    suspend inline fun <reified T> send(method: String, path: String, vararg body: Pair<String, Any?>): T =
        read(request(method, path, toJson(body.toMap()).toString().toRequestBody("application/json".toMediaType())))

    /** Upload a photo that is already shrunk. */
    suspend fun upload(jpeg: ByteArray, kind: PhotoKind): String {
        val form = MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("file", "photo.jpg", jpeg.toRequestBody("image/jpeg".toMediaType())).build()
        return read<NewId>(request("POST", "files", form, mapOf("kind" to kind.key))).id
    }

    suspend inline fun <reified T> read(request: Request): T {
        val text = fetch(request)
        return try {
            withContext(Dispatchers.Default) { json.decodeFromString<T>(text) }
        } catch (e: SerializationException) {
            android.util.Log.w("Hoofix", "Couldn't read the reply to ${request.url.encodedPath}", e)
            throw ApiException("Something went wrong. Try again.")
        }
    }

    fun request(method: String, path: String, body: RequestBody? = null, query: Map<String, String> = emptyMap()): Request {
        val url = "$base/api/$path".toHttpUrl().newBuilder().apply { query.forEach { (k, v) -> addQueryParameter(k, v) } }.build()
        return Request.Builder().url(url).method(method, body).apply { token?.let { header("Authorization", "Bearer $it") } }.build()
    }

    @Serializable private class ErrorReply(val error: String? = null, val code: String? = null)

    suspend fun fetch(request: Request): String {
        val (status, text) = try {
            // All of it runs off the main thread, even closing the reply when someone leaves the screen early.
            withContext(Dispatchers.IO) { client.newCall(request).executeAsync().use { reply -> reply.code to reply.body.string() } }
        } catch (e: IOException) {
            throw ApiException("We can’t reach Hoofix. Check your internet and try again.")
        }
        if (status in 200..299) return text
        val e = runCatching { json.decodeFromString<ErrorReply>(text) }.getOrNull()
        val current = token
        if (status == 401 && current != null && request.header("Authorization") == "Bearer $current") withContext(Dispatchers.Main) { onSignedOut(e?.error ?: "Sign in again to continue.") }
        throw ApiException(e?.error ?: "Something went wrong. Try again.", status, e?.code)
    }

    fun toJson(value: Any?): JsonElement = when (value) {
        null -> JsonNull
        is String -> JsonPrimitive(value)
        is Number -> JsonPrimitive(value)
        is Boolean -> JsonPrimitive(value)
        is List<*> -> JsonArray(value.map(::toJson))
        is Map<*, *> -> JsonObject(value.filterValues { it != null }.entries.associate { (k, v) -> k.toString() to toJson(v) })
        else -> error("Can’t send ${value::class}")
    }
}
