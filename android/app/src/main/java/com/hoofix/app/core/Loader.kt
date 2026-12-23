package com.hoofix.app.core

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import kotlin.reflect.KClass

/** Loads one thing from the server and remembers it, so going back to a screen shows it at once. */
class Loader<T>(private val fetch: suspend (Map<String, String>) -> T) {
    var value by mutableStateOf<T?>(null)
    var error by mutableStateOf<String?>(null); private set
    private var asked = 0
    private var answered = 0

    /** The newest answer wins, so a slow old one can't replace it. A request that was cancelled gave no answer, so it doesn't count. */
    suspend fun load(query: Map<String, String> = emptyMap()) {
        val mine = ++asked
        try {
            val fresh = fetch(query)
            if (mine > answered) { answered = mine; value = fresh; error = null }
        } catch (e: ApiException) {
            if (mine > answered) { answered = mine; error = e.message }
        }
    }
}

object Loaders {
    private val kept = LinkedHashMap<String, Loader<*>>()

    @Suppress("UNCHECKED_CAST")
    fun <T> of(path: String, fetch: suspend (Map<String, String>) -> T): Loader<T> {
        val found = kept.remove(path) ?: Loader(fetch)
        kept[path] = found
        if (kept.size > 40) kept.remove(kept.keys.first())
        return found as Loader<T>
    }

    fun clear() = kept.clear()
}

/** [key] tells apart two lists that come from the same address. */
@Composable
inline fun <reified T> rememberLoader(key: String, path: String = key): Loader<T> = remember(key) { Loaders.of(key) { Api.get<T>(path, it) } }

/** Load when the screen appears, when live updates of these kinds arrive, and when the app is reopened. */
@Composable
fun KeepFresh(vararg kinds: KClass<out LiveEvent>, load: suspend () -> Unit) {
    val now by rememberUpdatedState(load)
    LaunchedEffect(Unit) { now() }
    LaunchedEffect(Unit) { AppModel.live.events.collect { if (it is LiveEvent.CatchUp || it::class in kinds) now() } }
}
