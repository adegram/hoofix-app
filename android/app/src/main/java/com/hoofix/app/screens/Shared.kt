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


/** A Fixer in a list. Tapping opens their profile. */
@Composable
fun FixerRow(f: FixerCard) = Row(
    Modifier.fillMaxWidth().underlined().tap { AppModel.go(Route.Fixer(f.id)) }.padding(vertical = 14.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
) {
    Box {
        Avatar(f.name, f.photo, 62.dp)
        if (f.online) Box(Modifier.align(Alignment.BottomEnd).offset(3.dp, 3.dp).size(18.dp).clip(CircleShape).background(Color.White).padding(3.dp).clip(CircleShape).background(Brand.green))
    }
    Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) {
        Words(f.name, size = 17, weight = FontWeight.Bold, maxLines = 1)
        Words("${Catalog.trade(f.trade).name}, ${away(f.km)}", size = 15, weight = FontWeight.Normal, color = Brand.sub)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { RatingLabel(f.rating); Words("${f.jobsDone} ${if (f.jobsDone == 1) "job" else "jobs"}", size = 15, weight = FontWeight.Normal, color = Brand.sub) }
    }
    Column(horizontalAlignment = Alignment.End) {
        Words(f.visitFee.naira, size = 17, weight = FontWeight.Bold)
        Words("visit fee", size = 14, weight = FontWeight.Normal, color = Brand.sub)
    }
}

/** The other person on a job, with ways to reach them. [role] is the side of the job I am on. */
@Composable
fun PersonRow(id: String, name: String, photo: String?, detail: String, role: Side, canCall: Boolean = true) = Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
    Avatar(name, photo)
    Column(Modifier.weight(1f)) {
        Words(name, size = 17, weight = FontWeight.Bold)
        Words(detail, size = 15, weight = FontWeight.Normal, color = Brand.sub)
    }
    if (canCall) IconButton(Icon.Phone, "Call ${name.firstName}") { AppModel.call(id, name) }
    IconButton(Icon.Chat, "Message ${name.firstName}") { AppModel.openChat(id, role) }
}

/** The dark card for a job that's under way. */
@Composable
fun LiveCard(title: String, detail: String, action: () -> Unit) = Row(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Brand.plum).tap { action() }.padding(18.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
) {
    Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
        Words(title, size = 19, weight = FontWeight.Bold, color = Color.White)
        Words(detail, weight = FontWeight.Normal, color = Brand.pale, maxLines = 2)
    }
    LineIcon(Icon.Next, color = Color.White)
}

/** Switches between the Client and Fixer sides. */
@Composable
fun SwitchCard(title: String, detail: String, action: () -> Unit) = Row(
    Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Brand.orange).tap { action() }.padding(18.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
) {
    LineIcon(Icon.Swap, 26.dp)
    Column(Modifier.weight(1f)) { Words(title, size = 19, weight = FontWeight.Bold); Words(detail, size = 15) }
}

/** The part of the account page both sides share. */
@Composable
fun AccountLinks(phone: String, logOutNote: String = "") {
    MenuRow(Icon.User, "Your details") { AppModel.go(Route.Details) }
    MenuRow(Icon.Shield, "Safety and support") { AppModel.device.showPage(Api.page("support")) }
    MenuRow(Icon.Id, "Privacy and your data") { AppModel.go(Route.Privacy) }
    MenuRow(Icon.Close, "Log out") { AppModel.question = Question("Log out of Hoofix?", logOutNote, yes = "Log out") { AppModel.signOut() } }
    Words(phone, Modifier.padding(top = 16.dp), 14, FontWeight.Normal, Brand.sub)
}

/** Message list, for either side. */
@Composable
fun Inbox(side: Side) {
    val threads = rememberLoader<List<ChatThread>>("threads")
    KeepFresh(LiveEvent.Message::class) { threads.load() }
    val list = threads.value?.filter { it.role == side }
    Screen({ StatusSpace() }, refresh = { threads.load() }) {
        Title("Messages")
        if (list == null) Loading(threads.error) { threads.load() }
        else if (list.isEmpty()) EmptyState("No messages yet", if (side == Side.Client) "Open a Fixer’s profile to ask them something." else "When a client writes to you, it shows up here.")
        else Column {
            list.forEach { t ->
                Row(Modifier.fillMaxWidth().underlined().tap { AppModel.go(Route.Chat(t.id)) }.padding(vertical = 14.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                    Avatar(t.other.name, t.other.photo)
                    Column(Modifier.weight(1f), Arrangement.spacedBy(2.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Words(t.other.name, Modifier.weight(1f), 17, FontWeight.Bold, maxLines = 1)
                            Words(dateOf(t.at).let { if (it == "Today") clock(t.at) else it }, size = 14, weight = FontWeight.Normal, color = Brand.sub)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Words(t.last, Modifier.weight(1f), 15, if (t.unread > 0) FontWeight.Bold else FontWeight.Normal, if (t.unread > 0) Brand.ink else Brand.sub, maxLines = 1)
                            if (t.unread > 0) Box(Modifier.defaultMinSize(22.dp, 22.dp).clip(CircleShape).background(Brand.orange).padding(horizontal = 7.dp), Alignment.Center) { Words("${t.unread}", size = 13, weight = FontWeight.Bold) }
                        }
                    }
                }
            }
        }
    }
}
