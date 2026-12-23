package com.hoofix.app.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation3.runtime.NavEntry
import androidx.navigation3.ui.NavDisplay
import com.hoofix.app.core.*
import com.hoofix.app.design.*
import kotlinx.coroutines.launch

/** Shows the current screen, and holds everything that can appear over any screen. */
@Composable
fun Root() {
    val app = AppModel
    Box(Modifier.fillMaxSize().background(Color.White).semantics { testTagsAsResourceId = true }) {
        if (app.ready) NavDisplay(app.path, onBack = app::back) { route -> NavEntry(route) { Destination(route) } }
        var last by remember { mutableStateOf("") }
        LaunchedEffect(app.toast) { if (app.toast.isNotEmpty()) last = app.toast }
        AnimatedVisibility(app.toast.isNotEmpty(), Modifier.align(Alignment.BottomCenter).navigationBarsPadding().imePadding().padding(start = 20.dp, end = 20.dp, bottom = 92.dp), fadeIn(), fadeOut()) {
            Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(Brand.ink).padding(horizontal = 18.dp, vertical = 14.dp).semantics { liveRegion = LiveRegionMode.Polite }) { Words(app.toast.ifEmpty { last }, color = Color.White) }
        }
    }
    app.question?.let { q ->
        fun close() { if (app.question === q) app.question = null }
        AlertDialog(
            ::close,
            confirmButton = { TextButton({ close(); app.scope.launch { q.action() } }) { Words(q.yes, weight = FontWeight.Bold, color = if (q.danger) Brand.red else Brand.ink) } },
            dismissButton = { TextButton(::close) { Words(q.no, weight = FontWeight.SemiBold, color = Brand.sub) } },
            title = { Heading(q.title, size = 21) },
            text = if (q.message.isEmpty()) null else ({ Note(q.message) }),
            containerColor = Color.White,
        )
    }
}

@Composable
private fun Destination(route: Route) = when (route) {
    Route.Home -> First()
    Route.Role -> RoleScreen()
    Route.Phone -> PhoneScreen()
    is Route.Code -> CodeScreen(route.phone, route.hint)
    Route.Details -> DetailsScreen()
    is Route.Setup -> SetupScreen(route.part)
    is Route.FixerList -> FixerListScreen(Catalog.trade(route.trade))
    is Route.Fixer -> FixerScreen(route.id)
    is Route.Post -> PostJobScreen(route)
    is Route.ClientJob -> ClientJobScreen(route.id)
    is Route.FixerJob -> FixerJobScreen(route.id)
    is Route.Chat -> ChatScreen(route.id)
    is Route.Withdraw -> WithdrawScreen(route.balance)
    is Route.Report -> ReportScreen(route)
    Route.Privacy -> PrivacyScreen()
}

@Composable
private fun First() {
    val me = AppModel.me
    when {
        AppModel.token == null -> WelcomeScreen()
        me == null -> LoadingScreen("We can’t reach Hoofix. Check your internet and try again.", back = null) { AppModel.connect() }
        me.name.isEmpty() -> DetailsScreen()
        AppModel.showsFixerSide -> FixerTabs(me)
        else -> ClientTabs(me)
    }
}

private class Tab<T>(val key: T, val name: String, val icon: Icon, val badge: Int = 0, val content: @Composable () -> Unit)

/** The bar of tabs along the bottom. Back goes to the first tab before leaving the app. */
@Composable
private fun <T : Any> Tabs(tabs: List<Tab<T>>, current: T, pick: (T) -> Unit) {
    BackHandler(current != tabs[0].key) { pick(tabs[0].key) }
    val kept = rememberSaveableStateHolder()
    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f).consumeWindowInsets(WindowInsets.navigationBars)) { kept.SaveableStateProvider(current.toString()) { tabs.first { it.key == current }.content() } }
        NavigationBar(Modifier.background(Brand.line).padding(top = 1.dp), containerColor = Color.White) {
            tabs.forEach { t ->
                val on = t.key == current
                NavigationBarItem(
                    on, { pick(t.key) },
                    icon = { BadgedBox({ if (t.badge > 0) Badge(containerColor = Brand.orange, contentColor = Brand.ink) { Words("${t.badge}", size = 12, weight = FontWeight.Bold) } }) { LineIcon(t.icon, 24.dp, if (on) Brand.ink else Brand.sub) } },
                    label = { Words(t.name, size = 12, weight = if (on) FontWeight.Bold else FontWeight.Medium, color = if (on) Brand.ink else Brand.sub, maxLines = 1) },
                    colors = NavigationBarItemDefaults.colors(indicatorColor = Brand.peach),
                )
            }
        }
    }
}

@Composable
private fun ClientTabs(me: Me) = Tabs(
    listOf(
        Tab(ClientTab.Home, "Home", Icon.Home) { ClientHome(me) },
        Tab(ClientTab.Jobs, "Jobs", Icon.Jobs) { ClientJobs() },
        Tab(ClientTab.Messages, "Messages", Icon.Chat, me.unread) { Inbox(Side.Client) },
        Tab(ClientTab.Account, "Account", Icon.User) { ClientAccount(me) },
    ),
    AppModel.clientTab,
) { AppModel.clientTab = it }

@Composable
private fun FixerTabs(me: Me) {
    val fixer = me.fixer ?: return
    Tabs(
        listOf(
            Tab(FixerTab.Jobs, "Jobs", Icon.Jobs) { if (fixer.status == FixerStatus.Approved) Work(me, fixer) else Checking(me, fixer) },
            Tab(FixerTab.Earnings, "Earnings", Icon.Wallet) { EarningsTab() },
            Tab(FixerTab.Messages, "Messages", Icon.Chat, me.unread) { Inbox(Side.Fixer) },
            Tab(FixerTab.Account, "Account", Icon.User) { FixerAccount(me, fixer) },
        ),
        AppModel.fixerTab,
    ) { AppModel.fixerTab = it }
}
