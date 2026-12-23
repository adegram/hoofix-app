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
import androidx.activity.compose.BackHandler
import androidx.compose.ui.text.input.KeyboardType

private class EditableService(name: String, price: Int) {
    var name by mutableStateOf(name)
    var price by mutableIntStateOf(price)
}

/** Three short steps to become a Fixer. The same steps open one at a time for editing later. */
@Composable
fun SetupScreen(part: SetupPart?) {
    val profile = AppModel.me?.fixer
    var step by rememberSaveable { mutableIntStateOf(when (part) { null -> 1; SetupPart.Prices -> 2; else -> 3 }) }
    var trade by rememberSaveable { mutableStateOf(profile?.trade ?: "electric") }
    var fee by rememberSaveable { mutableIntStateOf(profile?.visitFee ?: 3000) }
    var bio by rememberSaveable { mutableStateOf(profile?.bio.orEmpty()) }
    val services = remember { mutableStateListOf<EditableService>() }
    fun use(list: List<Service>) { services.clear(); services.addAll(list.map { EditableService(it.name, it.price) }) }
    remember { use(profile?.services?.ifEmpty { null } ?: Catalog.trade(trade).services); true }

    suspend fun save(vararg extra: Pair<String, Any?>) {
        val list = services.filter { it.name.trim().length > 1 }.map { mapOf("name" to it.name, "price" to it.price) }
        AppModel.me = Api.send<Me>("PUT", "fixer", "trade" to trade, "visitFee" to fee, "bio" to bio, "services" to list, *extra)
    }
    val back: () -> Unit = { if (part == null && step > 1) step-- else AppModel.back() }
    BackHandler(part == null && step > 1) { back() }
    val top = @Composable {
        TopBar(when (part) { null -> "Step $step of 3"; SetupPart.Prices -> "Prices and visit fee"; SetupPart.Work -> "Photos of your work"; SetupPart.Documents -> "ID and photo" }, back)
    }
    when (step) {
        1 -> Screen(top, footer = { MainButton("Continue") { if (AppModel.attempt { save() }) step = 2 } }) {
            Title("What do you do?")
            Note("Pick your main skill.")
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Catalog.trades.chunked(2).forEach { pair ->
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        pair.forEach { t ->
                            Column(
                                Modifier.weight(1f).heightIn(min = 92.dp).clip(RoundedCornerShape(18.dp)).background(if (trade == t.key) Brand.orange else Brand.surface).tap { if (trade != t.key) { trade = t.key; use(t.services) } }.padding(14.dp),
                                Arrangement.spacedBy(12.dp),
                            ) { LineIcon(t.icon, 26.dp, weight = 1.9f); Words(t.name, weight = FontWeight.SemiBold) }
                        }
                    }
                }
            }
        }
        2 -> Screen(top, footer = { MainButton(if (part == null) "Continue" else "Save") { if (AppModel.attempt { save() }) { if (part == null) step = 3 else AppModel.back() } } }) {
            Title(if (part == null) "Your profile" else "Your prices")
            Note("This is what clients see before they book you.")
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Words("Your visit fee", size = 15, weight = FontWeight.SemiBold)
                PriceStepper(fee, { fee = it }, label = "visit fee")
                Note("Only paid if you come and the client doesn’t go ahead.", size = 14)
            }
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Heading("Your usual prices")
                services.forEach { s ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        PlainInput(s.name, { s.name = it }, "Service name", Modifier.weight(1f), "What you do", 60, size = 16)
                        PlainInput(if (s.price == 0) "" else s.price.naira, { s.price = it.digits(7).toIntOrNull() ?: 0 }, "Price for ${s.name}", Modifier.width(112.dp), "₦0", 12, size = 16, weight = FontWeight.Bold, keyboard = KeyboardType.Number)
                        Box(Modifier.size(32.dp, 48.dp).tap("Remove ${s.name}") { services.remove(s) }, Alignment.Center) { LineIcon(Icon.Close, 20.dp, Brand.sub) }
                    }
                }
                if (services.size < 10) LinkButton("Add another") { services.add(EditableService("", 5000)) }
            }
            InputField("A line about you (optional)", bio, { bio = it }, hint = "8 years fixing homes around Yaba.", limit = 400, lines = 3)
        }
        else -> Photos(part, profile, top) { save(*it) }
    }
}

@Composable
private fun Photos(part: SetupPart?, profile: Me.Profile?, top: @Composable () -> Unit, save: suspend (Array<Pair<String, Any?>>) -> Unit) {
    val live = profile?.status == FixerStatus.Approved
    val work = profile?.work.orEmpty()
    var uploading by remember { mutableStateOf<PhotoKind?>(null) }
    val choose = rememberPhotoSource { kind, photo ->
        uploading = kind
        AppModel.attempt {
            val id = Api.upload(AppModel.device.readyToUpload(photo, kind), kind)
            when (kind) {
                PhotoKind.Id -> save(arrayOf("idFileId" to id))
                PhotoKind.Face -> save(arrayOf("faceId" to id))
                else -> AppModel.refreshMe()
            }
        }
        uploading = null
    }

    @Composable
    fun row(kind: PhotoKind, icon: Icon, title: String, detail: String, added: Boolean) = Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(if (added) Brand.greenLight else Brand.surface).clickable(uploading == null) { choose(kind) }.padding(16.dp),
        Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
    ) {
        Box(Modifier.size(48.dp).clip(RoundedCornerShape(14.dp)).background(Color.White), Alignment.Center) {
            if (kind == PhotoKind.Face && profile?.photo != null) RemotePhoto(profile.photo, null, Modifier.size(48.dp)) else LineIcon(if (added) Icon.Check else icon, 24.dp)
        }
        Column(Modifier.weight(1f)) {
            Words(title, size = 17, weight = FontWeight.Bold)
            Words(if (uploading == kind) "Adding your photo" else if (added) "Added. Tap to change" else detail, size = 15, weight = FontWeight.Normal, color = Brand.sub)
        }
        if (uploading == kind) androidx.compose.material3.CircularProgressIndicator(Modifier.size(24.dp), Brand.ink, 3.dp)
    }

    Screen(top, footer = {
        if (part == null || !live) MainButton("Send for checking", enabled = profile?.hasId == true && profile.photo != null && work.isNotEmpty() && uploading == null) {
            AppModel.attempt {
                AppModel.me = Api.send<Me>("POST", "fixer/submit")
                AppModel.switchTo(Side.Fixer)
                AppModel.goHome()
            }
        } else MainButton("Done", kind = ButtonKind.Soft) { AppModel.back() }
    }) {
        Title(if (part == SetupPart.Work) "Show off your work" else "Show clients they can trust you")
        Note(if (part == SetupPart.Work) "Clear, bright photos get more bookings. You can add up to 12." else if (live) "If you change your ID or photo, we’ll check your profile again before you can go online." else "We check every Fixer before their profile goes live.")
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (part != SetupPart.Work) {
                row(PhotoKind.Id, Icon.Id, "Your ID", "NIN, voter’s card or passport", profile?.hasId == true)
                row(PhotoKind.Face, Icon.User, "A clear photo of you", "So clients know who to expect", profile?.photo != null)
            }
            if (!(part == SetupPart.Documents && live)) row(PhotoKind.Work, Icon.Photo, if (part == SetupPart.Work && work.isNotEmpty()) "Add another photo" else "Photos of your work", "Three or more is best", work.isNotEmpty() && part != SetupPart.Work)
        }
        if (work.isNotEmpty() && part != SetupPart.Documents) Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            work.withIndex().chunked(3).forEach { line ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    line.forEach { (i, id) ->
                        Box(Modifier.weight(1f).aspectRatio(1f)) {
                            RemotePhoto(id, "Work photo ${i + 1}", Modifier.fillMaxSize().clip(RoundedCornerShape(16.dp)))
                            Box(Modifier.align(Alignment.TopEnd)) {
                                IconButton(Icon.Close, "Remove work photo ${i + 1}", 36.dp) {
                                    AppModel.question = Question("Remove this photo?", yes = "Remove", danger = true) { AppModel.attempt { Api.send<Done>("DELETE", "files/$id"); AppModel.refreshMe() } }
                                }
                            }
                        }
                    }
                    repeat(3 - line.size) { Spacer(Modifier.weight(1f)) }
                }
            }
        }
        if (part != SetupPart.Work) Note("Only the Hoofix team sees your ID. Clients see your photo and your work.", size = 14)
    }
}
