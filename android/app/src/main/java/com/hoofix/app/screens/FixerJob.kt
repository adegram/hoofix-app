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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.launch

/** One screen for a Fixer's side of a job, from the request to getting paid. */
@Composable
fun FixerJobScreen(id: String) {
    val loader = rememberLoader<Job>("jobs/$id")
    KeepFresh(LiveEvent.JobChanged::class) { loader.load() }
    val job = loader.value ?: return LoadingScreen(loader.error) { loader.load() }
    val act = remember(loader) { jobAction(id, loader) }
    val travelling = job.isMineAsFixer && job.status == JobStatus.OnWay
    DisposableEffect(travelling) {
        val sharing = if (travelling) AppModel.scope.launch {
            AppModel.device.shareTrip { AppModel.scope.launch { try { Api.send<Done>("POST", "fixer/location", "lat" to it.lat, "lng" to it.lng) } catch (_: ApiException) {} } }
        } else null
        onDispose { sharing?.cancel(); AppModel.device.stopSharing() }
    }
    val mine = job.myOffer
    when {
        job.isMineAsFixer -> when (job.status) {
            JobStatus.Paid -> PaidScreen(job)
            JobStatus.Cancelled -> Gone(job)
            else -> OnJob(job, act) { loader.load() }
        }
        job.status != JobStatus.Open || mine?.status == "declined" -> Gone(job)
        mine?.status == "pending" -> OfferSent(job, mine.price, act)
        else -> Request(job, act) { loader.load() }
    }
}

private fun report(job: Job) = AppModel.go(Route.Report(job.client.id, job.client.name, job.id))

// ---------- Deciding

@Composable
private fun Request(job: Job, act: JobAction, reload: suspend () -> Unit) {
    var bid by rememberSaveable(job.id) { mutableIntStateOf(job.price) }
    val more = bid - job.price
    Screen({ TopBar(if (job.direct != null) "Booking request" else "Job request") }, refresh = reload, footer = {
        MainButton("Pass", Modifier.weight(1f), ButtonKind.Soft) { if (act("pass", emptyMap(), null)) AppModel.back() }
        MainButton("${if (more == 0) "Accept for" else "Offer"} ${bid.naira}", Modifier.weight(2.2f)) { act("offer", mapOf("price" to bid), null) }
    }) {
        Title(job.description, size = 27)
        if (job.photo != null) RemotePhoto(job.photo, "Photo of the job", Modifier.fillMaxWidth().height(190.dp).clip(RoundedCornerShape(20.dp)))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            InfoRow("Client", job.client.name)
            InfoRow("Area", job.area)
            InfoRow("Distance", away(job.km))
            InfoRow("When", job.whenText)
            InfoRow("Client’s price", job.price.naira)
        }
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Heading("Your price")
            PriceStepper(bid, { bid = it })
            Note(if (more == 0) "This matches the client’s price." else if (more > 0) "${more.naira} more than the client offered." else "${(-more).naira} less than the client offered.", size = 15)
        }
        Note("You’ll get the full address and the client’s number once the job is agreed.", size = 14)
        LinkButton("Report this job", color = Brand.sub) { report(job) }
    }
}

@Composable
private fun OfferSent(job: Job, price: Int, act: JobAction) {
    LightStatusIcons()
    Box(Modifier.fillMaxSize().background(Brand.plum)) {
        TopBar(dark = true)
        Column(Modifier.align(Alignment.Center).padding(30.dp), Arrangement.spacedBy(18.dp), Alignment.CenterHorizontally) {
            Nut(84.dp)
            Title("Offer sent", color = Color.White)
            Note("${job.client.name.firstName} is looking at your price of ${price.naira}. We’ll tell you when they answer.", size = 18, color = Brand.pale, align = TextAlign.Center)
            MainButton("Back to jobs", Modifier.fillMaxWidth().padding(top = 8.dp)) { AppModel.goHome() }
            LinkButton("Take back my offer", color = Brand.pale) {
                AppModel.question = Question("Take back your offer?", "You won’t see this job again.", yes = "Take it back") { if (act("pass", emptyMap(), null)) AppModel.goHome() }
            }
        }
    }
}

@Composable
private fun Gone(job: Job) = Screen({ TopBar() }, footer = { MainButton("Back to jobs") { AppModel.goHome() } }) {
    Title(when (job.status) { JobStatus.Cancelled -> "This job was cancelled"; JobStatus.Expired -> "This job ran out of time"; else -> "The client chose someone else" })
    Note(job.description)
    if (!job.cancelReason.isNullOrEmpty() && !job.cancelledByMe) Note("Reason: ${job.cancelReason}")
}

// ---------- Doing the job

@Composable
private fun OnJob(job: Job, act: JobAction, reload: suspend () -> Unit) {
    var code by rememberSaveable { mutableStateOf("") }
    val name = job.client.name.firstName
    val cash = job.payMethod == PayMethod.Cash
    val (title, detail) = when (job.status) {
        JobStatus.Booked -> "You’re booked" to "${job.whenText}. Tap below when you set off so $name can follow you."
        JobStatus.OnWay -> "Head to $name" to job.description
        JobStatus.Arrived -> "Start the job" to job.description
        JobStatus.Working -> "You’re on the job" to job.description
        else -> "Waiting for payment" to if (cash) "$name is paying in cash. Confirm once you have ${job.price.naira} in your hand." else "$name is choosing how to pay."
    }
    val step = when (job.status) { JobStatus.Booked -> -1; JobStatus.OnWay -> 0; JobStatus.Arrived -> 1; JobStatus.Working -> 2; else -> 3 }
    Screen(spacing = 0.dp, padding = PaddingValues(0.dp), refresh = reload, footer = {
        when (job.status) {
            JobStatus.Booked -> MainButton("I’m on my way") { act("leave", emptyMap(), null) }
            JobStatus.OnWay -> MainButton("I’ve arrived") { act("arrived", emptyMap(), null) }
            JobStatus.Arrived -> MainButton("Start job", enabled = code.length == 4) { if (!act("start", mapOf("code" to code), null)) code = "" }
            JobStatus.Working -> MainButton("Finish job") {
                AppModel.question = Question("Is the work finished?", "$name will be asked to pay ${job.price.naira}.", yes = "Yes, it’s done", no = "Not yet") { act("finish", emptyMap(), null) }
            }
            else -> if (cash) MainButton("I have the ${job.price.naira}") { act("confirm-cash", emptyMap(), null) }
            else Note("This updates by itself once $name pays.", Modifier.weight(1f).padding(vertical = 8.dp), align = TextAlign.Center)
        }
    }) {
        MapTop(job.place, if (job.status == JobStatus.OnWay) job.fixerAt else null, "Map to $name, ${job.address.orEmpty()}", 230)
        Column(Modifier.padding(20.dp), Arrangement.spacedBy(20.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) { Title(title, size = 26); Note(detail) }
            PersonRow(job.client.id, job.client.name, null, if (job.visitOnly) "Visit only, ${job.price.naira}" else "${job.price.naira}, you keep ${job.fixerKeeps.naira}", Side.Fixer)
            if (job.status == JobStatus.Booked || job.status == JobStatus.OnWay) Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Brand.surface).padding(16.dp), Arrangement.spacedBy(12.dp)) {
                Column { Words(job.address.orEmpty(), weight = FontWeight.Bold); Words(job.area, size = 15, weight = FontWeight.Normal, color = Brand.sub) }
                MainButton("Get directions", kind = ButtonKind.Dark, small = true) { job.place?.let { if (!AppModel.device.directions(it)) AppModel.say("This device can’t open maps.") } }
            }
            if (job.status == JobStatus.Arrived) Box(Modifier.clip(RoundedCornerShape(18.dp)).background(Brand.peach).padding(16.dp)) {
                InputField("Ask the client for their start code", code, { code = it.digits(4) }, hint = "0000", limit = 20, size = 24, spacing = 6.sp, keyboard = KeyboardType.Number)
            }
            StepsList(listOf("On the way", "At the door", "Working", "Paid"), step)
            Column {
                if (step < 2) LinkButton("I can’t do this job", color = Brand.sub) {
                    AppModel.question = Question("Cancel this job?", "$name is counting on you. Only cancel if you really can’t make it.", yes = "Cancel job", no = "Keep it", danger = true) { if (act("cancel", emptyMap(), "Job cancelled")) AppModel.goHome() }
                }
                LinkButton("Report a problem", color = Brand.sub) { report(job) }
            }
        }
    }
}

// ---------- Paid

@Composable
private fun PaidScreen(job: Job) {
    val name = job.client.name.firstName
    val fee = job.fee ?: 0
    val words = if (job.payMethod == PayMethod.Cash) "$name paid you ${job.price.naira} in cash." + if (fee > 0) " Hoofix’s ${fee.naira} fee comes off your balance." else ""
    else "$name paid ${job.price.naira}." + if (fee > 0) " After Hoofix’s ${fee.naira} fee, the rest is in your balance." else " The rest is in your balance."
    Column(Modifier.fillMaxSize().background(Brand.orange).systemBarsPadding().padding(24.dp), Arrangement.spacedBy(14.dp)) {
        Words("You earned", Modifier.padding(top = 40.dp), 20, FontWeight.SemiBold)
        val shown = job.fixerKeeps.naira
        Words(shown, size = if (shown.length > 8) 46 else 60, weight = FontWeight.ExtraBold, maxLines = 1)
        Note(words, size = 18, color = Brand.ink)
        if (job.stars != null) Note("They gave you ${job.stars} ${if (job.stars == 1) "star" else "stars"}.", size = 18, color = Brand.ink)
        Spacer(Modifier.weight(1f))
        MainButton("Back to jobs", kind = ButtonKind.Dark) { AppModel.goHome() }
    }
}
