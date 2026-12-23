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
import androidx.compose.ui.unit.em
import com.hoofix.app.core.*
import com.hoofix.app.design.*
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun ClientHome(me: Me) {
    var search by rememberSaveable { mutableStateOf("") }
    val term = search.trim()
    val jobs = rememberLoader<List<Job>>("jobs")
    val fixers = rememberLoader<List<FixerCard>>("fixers")
    KeepFresh(LiveEvent.JobChanged::class) { jobs.load() }
    LaunchedEffect(term) { // wait for a pause in typing before asking the server
        if (term.isNotEmpty()) delay(250)
        fixers.load(mapOf("q" to term))
    }
    Screen({ StatusSpace() }, refresh = { coroutineScope { launch { jobs.load() }; fixers.load(mapOf("q" to term)) } }) {
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            Row(Modifier.heightIn(min = 48.dp).tap("Your area, ${me.area}. Change") { AppModel.go(Route.Details) }, Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { LineIcon(Icon.Pin, 20.dp, Brand.orange); Words(me.area, weight = FontWeight.SemiBold) }
            Logo(24)
        }
        Title("What needs fixing, ${me.name.firstName}?")
        Row(Modifier.fillMaxWidth().height(56.dp).clip(RoundedCornerShape(16.dp)).background(Brand.surface).padding(start = 16.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            LineIcon(Icon.Search, color = Brand.sub)
            PlainInput(search, { search = it }, "Search for a skill or a name", Modifier.weight(1f).padding(horizontal = 12.dp), "Search a skill or a name", limit = 60, box = { Modifier.fillMaxWidth().padding(vertical = 14.dp) })
            if (search.isNotEmpty()) IconButton(Icon.Close, "Clear search", 48.dp, Color.Transparent) { search = "" }
        }
        if (search.isEmpty()) {
            jobs.value.orEmpty().filter { it.status.isLive }.take(2).forEach { LiveCard(it.clientLine, it.description) { AppModel.go(Route.ClientJob(it.id)) } }
            Trades()
            PostCard()
        }
        Column {
            Heading(if (term.isEmpty()) "Fixers near you" else "Results")
            val list = fixers.value
            if (list == null) Loading(fixers.error) { fixers.load(mapOf("q" to term)) }
            else if (list.isEmpty()) Note(if (term.isEmpty()) "No Fixers in your area yet. Post a job and we’ll tell them as they join." else "No Fixer matches that yet. Try another skill, or post a job and let them come to you.", Modifier.padding(vertical = 16.dp))
            else (if (term.isEmpty()) list.take(8) else list).forEach { FixerRow(it) }
        }
    }
}

@Composable
private fun Trades() = Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
    Catalog.trades.chunked(4).forEach { line ->
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            line.forEach { t ->
                Column(Modifier.weight(1f).tap(t.plural) { AppModel.go(Route.FixerList(t.key)) }, Arrangement.spacedBy(7.dp), Alignment.CenterHorizontally) {
                    Box(Modifier.fillMaxWidth().height(66.dp).clip(RoundedCornerShape(18.dp)).background(hexColor(t.tint)), Alignment.Center) { LineIcon(t.icon, 28.dp, weight = 1.9f) }
                    Words(t.short, size = 13, weight = FontWeight.SemiBold, maxLines = 1)
                }
            }
        }
    }
}

@Composable
private fun PostCard() = Box(Modifier.fillMaxWidth().heightIn(min = 128.dp).clip(RoundedCornerShape(22.dp)).background(Brand.plum).tap("Post a job, name your price") { AppModel.go(Route.Post("electric")) }) {
    Column(Modifier.align(Alignment.CenterStart).padding(end = 128.dp).padding(18.dp), Arrangement.spacedBy(6.dp)) {
        Words("Post a job, name your price", size = 21, weight = FontWeight.Bold, color = Color.White, lineHeight = 1.15.em)
        Words("Fixers accept it or send you their own.", size = 15, weight = FontWeight.Normal, color = Brand.pale)
    }
    Box(Modifier.matchParentSize(), Alignment.CenterEnd) { RoomPicture("electric", Modifier.width(128.dp).fillMaxHeight()) }
}

@Composable
fun ClientJobs() {
    val jobs = rememberLoader<List<Job>>("jobs")
    KeepFresh(LiveEvent.JobChanged::class) { jobs.load() }
    Screen({ StatusSpace() }, refresh = { jobs.load() }) {
        Title("Your jobs")
        val list = jobs.value
        if (list == null) Loading(jobs.error) { jobs.load() } else {
            if (list.isEmpty()) EmptyState("Nothing booked yet", "Post a job and see who’s free near you.") { MainButton("Post a job") { AppModel.go(Route.Post("electric")) } }
            list.filter { it.status.isLive }.forEach { LiveCard(it.clientLine, it.description) { AppModel.go(Route.ClientJob(it.id)) } }
            val past = list.filter { !it.status.isLive }
            if (past.isNotEmpty()) Column { Heading("Past jobs"); past.forEach { PastJob(it) } }
        }
    }
}

@Composable
private fun PastJob(job: Job) = Row(Modifier.fillMaxWidth().underlined().tap { AppModel.go(Route.ClientJob(job.id)) }.padding(vertical = 14.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
    val trade = Catalog.trade(job.trade)
    if (job.fixer != null) Avatar(job.fixer.name, job.fixer.photo, 52.dp) else Box(Modifier.size(52.dp).clip(RoundedCornerShape(15.dp)).background(hexColor(trade.tint)), Alignment.Center) { LineIcon(trade.icon) }
    Column(Modifier.weight(1f)) {
        Words(job.description, size = 17, weight = FontWeight.Bold, maxLines = 1)
        Words(if (job.status == JobStatus.Paid) "${job.fixer?.name.orEmpty()}, ${job.paidAt?.let(::dateOf).orEmpty()}" else job.clientLine, size = 15, weight = FontWeight.Normal, color = Brand.sub)
    }
    if (job.status == JobStatus.Paid) Words(job.price.naira, weight = FontWeight.Bold)
}

@Composable
fun ClientAccount(me: Me) = Screen({ StatusSpace() }) {
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
        Avatar(me.name, size = 76.dp)
        Column { Title(me.name, size = 25); Words("Client, ${me.area}", weight = FontWeight.Normal, color = Brand.sub) }
    }
    SwitchCard(if (me.isFixer) "Switch to Fixer" else "Become a Fixer", "Good with your hands? Get paid for it.") { if (me.isFixer) AppModel.switchTo(Side.Fixer) else AppModel.go(Route.Setup()) }
    Column { AccountLinks(me.phone) }
}

/** Everyone nearby with one skill. */
@Composable
fun FixerListScreen(trade: Catalog.Trade) {
    var sort by rememberSaveable { mutableStateOf("near") }
    val fixers = rememberLoader<List<FixerCard>>("fixers?trade=${trade.key}", "fixers")
    suspend fun load() = fixers.load(mapOf("trade" to trade.key, "sort" to sort))
    LaunchedEffect(sort) { load() }
    Screen({ TopBar("${trade.plural} near you") }, refresh = ::load) {
        Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) { listOf("near" to "Nearest", "top" to "Top rated", "low" to "Lowest visit fee").forEach { (key, name) -> Chip(name, sort == key) { sort = key } } }
        val list = fixers.value
        if (list == null) Loading(fixers.error, ::load)
        else if (list.isEmpty()) Note("No ${trade.plural} near you yet. Post the job and we’ll tell them as they join.")
        else Column { list.forEach { FixerRow(it) } }
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Brand.peach).padding(18.dp), Arrangement.spacedBy(12.dp)) {
            Heading("Not sure who to pick?")
            Note("Describe the job once and let Fixers send you prices.")
            MainButton("Post a job") { AppModel.go(Route.Post(trade.key)) }
        }
    }
}

@Composable
fun FixerScreen(id: String) {
    val page = rememberLoader<FixerPage>("fixers/$id")
    KeepFresh { page.load() }
    val f = page.value ?: return LoadingScreen(page.error) { page.load() }
    val name = f.name.firstName
    Screen({ TopBar { IconButton(Icon.Flag, "Report or block") { AppModel.go(Route.Report(f.id, f.name)) } } }, footer = {
        IconButton(Icon.Phone, "Call $name", 54.dp) { AppModel.call(f.id, f.name) }
        IconButton(Icon.Chat, "Message $name", 54.dp) { AppModel.openChat(f.id, Side.Client) }
        MainButton("Book $name", Modifier.weight(1f)) { AppModel.go(Route.Post(f.trade, f.id, f.name)) }
    }) {
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Avatar(f.name, f.photo, 92.dp)
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Title(f.name, size = 25)
                Words("${Catalog.trade(f.trade).name}, ${away(f.km)}", weight = FontWeight.Normal, color = Brand.sub)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) { LineIcon(Icon.Shield, 18.dp, Brand.green); Words("ID checked", size = 15, weight = FontWeight.SemiBold, color = Brand.green) }
            }
        }
        val near = minutes(f.km)
        Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Brand.surface).padding(vertical = 14.dp)) {
            Stat(stars(f.rating), if (f.ratingCount == 0) "no ratings yet" else "${f.ratingCount} ${if (f.ratingCount == 1) "rating" else "ratings"}", star = true)
            Stat("${f.jobsDone}", if (f.jobsDone == 1) "job done" else "jobs done")
            Stat(if (!f.online) "Offline" else if (near != null) "$near min" else "Online", if (!f.online) "can book ahead" else if (near != null) "to reach you" else "right now")
        }
        if (f.bio.isNotEmpty()) Note(f.bio)
        if (f.work.isNotEmpty()) Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Heading("Their work")
            Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(10.dp)) { f.work.forEachIndexed { i, photo -> RemotePhoto(photo, "Work photo ${i + 1}", Modifier.size(150.dp).clip(RoundedCornerShape(18.dp))) } }
        }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Heading("Usual prices")
            f.services.forEach { InfoRow(it.name, "from ${it.price.naira}") }
            InfoRow("Visit fee", f.visitFee.naira)
            Note("The visit fee is only due if they come and you don’t go ahead with the job.", size = 14)
        }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Heading("What clients say")
            if (f.reviews.isEmpty()) Note("$name is new here. Be the first to book and leave a review.")
            f.reviews.forEach { r ->
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Brand.surface).padding(16.dp), Arrangement.spacedBy(4.dp)) {
                    Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) { Words(r.by, weight = FontWeight.Bold); RatingLabel(r.stars.toDouble()) }
                    if (r.comment.isNotEmpty()) Note(r.comment, color = Brand.ink)
                    if (r.tags.isNotEmpty()) Note(r.tags.joinToString(", "), size = 14)
                }
            }
        }
    }
}

@Composable
private fun RowScope.Stat(value: String, label: String, star: Boolean = false) = Column(Modifier.weight(1f).semantics(mergeDescendants = true) {}, horizontalAlignment = Alignment.CenterHorizontally) {
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) { if (star) Star(17.dp); Words(value, size = 19, weight = FontWeight.Bold) }
    Words(label, size = 14, weight = FontWeight.Normal, color = Brand.sub, align = TextAlign.Center)
}

/** Describe a job and name a price, for everyone nearby or for one Fixer. */
@Composable
fun PostJobScreen(route: Route.Post) {
    val me = AppModel.me ?: return
    var trade by rememberSaveable { mutableStateOf(route.trade) }
    var text by rememberSaveable { mutableStateOf("") }
    var photo by rememberSaveable { mutableStateOf<String?>(null) }
    var whenKey by rememberSaveable { mutableStateOf("now") }
    var area by rememberSaveable { mutableStateOf(me.area) }
    var address by rememberSaveable { mutableStateOf("") }
    var spot by remember { mutableStateOf<Place?>(null) }
    var price by rememberSaveable { mutableIntStateOf(Catalog.trade(route.trade).base) }
    var uploading by remember { mutableStateOf(false) }
    val choose = rememberPhotoSource { kind, file ->
        uploading = true
        AppModel.attempt { photo = Api.upload(AppModel.device.readyToUpload(file, kind), kind) }
        uploading = false
    }
    val skill = Catalog.trade(trade)
    val missing = if (text.trim().length < 5) "Say what the job is" else if (address.trim().length < 4) "Add the address" else null
    Screen({ TopBar(route.fixerName?.let { "Book $it" } ?: "Post a job") }, spacing = 24.dp, footer = {
        MainButton(missing ?: route.fixerName?.let { "Send to ${it.firstName}" } ?: "Get offers", enabled = missing == null && !uploading) {
            AppModel.attempt {
                // Best guess first: where they are, then their saved spot, then the middle of the area.
                val saved = if (me.area == area && me.lat != null && me.lng != null) Place(me.lat, me.lng) else null
                val place = spot ?: saved ?: Catalog.areas.firstOrNull { it.name == area }?.place
                val job = Api.send<Job>("POST", "jobs", "trade" to trade, "description" to text, "price" to price, "when" to whenKey, "area" to area, "address" to address, "lat" to place?.lat, "lng" to place?.lng, "photoId" to photo, "fixerId" to route.fixerId)
                AppModel.showOnly(Route.ClientJob(job.id))
                AppModel.scope.launch { AppModel.device.askForNotifications() }
            }
        }
    }) {
        if (route.fixerId == null) Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Heading("Who do you need?")
            Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) { Catalog.trades.forEach { t -> Chip(t.name, trade == t.key) { trade = t.key; price = t.base } } }
        }
        InputField("What’s the job?", text, { text = it }, hint = skill.hint, limit = 600, lines = 3, big = true)
        if (photo != null) Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
            RemotePhoto(photo!!, "Your photo of the job", Modifier.size(84.dp).clip(RoundedCornerShape(16.dp)))
            MainButton("Remove photo", Modifier.weight(1f), ButtonKind.Soft, small = true) { photo = null }
        } else Row(Modifier.fillMaxWidth().heightIn(min = 54.dp).clip(RoundedCornerShape(16.dp)).background(Brand.surface).clickable(!uploading) { choose(PhotoKind.Job) }, Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally), Alignment.CenterVertically) {
            LineIcon(Icon.Camera)
            Words(if (uploading) "Adding your photo" else "Add a photo", weight = FontWeight.SemiBold)
        }
        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Heading("Where?")
            AreaField("Area", area, "Pick an area") { area = it.name; spot = null }
            InputField("Street and house number", address, { address = it }, hint = "12 Herbert Macaulay Way")
            Note("Only the Fixer you choose sees this.", size = 14)
            LinkButton("Use where I am now") {
                val here = AppModel.device.whereAmI()
                if (here == null) AppModel.say("We couldn’t get your location. Pick your area instead.") else {
                    spot = here
                    area = Catalog.nearest(here).name
                    AppModel.say("Got it. Add your street and house number too.")
                }
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Heading("When?")
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { whens.forEach { (key, name) -> Chip(name, whenKey == key) { whenKey = key } } }
        }
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Heading("Your price")
            PriceStepper(price, { price = it })
            Note("${skill.plural} usually charge from ${skill.lowestPrice.naira}.", size = 15)
        }
    }
}
