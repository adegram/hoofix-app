package com.hoofix.app.screens

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.toggleable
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
import androidx.compose.ui.semantics.Role
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

/** A Fixer's first tab: jobs under way, and jobs they could take. */
@Composable
fun Work(me: Me, fixer: Me.Profile) {
    val requests = rememberLoader<List<Job>>("fixer/requests")
    val mine = rememberLoader<List<Job>>("fixer/jobs")
    val earnings = rememberLoader<Earnings>("fixer/earnings")
    var switching by remember { mutableStateOf(false) }
    suspend fun load() = coroutineScope { launch { requests.load() }; launch { mine.load() }; launch { earnings.load() }; Unit }
    suspend fun toggle() {
        if (switching) return
        switching = true
        AppModel.attempt {
            val here = if (fixer.online) null else AppModel.device.whereAmI()
            AppModel.me = Api.send<Me>("POST", "fixer/online", "online" to !fixer.online, "lat" to here?.lat, "lng" to here?.lng)
            requests.load()
            if (!fixer.online) AppModel.scope.launch { AppModel.device.askForNotifications() }
        }
        switching = false
    }
    KeepFresh(LiveEvent.Requests::class, LiveEvent.JobChanged::class) { load() }
    LightStatusIcons()
    val list = requests.value
    Screen({ WorkHeader(me, fixer, earnings.value?.days?.lastOrNull(), switching) { toggle() } }, spacing = 12.dp, refresh = ::load) {
        mine.value.orEmpty().filter { it.status.isLive }.forEach { LiveCard(it.fixerLine, it.description) { AppModel.go(Route.FixerJob(it.id)) } }
        if (!fixer.online && list.isNullOrEmpty()) EmptyState("You’re offline", "Go online and jobs near you will show up here.") { MainButton("Go online") { toggle() } } else {
            Heading("${Catalog.trade(fixer.trade).name} jobs near you")
            if (list == null) Loading(requests.error, ::load)
            else if (list.isEmpty()) Note("Nothing right now. Keep Hoofix online and we’ll tell you when a job comes in.", Modifier.padding(vertical = 14.dp))
            else list.forEach { RequestCard(it) }
        }
    }
}

@Composable
private fun WorkHeader(me: Me, fixer: Me.Profile, today: Earnings.Day?, switching: Boolean, toggle: suspend () -> Unit) = Column(Modifier.fillMaxWidth().background(Brand.plum).statusBarsPadding().padding(20.dp), Arrangement.spacedBy(18.dp)) {
    val on = fixer.online
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Avatar(me.name, fixer.photo, 46.dp)
        Words(me.name, Modifier.weight(1f), 18, FontWeight.Bold, Color.White, maxLines = 1)
        Row(
            Modifier.height(48.dp).clip(CircleShape).background(if (on) Brand.orange else Brand.plumLight).toggleable(on, !switching, Role.Switch) { AppModel.scope.launch { toggle() } }.semantics { contentDescription = "Take jobs" }.padding(start = 18.dp, end = 8.dp),
            Arrangement.spacedBy(10.dp), Alignment.CenterVertically,
        ) {
            Words(if (on) "Online" else "Offline", weight = FontWeight.Bold, color = if (on) Brand.ink else Color.White)
            Box(Modifier.size(30.dp).clip(CircleShape).background(if (on) Brand.ink else Brand.lilac))
        }
    }
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.Bottom) {
        Column { Words("Earned today", size = 15, weight = FontWeight.Normal, color = Brand.pale); Words((today?.amount ?: 0).naira, size = 40, weight = FontWeight.ExtraBold, color = Color.White) }
        Column(horizontalAlignment = Alignment.End) { Words("${today?.jobs ?: 0}", size = 22, weight = FontWeight.Bold, color = Color.White); Words(if (today?.jobs == 1) "job today" else "jobs today", size = 15, weight = FontWeight.Normal, color = Brand.pale) }
    }
}

private val Job.fixerLine
    get() = when (status) {
        JobStatus.Booked -> "Booked for ${whenText.lowercase()}"
        JobStatus.OnWay -> "Head to ${client.name.firstName}"
        JobStatus.Arrived -> "Enter the start code"
        JobStatus.Working -> "You’re on the job"
        JobStatus.Finished -> if (payMethod == PayMethod.Cash) "Confirm your cash" else "Waiting for payment"
        else -> ""
    }

@Composable
private fun RequestCard(job: Job) = Column(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).border(1.5.dp, if (job.direct != null) Brand.orange else Brand.line, RoundedCornerShape(20.dp)).tap { AppModel.go(Route.FixerJob(job.id)) }.padding(16.dp), Arrangement.spacedBy(8.dp),
) {
    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
        Words(job.price.naira, size = 24, weight = FontWeight.Bold)
        Words(if (job.myOffer?.status == "pending") "You offered ${job.myOffer.price.naira}" else job.whenText, size = 15, weight = FontWeight.SemiBold, color = Brand.sub)
    }
    Words(job.description, size = 17, maxLines = 3)
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) { LineIcon(Icon.Pin, 17.dp, Brand.sub); Words("${if (job.direct != null) "Asked for you. " else ""}${job.client.name}, ${away(job.km)}", size = 15, weight = FontWeight.Normal, color = Brand.sub) }
}

/** Shown until the Hoofix team has approved a Fixer. */
@Composable
fun Checking(me: Me, fixer: Me.Profile) {
    val rejected = fixer.status == FixerStatus.Rejected
    LightStatusIcons()
    Column(Modifier.fillMaxSize().background(Brand.plum).statusBarsPadding().padding(20.dp), Arrangement.spacedBy(20.dp)) {
        Box(Modifier.padding(top = 40.dp)) { Avatar(me.name, fixer.photo, 120.dp) }
        Title(if (rejected) "One thing to fix" else "We’re checking your profile", size = 36, color = Color.White)
        Note(if (rejected) fixer.rejectReason.orEmpty() else "We look at every ID by hand. We’ll tell you as soon as you’re live, and jobs near you will show here.", size = 18, color = Brand.pale)
        Spacer(Modifier.weight(1f))
        MainButton(if (rejected) "Update my profile" else "Look at my profile") { AppModel.go(Route.Setup(SetupPart.Documents)) }
    }
}

@Composable
fun EarningsTab() {
    val loader = rememberLoader<Earnings>("fixer/earnings")
    KeepFresh(LiveEvent.JobChanged::class) { loader.load() }
    Screen({ StatusSpace() }, refresh = { loader.load() }) {
        Title("Earnings")
        val e = loader.value
        if (e == null) Loading(loader.error) { loader.load() } else {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Brand.plum).padding(20.dp), Arrangement.spacedBy(16.dp)) {
                Column {
                    Words(if (e.balance < 0) "You owe Hoofix" else "Your balance", size = 15, weight = FontWeight.Normal, color = Brand.pale)
                    Words(kotlin.math.abs(e.balance).naira, size = 40, weight = FontWeight.ExtraBold, color = Color.White)
                    if (e.balance < 0) Note("Fees from cash jobs. They come off your next card or transfer job.", size = 15, color = Brand.pale)
                }
                MainButton("Withdraw to bank", enabled = e.balance >= 1000) { AppModel.go(Route.Withdraw(e.balance)) }
            }
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) { Heading("Last 7 days"); Words(e.days.sumOf { it.amount }.naira, size = 17, weight = FontWeight.Bold) }
            WeekChart(e.days)
            if (e.withdrawals.isNotEmpty()) Column {
                Heading("Withdrawals")
                e.withdrawals.take(5).forEach { w -> MoneyRow("${w.bank}, ending ${w.last4}", "${when (w.status) { "pending" -> "On its way"; "paid" -> "Sent"; else -> "Returned to your balance" }}, ${dateOf(w.at)}", w.amount) }
            }
            Column {
                Heading("Finished jobs")
                if (e.history.isEmpty()) EmptyState("No jobs yet", "Finish your first job and it’ll show here.")
                e.history.forEach { j -> MoneyRow(j.description, "${dateOf(j.at)}, ${if (j.method == PayMethod.Cash) "cash" else "paid online"}${if (j.fee > 0) ", ${j.fee.naira} fee" else ""}", j.price) }
            }
            if (e.feePercent > 0) Note("Hoofix keeps ${e.feePercent.short()}% of each finished job.", size = 14)
        }
    }
}

@Composable
private fun WeekChart(days: List<Earnings.Day>) {
    val most = maxOf(1, days.maxOfOrNull { it.amount } ?: 1)
    Row(Modifier.fillMaxWidth().height(156.dp), Arrangement.spacedBy(8.dp), Alignment.Bottom) {
        days.forEachIndexed { i, d ->
            Column(Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = "${dayText(d.day)}, ${d.amount.naira}" }, Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) {
                Words(if (d.amount == 0) "" else if (d.amount >= 1000) "${(d.amount / 1000.0).short()}k" else "${d.amount}", Modifier.wrapContentWidth(unbounded = true), size = 12, color = Brand.sub, maxLines = 1)
                Box(Modifier.fillMaxWidth().height(maxOf(4f, d.amount.toFloat() / most * 96).dp).clip(RoundedCornerShape(8.dp)).background(if (i == days.lastIndex) Brand.orange else Brand.lilac))
                Words(weekday(d.day), size = 13, color = Brand.sub, maxLines = 1)
            }
        }
    }
}

@Composable
private fun MoneyRow(title: String, detail: String, amount: Int) = Row(Modifier.fillMaxWidth().underlined().semantics(mergeDescendants = true) {}.padding(vertical = 14.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
    Column(Modifier.weight(1f)) { Words(title, maxLines = 1); Words(detail, size = 14, weight = FontWeight.Normal, color = Brand.sub) }
    Words(amount.naira, weight = FontWeight.Bold)
}

@Composable
fun FixerAccount(me: Me, fixer: Me.Profile) = Screen({ StatusSpace() }) {
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
        Avatar(me.name, fixer.photo, 76.dp)
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) { Title(me.name, size = 25); Words("${Catalog.trade(fixer.trade).name}, ${me.area}", weight = FontWeight.Normal, color = Brand.sub); RatingLabel(fixer.rating) }
    }
    SwitchCard("Switch to Client", "Need something fixed yourself?") { AppModel.switchTo(Side.Client) }
    Column {
        MenuRow(Icon.Photo, "Photos of your work", "${fixer.work.size}") { AppModel.go(Route.Setup(SetupPart.Work)) }
        MenuRow(Icon.Wallet, "Prices and visit fee") { AppModel.go(Route.Setup(SetupPart.Prices)) }
        MenuRow(Icon.Id, "ID and photo") { AppModel.go(Route.Setup(SetupPart.Documents)) }
        AccountLinks(me.phone, "You’ll go offline and stop getting jobs.")
    }
}
