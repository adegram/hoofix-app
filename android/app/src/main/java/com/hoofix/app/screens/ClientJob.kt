package com.hoofix.app.screens

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.selectable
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.unit.em
import kotlinx.coroutines.delay

/** Does something to a job: what to do, details, and words to show once it worked. */
typealias JobAction = suspend (path: String, body: Map<String, Any?>, done: String?) -> Boolean

/** Do something to this job, then show how it stands now. If it fails, reload, because the job may have moved on. */
fun jobAction(id: String, job: Loader<Job>): JobAction = { path, body, done ->
    AppModel.attempt {
        try {
            val reply = Api.send<JobReply>("POST", "jobs/$id/$path", *body.toList().toTypedArray())
            reply.job?.let { job.value = it }
            if (done != null) AppModel.say(done)
        } catch (e: ApiException) {
            job.load()
            throw e
        }
    }
}

/** One screen for a client's job, from waiting for offers to leaving a rating. */
@Composable
fun ClientJobScreen(id: String) {
    val loader = rememberLoader<Job>("jobs/$id")
    var spot by remember { mutableStateOf<Place?>(null) }
    KeepFresh(LiveEvent.JobChanged::class) { loader.load() }
    LaunchedEffect(id) { AppModel.live.events.collect { if (it is LiveEvent.FixerMoved && it.job == id) spot = it.to } }
    val job = loader.value ?: return LoadingScreen(loader.error) { loader.load() }
    val act = remember(loader) { jobAction(id, loader) }
    val fixer = job.fixer
    when (job.status) {
        JobStatus.Open -> Offers(job, act) { loader.load() }
        JobStatus.Booked, JobStatus.OnWay, JobStatus.Arrived, JobStatus.Working -> if (fixer != null) Track(job, fixer, spot ?: job.fixerAt, act) { loader.load() }
        JobStatus.Finished -> if (fixer != null) Pay(job, fixer) { loader.load() }
        JobStatus.Paid -> if (job.review == null && fixer != null) Rate(fixer, act) else ClosedJob(job)
        JobStatus.Cancelled, JobStatus.Expired -> ClosedJob(job)
    }
}

private fun askToCancel(job: Job, act: JobAction) {
    AppModel.question = Question("Cancel this job?", if (job.fixer != null) "We’ll let ${job.fixer.name.firstName} know." else "Fixers will stop seeing it.", yes = "Cancel job", no = "Keep it", danger = true) { act("cancel", emptyMap(), "Job cancelled") }
}

private fun report(job: Job, fixer: FixerCard) = AppModel.go(Route.Report(fixer.id, fixer.name, job.id))

// ---------- Waiting for offers

@Composable
private fun Offers(job: Job, act: JobAction, reload: suspend () -> Unit) {
    val skill = Catalog.trade(job.trade).name
    val direct = job.direct
    val name = direct?.name?.firstName.orEmpty()
    val headline = when {
        job.offers.isNotEmpty() -> "${job.offers.size} ${if (job.offers.size == 1) "Fixer wants" else "Fixers want"} this job"
        direct != null -> if (direct.declined) "$name can’t take this job" else "Waiting for $name"
        else -> "Asking Fixers near you"
    }
    Screen({
        TopBar("$skill job") { LinkButton("Cancel", Modifier, Brand.sub) { askToCancel(job, act) } }
        Column(Modifier.fillMaxWidth().background(Brand.plum).padding(horizontal = 20.dp, vertical = 18.dp), Arrangement.spacedBy(5.dp)) {
            Words(headline, Modifier.semantics { liveRegion = LiveRegionMode.Polite }, 23, FontWeight.Bold, Color.White)
            Words(job.description, weight = FontWeight.Normal, color = Brand.pale)
            Words("You offered ${job.price.naira}, ${job.whenText.lowercase()}", weight = FontWeight.SemiBold, color = Brand.pale)
        }
    }, spacing = 12.dp, refresh = reload) {
        job.offers.forEach { OfferCard(it, job.price, reload) }
        if (job.offers.isEmpty()) when {
            direct?.declined == true -> EmptyState("Ask other Fixers?", "We can send this job to every ${skill.lowercase()} near you.") { MainButton("Ask everyone nearby") { act("open", emptyMap(), "Sent to Fixers near you") } }
            direct != null -> EmptyState("$name has your job", "They can accept ${job.price.naira} or send back their own price.")
            else -> EmptyState("Your job is with Fixers nearby", "Offers show up here. You can leave this screen and we’ll keep looking.")
        }
    }
}

@Composable
private fun OfferCard(o: Job.Offer, asked: Int, reload: suspend () -> Unit) {
    val more = o.price - asked
    suspend fun answer(word: String) {
        AppModel.attempt { Api.send<Done>("POST", "offers/${o.id}/$word") }
        reload()
    }
    Column(Modifier.fillMaxWidth().border(1.5.dp, Brand.line, RoundedCornerShape(20.dp)).padding(16.dp), Arrangement.spacedBy(14.dp)) {
        Row(Modifier.tap { AppModel.go(Route.Fixer(o.fixer.id)) }, Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
            Avatar(o.fixer.name, o.fixer.photo, 58.dp)
            Column(Modifier.weight(1f), Arrangement.spacedBy(3.dp)) {
                Words(o.fixer.name, size = 17, weight = FontWeight.Bold)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { RatingLabel(o.fixer.rating); minutes(o.km)?.let { Words("$it min away", size = 15, weight = FontWeight.Normal, color = Brand.sub) } }
            }
            Column(horizontalAlignment = Alignment.End) {
                Words(o.price.naira, size = 22, weight = FontWeight.Bold)
                Words(if (more == 0) "your price" else if (more > 0) "${more.naira} more" else "${(-more).naira} less", size = 14, weight = FontWeight.SemiBold, color = if (more > 0) Brand.sub else Brand.green)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MainButton("Decline", Modifier.weight(1f), ButtonKind.Soft, small = true) { answer("decline") }
            MainButton("Accept", Modifier.weight(1.6f), small = true) { answer("accept") }
        }
    }
}

// ---------- Booked, on the way, at the door, working

@Composable
private fun Track(job: Job, fixer: FixerCard, at: Place?, act: JobAction, reload: suspend () -> Unit) {
    val name = fixer.name.firstName
    val place = job.place
    val near = if (at != null && place != null) minutes(at.kmTo(place)) else null
    val (title, detail) = when (job.status) {
        JobStatus.Booked -> "$name is booked" to "For ${job.whenText.lowercase()}. We’ll tell you when they set off."
        JobStatus.OnWay -> "$name is on the way" to (near?.let { "About $it minutes away" } ?: "They’ll be with you soon")
        JobStatus.Arrived -> "$name is at your door" to "Check the face and name match before you open."
        else -> "$name is working" to "You can call or message any time."
    }
    val step = when (job.status) { JobStatus.Booked -> -1; JobStatus.OnWay -> 0; JobStatus.Arrived -> 1; else -> 2 }
    Screen(spacing = 0.dp, padding = PaddingValues(0.dp), refresh = reload) {
        MapTop(place, if (job.status == JobStatus.OnWay) at else null, "Map. $title. $detail", 290)
        Column(Modifier.padding(20.dp), Arrangement.spacedBy(20.dp)) {
            Column(Modifier.semantics { liveRegion = LiveRegionMode.Polite }, Arrangement.spacedBy(4.dp)) { Title(title, size = 26); Note(detail) }
            PersonRow(fixer.id, fixer.name, fixer.photo, "${Catalog.trade(fixer.trade).name}, ${job.price.naira}", Side.Client)
            if (job.code != null) Row(Modifier.clip(RoundedCornerShape(18.dp)).background(Brand.peach).padding(16.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                Words("Give $name this code at your door. The job only starts once they enter it.", Modifier.weight(1f), 15, FontWeight.Normal)
                Words(job.code, Modifier.testTag("start-code"), 30, FontWeight.ExtraBold, spacing = 0.06.em)
            }
            StepsList(listOf("On the way", "At your door", "Working", "Finished and paid"), step)
            Column {
                if (job.status == JobStatus.Arrived) LinkButton("I’m not going ahead with this job", color = Brand.sub) {
                    val fee = minOf(fixer.visitFee, job.price).naira
                    AppModel.question = Question("Not going ahead?", "You’ll pay $name’s visit fee of $fee for coming, and nothing else.", yes = "Pay $fee and end") { act("visit-only", emptyMap(), null) }
                }
                if (job.status != JobStatus.Working) LinkButton("Cancel job", color = Brand.sub) { askToCancel(job, act) }
                LinkButton("Report a problem", color = Brand.sub) { report(job, fixer) }
            }
        }
    }
}

/** A map reaching up behind the clock, with a back button floating on it. */
@Composable
fun MapTop(place: Place?, from: Place?, label: String, height: Int) = Box {
    if (place != null) JobMap(place, from, label, height.dp) else StatusSpace()
    Box(Modifier.statusBarsPadding().padding(start = 16.dp, top = 8.dp)) { IconButton(Icon.Back, "Go back", background = Color.White) { AppModel.back() } }
}

// ---------- Paying

@Composable
private fun Pay(job: Job, fixer: FixerCard, reload: suspend () -> Unit) {
    val methods = AppModel.config?.payMethods ?: listOf(PayMethod.Cash)
    val cashSent = job.payMethod == PayMethod.Cash
    val name = fixer.name.firstName
    var how by rememberSaveable { mutableStateOf(job.payMethod ?: methods.first()) }
    var pageOpened by rememberSaveable { mutableStateOf(false) }
    // The bank's message can take a few seconds to arrive after the payment page closes.
    LaunchedEffect(pageOpened, cashSent) { while (pageOpened || cashSent) { delay(5000); reload() } }
    Screen({ TopBar(if (job.visitOnly) "Visit finished" else "Job finished") }, refresh = reload, footer = {
        if (cashSent && how == PayMethod.Cash) Note("Hand $name ${job.price.naira}. This closes once they confirm.", Modifier.weight(1f).padding(vertical = 8.dp), align = TextAlign.Center)
        else MainButton(if (how == PayMethod.Cash) "I’m paying ${job.price.naira} in cash" else "Pay ${job.price.naira}") {
            AppModel.attempt {
                val reply = Api.send<JobReply>("POST", "jobs/${job.id}/pay", "method" to how.key)
                if (reply.url != null) {
                    pageOpened = true
                    AppModel.device.showPage(reply.url)
                    try { Api.send<JobReply>("POST", "jobs/${job.id}/check-payment") } catch (_: ApiException) {}
                }
                reload()
            }
        }
    }) {
        Title("Pay $name")
        Column(Modifier.clip(RoundedCornerShape(20.dp)).background(Brand.surface).padding(18.dp), Arrangement.spacedBy(12.dp)) {
            InfoRow(if (job.visitOnly) "Visit fee" else "Agreed price", job.price.naira)
            Box(Modifier.fillMaxWidth().height(1.dp).background(Brand.line))
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) { Words("Total", size = 17, weight = FontWeight.Bold); Words(job.price.naira, size = 32, weight = FontWeight.ExtraBold) }
        }
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Heading("How do you want to pay?")
            methods.forEach { m ->
                val on = how == m
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(if (on) Brand.peach else Brand.surface).selectable(on, role = Role.RadioButton) { how = m }.heightIn(min = 62.dp).padding(horizontal = 16.dp),
                    Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(24.dp).clip(CircleShape).background(Color.White).border(if (on) 7.dp else 2.dp, if (on) Brand.ink else Brand.hint, CircleShape))
                    Words(m.label, size = 17, weight = FontWeight.SemiBold)
                }
            }
        }
        LinkButton("Report a problem", color = Brand.sub) { report(job, fixer) }
    }
}

// ---------- Rating

@Composable
private fun Rate(fixer: FixerCard, act: JobAction) {
    var stars by rememberSaveable { mutableIntStateOf(0) }
    val tags = remember { mutableStateListOf<String>() }
    var comment by rememberSaveable { mutableStateOf("") }
    Screen({ TopBar { LinkButton("Not now", Modifier, Brand.sub) { AppModel.goHome() } } }, footer = {
        MainButton(if (stars > 0) "Send rating" else "Tap a star to rate", enabled = stars > 0) {
            if (act("rate", mapOf("stars" to stars, "tags" to tags.toList(), "comment" to comment), "Thanks. Your rating helps other clients.")) AppModel.goHome()
        }
    }) {
        Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(18.dp), Alignment.CenterHorizontally) {
            Avatar(fixer.name, fixer.photo, 110.dp)
            Title("How was ${fixer.name.firstName}?", align = TextAlign.Center)
            Row {
                (1..5).forEach { n -> Box(Modifier.clip(CircleShape).selectable(n == stars, role = Role.RadioButton) { stars = n }.semantics { contentDescription = "$n ${if (n == 1) "star" else "stars"}" }.padding(5.dp)) { Star(46.dp, if (n <= stars) Brand.orange else Color(0xFFDDD3DC)) } }
            }
            Note("What stood out?")
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("On time", "Neat work", "Fair price", "Friendly").forEach { t -> Chip(t, t in tags) { if (!tags.remove(t)) tags.add(t) } }
            }
        }
        InputField("Anything to add? (optional)", comment, { comment = it }, limit = 500, lines = 3)
    }
}

// ---------- Over

@Composable
private fun ClosedJob(job: Job) {
    val paid = job.status == JobStatus.Paid
    val fixer = job.fixer
    Screen({ TopBar("${Catalog.trade(job.trade).name} job") }, footer = {
        if (paid && fixer != null) MainButton("Book ${fixer.name.firstName} again") { AppModel.go(Route.Post(job.trade, fixer.id, fixer.name)) }
        else MainButton("Post it again") { AppModel.go(Route.Post(job.trade)) }
    }) {
        Title(if (paid) "All done" else if (job.status == JobStatus.Cancelled) "This job was cancelled" else "This job ran out of time")
        if (job.status == JobStatus.Expired) Note("No one took it before the time was up. A higher price or a later day can help.")
        if (job.photo != null) RemotePhoto(job.photo, "Photo of the job", Modifier.fillMaxWidth().height(170.dp).clip(RoundedCornerShape(20.dp)))
        Note(job.description)
        if (fixer != null) PersonRow(fixer.id, fixer.name, fixer.photo, Catalog.trade(fixer.trade).name, Side.Client, canCall = paid)
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            InfoRow(if (job.visitOnly) "Visit fee" else "Price", job.price.naira)
            if (paid) InfoRow("Paid with", (job.payMethod ?: PayMethod.Cash).label)
            if (job.review != null) InfoRow("Your rating") { RatingLabel(job.review.stars.toDouble()) }
        }
        if (fixer != null) LinkButton("Report a problem", color = Brand.sub) { report(job, fixer) }
    }
}
