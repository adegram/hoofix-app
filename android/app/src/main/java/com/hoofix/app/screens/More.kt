package com.hoofix.app.screens

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.hoofix.app.core.*
import com.hoofix.app.design.*
import androidx.compose.foundation.lazy.LazyColumn
import kotlinx.coroutines.launch
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType

@Composable
fun ChatScreen(id: String) {
    val loader = rememberLoader<Conversation>("threads/$id")
    var text by rememberSaveable { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    KeepFresh { loader.load() }
    LaunchedEffect(id) { AppModel.live.events.collect { if (it is LiveEvent.Message && it.thread == id) loader.load() } }
    val chat = loader.value ?: return LoadingScreen(loader.error) { loader.load() }
    LaunchedEffect(chat.messages.size) { AppModel.refreshMe() } // opening a chat marks it read
    suspend fun send() {
        val words = text.trim()
        if (words.isEmpty() || sending) return
        sending = true
        text = ""
        val sent = AppModel.attempt {
            val m = Api.send<ChatMessage>("POST", "threads/$id/messages", "text" to words)
            loader.value = loader.value?.let { now -> if (now.messages.any { it.id == m.id }) now else now.copy(messages = now.messages + m) }
        }
        if (!sent) text = words
        sending = false
    }
    Column(Modifier.fillMaxSize().background(Color.White)) {
        TopBar(chat.other.name) {
            IconButton(Icon.Flag, "Report or block") { AppModel.go(Route.Report(chat.other.id, chat.other.name)) }
            IconButton(Icon.Phone, "Call") { AppModel.call(chat.other.id, chat.other.name) }
        }
        if (chat.messages.isEmpty()) Box(Modifier.weight(1f).fillMaxWidth().padding(40.dp), Alignment.Center) { Note("Say hello, and ask anything before you book.", align = TextAlign.Center) }
        else LazyColumn(Modifier.weight(1f), reverseLayout = true, contentPadding = PaddingValues(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val newest = chat.messages.asReversed()
            items(newest.size, { newest[it].id }) { i ->
                val m = newest[i]
                val before = newest.getOrNull(i + 1)
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (before == null || dateOf(before.at) != dateOf(m.at)) Words(dateOf(m.at), Modifier.fillMaxWidth().padding(vertical = 6.dp), 13, color = Brand.sub, align = TextAlign.Center)
                    Bubble(m)
                }
            }
        }
        Footer(Modifier.windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars))) {
            PlainInput(text, { text = it }, "Message", Modifier.weight(1f), "Write a message", 2000, lines = 1, box = { Modifier.fillMaxWidth().heightIn(min = 54.dp).clip(RoundedCornerShape(16.dp)).background(Brand.surface).padding(16.dp) }, onDone = { AppModel.scope.launch { send() } })
            IconButton(Icon.Send, "Send", 54.dp, Brand.orange) { send() }
        }
    }
}

@Composable
private fun Bubble(m: ChatMessage) = Box(Modifier.fillMaxWidth().padding(start = if (m.me) 60.dp else 0.dp, end = if (m.me) 0.dp else 60.dp), if (m.me) Alignment.CenterEnd else Alignment.CenterStart) {
    Column(Modifier.clip(RoundedCornerShape(18.dp)).background(if (m.me) Brand.peach else Brand.surface).padding(horizontal = 15.dp, vertical = 10.dp), horizontalAlignment = Alignment.End) {
        SelectionContainer { Words(m.text, weight = FontWeight.Normal) }
        Words(clock(m.at), size = 12, weight = FontWeight.Normal, color = Brand.sub)
    }
}

@Composable
fun WithdrawScreen(balance: Int) {
    var amount by rememberSaveable { mutableIntStateOf(balance) }
    var bank by rememberSaveable { mutableStateOf("") }
    var number by rememberSaveable { mutableStateOf("") }
    var name by rememberSaveable { mutableStateOf(AppModel.me?.name.orEmpty()) }
    val ready = amount in 1000..balance && bank.trim().length >= 2 && number.length == 10 && name.trim().length >= 2
    Screen({ TopBar("Withdraw to bank") }, footer = {
        MainButton(if (amount > balance) "You have ${balance.naira}" else "Withdraw ${amount.naira}", enabled = ready) {
            AppModel.attempt {
                Api.send<Done>("POST", "fixer/withdrawals", "amount" to amount, "bank" to bank, "accountNumber" to number, "accountName" to name)
                AppModel.say("${amount.naira} is on its way to $bank.")
                AppModel.back()
            }
        }
    }) {
        Title("How much?")
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            PriceStepper(amount, { amount = it }, 1000, "amount")
            Note("You have ${balance.naira}. The least you can withdraw is ₦1,000.", size = 15)
        }
        InputField("Bank", bank, { bank = it }, hint = "GTBank", limit = 60, capitals = KeyboardCapitalization.Words)
        InputField("Account number", number, { number = it.digits(10) }, hint = "10 digits", limit = 20, keyboard = KeyboardType.Number)
        InputField("Name on the account", name, { name = it }, limit = 80, capitals = KeyboardCapitalization.Words)
        Note("Check the details. Money sent to the wrong account may not come back.", size = 14, color = Brand.ink)
    }
}

@Composable
fun ReportScreen(about: Route.Report) {
    var why by rememberSaveable { mutableStateOf("") }
    val name = about.name.firstName
    Screen({ TopBar("Report a problem") }, footer = {
        MainButton("Send report", enabled = why.trim().length >= 5) {
            AppModel.attempt {
                Api.send<Done>("POST", "reports", "userId" to about.userId, "jobId" to about.jobId, "reason" to why)
                AppModel.say("Thanks. Our team will look into it.")
                AppModel.back()
            }
        }
    }) {
        Title("What happened with $name?")
        Note("Our team reads every report. $name won’t know it was you. If you’re in danger, call 112 first.")
        InputField("Tell us what happened", why, { why = it }, limit = 1000, lines = 5)
        LinkButton("Block $name", color = Brand.red) {
            AppModel.question = Question("Block $name?", "You won’t see each other or be able to call, message or book. You can undo this from your account.", yes = "Block", danger = true) {
                AppModel.attempt {
                    Api.send<Done>("POST", "blocks", "userId" to about.userId)
                    AppModel.say("$name is blocked.")
                    AppModel.goHome()
                }
            }
        }
    }
}

@Composable
fun PrivacyScreen() {
    val blocked = rememberLoader<List<BlockedPerson>>("blocks")
    LaunchedEffect(Unit) { blocked.load() }
    Screen({ TopBar("Privacy and your data") }) {
        Column {
            MenuRow(Icon.Shield, "Privacy policy") { AppModel.device.showPage(Api.page("privacy")) }
            MenuRow(Icon.Id, "Terms") { AppModel.device.showPage(Api.page("terms")) }
        }
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Heading("People you blocked")
            blocked.value.orEmpty().forEach { b ->
                Row(Modifier.fillMaxWidth().underlined().padding(vertical = 10.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    Words(b.name, Modifier.weight(1f))
                    MainButton("Unblock", Modifier, ButtonKind.Soft, small = true) { AppModel.attempt { Api.send<Done>("DELETE", "blocks/${b.id}") }; blocked.load() }
                }
            }
            if (blocked.value.isNullOrEmpty()) Note("No one.")
        }
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Heading("Delete your account")
            Note("This removes your name, number, photos, ID and messages. It can’t be undone. We keep payment records without your details, because the law asks us to.")
            MenuRow(Icon.Trash, "Delete my account", danger = true) {
                AppModel.question = Question("Delete your account?", "Everything about you goes for good.", yes = "Delete for good", no = "Keep my account", danger = true) { deleteAccount(false) }
            }
        }
    }
}

private suspend fun deleteAccount(forfeit: Boolean) {
    try {
        Api.send<Done>("DELETE", "me", "forfeit" to forfeit)
        AppModel.forget()
        AppModel.say("Your account is deleted.")
    } catch (e: ApiException) {
        if (e.code == "balance") AppModel.question = Question("Leave your balance behind?", "You still have money in Hoofix. If you delete now, you give it up.", yes = "Delete anyway", no = "Keep my account", danger = true) { deleteAccount(true) }
        else AppModel.say(e.message)
    }
}
