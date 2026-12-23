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
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.hoofix.app.R
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** The first screen for anyone who isn't signed in. */
@Composable
fun WelcomeScreen() = Column(Modifier.fillMaxSize().background(Brand.plum)) {
    LightStatusIcons()
    listOf(listOf("electric", "hair"), listOf("painter", "carpenter")).forEach { row ->
        Row(Modifier.weight(1f)) { row.forEach { RoomPicture(it, Modifier.weight(1f).fillMaxHeight()) } }
    }
    Column(Modifier.navigationBarsPadding().padding(24.dp), Arrangement.spacedBy(14.dp)) {
        Logo(color = Color.White)
        Title("Who can fix it? Someone near you.", size = 34, color = Color.White)
        Note("Skilled people for your home, your hair and everything in between.", color = Brand.pale)
        Column(Modifier.padding(top = 6.dp), Arrangement.spacedBy(10.dp)) {
            MainButton("Create an account") { AppModel.go(Route.Role) }
            MainButton("I already have an account", kind = ButtonKind.Plum) { AppModel.joinAs = Side.Client; AppModel.go(Route.Phone) }
        }
    }
}

/** One of the drawings of people at work. */
@Composable
fun RoomPicture(room: String, modifier: Modifier, alignment: Alignment = Alignment.BottomCenter) {
    val picture = when (room) {
        "ac" -> R.drawable.room_ac
        "carpenter" -> R.drawable.room_carpenter
        "hair" -> R.drawable.room_hair
        "painter" -> R.drawable.room_painter
        "plumber" -> R.drawable.room_plumber
        else -> R.drawable.room_electric
    }
    Image(painterResource(picture), null, modifier, alignment, ContentScale.Crop)
}

@Composable
fun RoleScreen() = Screen({ TopBar() }) {
    Title("How will you use Hoofix?")
    Note("You can switch between the two at any time.")
    Choice("plumber", "I need a fixer", "Join as a Client and book skilled people", Side.Client)
    Choice("carpenter", "I am a Fixer", "Join as a Fixer and get paid", Side.Fixer)
}

@Composable
private fun Choice(room: String, title: String, detail: String, side: Side) {
    val dark = side == Side.Fixer
    val color = if (dark) Color.White else Brand.ink
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(if (dark) Brand.plum else Brand.peach).tap { AppModel.joinAs = side; AppModel.go(Route.Phone) }) {
        RoomPicture(room, Modifier.fillMaxWidth().height(180.dp), Alignment.Center)
        Row(Modifier.padding(18.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Words(title, size = 21, weight = FontWeight.Bold, color = color)
                Words(detail, size = 15, weight = FontWeight.Normal, color = if (dark) Brand.pale else Brand.sub)
            }
            LineIcon(Icon.Next, color = color)
        }
    }
}

@Composable
fun PhoneScreen() {
    var phone by rememberSaveable { mutableStateOf("") }
    val ready = phone.digits(20).length >= 10
    suspend fun send() {
        if (ready) AppModel.attempt {
            val sent = Api.send<CodeSent>("POST", "auth/code", "phone" to phone)
            AppModel.go(Route.Code(sent.phone, sent.devCode.orEmpty()))
        }
    }
    Screen({ TopBar() }, footer = { MainButton("Send code", enabled = ready) { send() } }) {
        Title("What’s your phone number?")
        Note("We’ll text you a code to confirm it’s you.")
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.Bottom) {
            Box(Modifier.height(56.dp).clip(RoundedCornerShape(14.dp)).background(Brand.surface).padding(horizontal = 14.dp), Alignment.Center) { Words("+234", size = 17, weight = FontWeight.SemiBold) }
            InputField("Phone number", phone, { v -> phone = v.filter { it.isDigit() || it in "+ " } }, Modifier.weight(1f), "0801 555 0142", 18, keyboard = KeyboardType.Phone, contentType = ContentType.PhoneNumber, autoFocus = true, onDone = { AppModel.scope.launch { send() } })
        }
        Agreement()
    }
}

@Composable
private fun Agreement() {
    val look = TextLinkStyles(SpanStyle(Brand.ink, fontWeight = FontWeight.SemiBold, textDecoration = TextDecoration.Underline))
    fun link(path: String) = LinkAnnotation.Clickable(path, look) { AppModel.scope.launch { AppModel.device.showPage(Api.page(path)) } }
    val text = buildAnnotatedString {
        append("By continuing you agree to our ")
        withLink(link("terms")) { append("terms") }
        append(" and ")
        withLink(link("privacy")) { append("privacy policy") }
        append(".")
    }
    androidx.compose.material3.Text(text, color = Brand.sub, style = TextStyle(fontFamily = Onest, fontSize = 14.sp, lineHeight = 1.5.em))
}

@Composable
fun CodeScreen(phone: String, firstHint: String) {
    var code by remember { mutableStateOf("") }
    var hint by remember { mutableStateOf(firstHint) }
    var wait by remember { mutableIntStateOf(45) }
    var checking by remember { mutableStateOf(false) }
    LaunchedEffect(wait > 0) { while (wait > 0) { delay(1000); wait-- } }
    suspend fun check() {
        if (checking || code.length < 6) return
        checking = true
        AppModel.attempt { AppModel.signIn(Api.send<SignedIn>("POST", "auth/verify", "phone" to phone, "code" to code)) }
        checking = false
    }
    Screen({ TopBar() }, footer = { MainButton("Confirm", enabled = code.length == 6) { check() } }) {
        Title("Enter your code")
        Note("We sent 6 digits to $phone.")
        InputField("Code", code, { v -> val before = code; code = v.digits(6); if (code.length == 6 && before.length < 6) AppModel.scope.launch { check() } }, hint = "000000", limit = 40, size = 24, spacing = 6.sp, keyboard = KeyboardType.Number, contentType = ContentType.SmsOtpCode, autoFocus = true)
        if (hint.isNotEmpty()) Note("Demo: no text is sent. Your code is $hint.")
        if (wait > 0) Note("You can ask for a new code in $wait seconds.", size = 15)
        else LinkButton("Send a new code") {
            AppModel.attempt {
                hint = Api.send<CodeSent>("POST", "auth/code", "phone" to phone).devCode.orEmpty()
                wait = 45
                AppModel.say("We sent a new code.")
            }
        }
    }
}

/** Name and area. Shown once when joining, and again from the account page to change them. */
@Composable
fun DetailsScreen() {
    val me = AppModel.me ?: return
    val editing = rememberSaveable { me.name.isNotEmpty() }
    var name by rememberSaveable { mutableStateOf(me.name) }
    var area by rememberSaveable { mutableStateOf(me.area) }
    var spot by remember { mutableStateOf<Place?>(null) }
    val asFixer = AppModel.joinAs == Side.Fixer && !editing
    Screen({ TopBar(back = if (editing) AppModel::back else null) }, footer = {
        MainButton(if (editing) "Save" else if (asFixer) "Continue" else "Find a fixer", enabled = name.trim().length >= 2 && area.isNotEmpty()) {
            AppModel.attempt {
                val fresh = Api.send<Me>("PATCH", "me", "name" to name, "area" to area, "lat" to spot?.lat, "lng" to spot?.lng)
                if (editing) { AppModel.me = fresh; AppModel.back() } else {
                    AppModel.switchTo(Side.Client)
                    AppModel.me = fresh
                    AppModel.showOnly(if (asFixer) Route.Setup() else Route.Home)
                }
            }
        }
    }) {
        Title(if (editing) "Your details" else "Nice to meet you")
        Note(
            when {
                editing && me.fixer?.status == FixerStatus.Approved -> "If you change your name, we’ll need to check your Fixer profile again."
                asFixer -> "Use the name on your ID. Clients see it before they book you."
                else -> "Fixers see your first name when you send a job."
            },
        )
        InputField(if (asFixer) "Full name" else "Your name", name, { name = it }, hint = if (asFixer) "Tunde Bakare" else "Ada Eze", limit = 60, capitals = KeyboardCapitalization.Words, contentType = ContentType.PersonFullName)
        AreaField(if (asFixer) "Where do you work?" else "Where do you need help?", area) { area = it.name; spot = null }
        LinkButton("Use where I am now") {
            val here = AppModel.device.whereAmI()
            if (here == null) AppModel.say("We couldn’t get your location. Pick your area instead.") else { spot = here; area = Catalog.nearest(here).name }
        }
    }
}
