package com.hoofix.app.core

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job as Work
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** Every screen you can move to. */
sealed interface Route {
    /** Whatever comes first for this person: welcome, sign-up, or the tabs. */
    data object Home : Route
    data object Role : Route
    data object Phone : Route
    data class Code(val phone: String, val hint: String) : Route
    data object Details : Route
    data class Setup(val part: SetupPart? = null) : Route
    data class FixerList(val trade: String) : Route
    data class Fixer(val id: String) : Route
    data class Post(val trade: String, val fixerId: String? = null, val fixerName: String? = null) : Route
    data class ClientJob(val id: String) : Route
    data class FixerJob(val id: String) : Route
    data class Chat(val id: String) : Route
    data class Withdraw(val balance: Int) : Route
    data class Report(val userId: String, val name: String, val jobId: String? = null) : Route
    data object Privacy : Route
}

/** The part of a Fixer's profile being edited. Null means the full three steps. */
enum class SetupPart { Prices, Work, Documents }

enum class ClientTab { Home, Jobs, Messages, Account }
enum class FixerTab { Jobs, Earnings, Messages, Account }

/** A yes or no question shown over any screen. */
class Question(val title: String, val message: String = "", val yes: String, val no: String = "Go back", val danger: Boolean = false, val action: suspend () -> Unit)

/** What the whole app shares: who is signed in, which side they're on, and where they are. */
object AppModel {
    /** Work that should finish even if the person leaves the screen. */
    val scope: CoroutineScope = MainScope()
    val live = LiveUpdates(scope)
    lateinit var device: Device
    private lateinit var store: SecureStore

    var ready by mutableStateOf(false); private set
    var token by mutableStateOf<String?>(null); private set
    var me by mutableStateOf<Me?>(null)
    var config by mutableStateOf<ServerConfig?>(null); private set
    var side by mutableStateOf(Side.Client); private set

    /** What they chose when joining, before they have an account. */
    var joinAs = Side.Client

    val path: SnapshotStateList<Route> = mutableStateListOf(Route.Home)
    var clientTab by mutableStateOf(ClientTab.Home)
    var fixerTab by mutableStateOf(FixerTab.Jobs)

    var toast by mutableStateOf(""); private set
    var question by mutableStateOf<Question?>(null)

    private var toastTimer: Work? = null
    private var pushToken: String? = null

    /** A tapped notification that arrived before we had finished opening. */
    private var waitingLink: Pair<String, String>? = null

    // ---------- Opening the app

    fun create(context: Context) {
        store = SecureStore(context)
        device = Device(context.applicationContext)
        Api.onSignedOut = { message -> forget(); say(message) }
        scope.launch {
            token = store.token
            Api.token = token
            side = store.side
            connect()
            ready = true
            waitingLink?.let { (screen, id) -> waitingLink = null; open(screen, id) }
        }
        scope.launch {
            live.events.collect { if (it is LiveEvent.Profile || it is LiveEvent.Message || it is LiveEvent.CatchUp) scope.launch { refreshMe() } }
        }
    }

    /** Load what every screen needs. Also used by "Try again" when there was no internet. */
    suspend fun connect() = coroutineScope {
        val settings = async { runCatching { Api.get<ServerConfig>("config") }.getOrNull() }
        if (token != null) refreshMe()
        config = settings.await() ?: config
        val t = token
        if (t != null && me != null) { live.start(t); device.registerForPush() }
    }

    suspend fun refreshMe() {
        if (token == null) return
        try { me = Api.get<Me>("me") } catch (_: ApiException) {}
    }

    // ---------- Signing in and out

    fun signIn(s: SignedIn) {
        token = s.token
        Api.token = s.token
        store.token = s.token
        me = s.me
        live.start(s.token)
        if (s.me.isFixer && joinAs == Side.Fixer) switchTo(Side.Fixer)
        showOnly(if (s.me.name.isNotEmpty() && joinAs == Side.Fixer && s.me.fixer == null) Route.Setup() else Route.Home)
        device.registerForPush()
    }

    suspend fun signOut() {
        try { Api.send<Done>("POST", "auth/logout", "pushToken" to pushToken) } catch (_: ApiException) {}
        forget()
    }

    /** Clear this phone without telling the server. */
    fun forget() {
        live.stop()
        store.token = null
        token = null
        Api.token = null
        me = null
        pushToken = null
        Loaders.clear()
        switchTo(Side.Client)
        showOnly(Route.Home)
    }

    suspend fun savePushToken(new: String) {
        if (token == null) return
        try { Api.send<Done>("POST", "me/push", "token" to "fcm:$new"); pushToken = "fcm:$new" } catch (_: ApiException) {}
    }

    // ---------- Moving around

    /** Switch between the Client and Fixer sides, starting at that side's first tab. */
    fun switchTo(new: Side) {
        side = new
        store.side = new
        clientTab = ClientTab.Home
        fixerTab = FixerTab.Jobs
    }

    val showsFixerSide get() = side == Side.Fixer && me?.isFixer == true

    fun go(route: Route) {
        val at = path.indexOf(route)
        if (at >= 0) path.removeRange(at + 1, path.size) else path.add(route)
    }

    fun back() { if (path.size > 1) path.removeAt(path.lastIndex) }
    fun goHome() = showOnly(Route.Home)

    /** Go to one screen, with only the first screen behind it. */
    fun showOnly(route: Route) {
        if (path.size > 1) path.removeRange(1, path.size)
        if (route != Route.Home) path.add(route)
    }

    /** Open the screen a notification is about. */
    fun open(screen: String, id: String) {
        if (!ready) { waitingLink = screen to id; return }
        if (me == null) return
        when (screen) {
            "job" -> { switchTo(Side.Client); showOnly(Route.ClientJob(id)) }
            "request", "fixjob" -> { switchTo(Side.Fixer); showOnly(Route.FixerJob(id)) }
            "chat" -> showOnly(Route.Chat(id))
            "fixer" -> { switchTo(Side.Fixer); goHome() }
            "earnings" -> { switchTo(Side.Fixer); fixerTab = FixerTab.Earnings; goHome() }
        }
    }

    // ---------- Messages to the person

    fun say(text: String) {
        toast = text
        toastTimer?.cancel()
        toastTimer = scope.launch { delay(3400); toast = "" }
    }

    /** Run something from a button. Problems show as a short message. Returns whether it worked. */
    suspend fun attempt(work: suspend () -> Unit): Boolean = try {
        work()
        true
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        say(if (e is ApiException) e.message else "Something went wrong. Try again.")
        false
    }

    // ---------- Shared actions

    suspend fun call(userId: String, name: String) {
        attempt {
            val number = Api.get<PhoneNumber>("users/$userId/phone").phone
            question = Question("Call ${name.firstName}?", "$number\nThis is a normal phone call, so they’ll see your number.", yes = "Call") {
                if (!device.dial(number)) say("This device can’t make calls.")
            }
        }
    }

    suspend fun openChat(userId: String, role: Side) {
        attempt { go(Route.Chat(Api.send<NewId>("POST", "threads", "userId" to userId, "as" to if (role == Side.Fixer) "fixer" else "client").id)) }
    }
}
