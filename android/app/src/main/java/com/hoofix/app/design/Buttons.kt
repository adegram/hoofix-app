package com.hoofix.app.design

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.hoofix.app.core.AppModel
import kotlinx.coroutines.launch

enum class ButtonKind(val background: Color, val text: Color) {
    Main(Brand.orange, Brand.ink), Soft(Brand.surface, Brand.ink), Dark(Brand.ink, Color.White), Plum(Brand.plumLight, Color.White)
}

/** The main button. It shows a spinner and ignores taps until its work is done, so a double tap can't send twice. */
@Composable
fun MainButton(title: String, modifier: Modifier = Modifier.fillMaxWidth(), kind: ButtonKind = ButtonKind.Main, small: Boolean = false, enabled: Boolean = true, action: suspend () -> Unit) {
    var working by remember { mutableStateOf(false) }
    Box(
        modifier.alpha(if (enabled) 1f else 0.45f).clip(RoundedCornerShape(16.dp)).background(kind.background)
            .clickable(enabled && !working, role = Role.Button) {
                working = true
                AppModel.scope.launch { try { action() } finally { working = false } }
            }
            .heightIn(min = if (small) 48.dp else 54.dp).padding(horizontal = 18.dp, vertical = 8.dp),
        contentAlignment = Alignment.Center,
    ) {
        Words(title, Modifier.alpha(if (working) 0f else 1f), if (small) 16 else 17, FontWeight.Bold, kind.text, TextAlign.Center)
        if (working) CircularProgressIndicator(Modifier.size(24.dp), kind.text, 3.dp)
    }
}

/** A square button with an icon. The label is read out by TalkBack. */
@Composable
fun IconButton(icon: Icon, label: String, size: Dp = 48.dp, background: Color = Brand.surface, color: Color = Brand.ink, action: suspend () -> Unit) {
    Box(
        Modifier.size(size).clip(RoundedCornerShape(if (size > 50.dp) 16.dp else 14.dp)).background(background).tap(label, action),
        contentAlignment = Alignment.Center,
    ) { LineIcon(icon, color = color) }
}

/** Underlined text that does something. */
@Composable
fun LinkButton(title: String, modifier: Modifier = Modifier.fillMaxWidth(), color: Color = Brand.ink, action: suspend () -> Unit) {
    Box(modifier.heightIn(min = 48.dp).clip(RoundedCornerShape(12.dp)).tap(action = action).padding(horizontal = 6.dp), contentAlignment = Alignment.Center) {
        androidx.compose.material3.Text(title, color = color, textAlign = TextAlign.Center, style = TextStyle(fontFamily = Onest, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, textDecoration = TextDecoration.Underline))
    }
}

/** One line in a settings-style list. */
@Composable
fun MenuRow(icon: Icon, title: String, note: String = "", danger: Boolean = false, action: suspend () -> Unit) {
    val color = if (danger) Brand.red else Brand.ink
    Row(Modifier.fillMaxWidth().underlined().tap(action = action).heightIn(min = 58.dp).padding(vertical = 14.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
        LineIcon(icon, color = color)
        Words(title, Modifier.weight(1f), 17, color = color)
        if (note.isNotEmpty()) Words(note, size = 15, color = Brand.sub)
        LineIcon(Icon.Next, 18.dp, Brand.sub)
    }
}

/** Makes anything tappable. */
fun Modifier.tap(label: String? = null, action: suspend () -> Unit): Modifier =
    clickable(role = Role.Button) { AppModel.scope.launch { action() } }.then(if (label != null) Modifier.semantics { contentDescription = label } else Modifier)

/** The thin line under a row. */
fun Modifier.underlined() = drawBehind { drawLine(Brand.line, Offset(0f, size.height), Offset(size.width, size.height), 1.dp.toPx()) }
