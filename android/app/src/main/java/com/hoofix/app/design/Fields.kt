package com.hoofix.app.design

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hintText
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.hoofix.app.core.Catalog
import com.hoofix.app.core.digits
import com.hoofix.app.core.naira

@Composable
fun Modifier.inputBox(focused: Boolean = false) = fillMaxWidth().heightIn(min = 54.dp).clip(RoundedCornerShape(14.dp)).background(Color.White)
    .border(1.5.dp, if (focused) Brand.ink else Brand.line, RoundedCornerShape(14.dp)).padding(horizontal = 16.dp, vertical = 14.dp)

/** Text entry without a label above it. The label is still read out by TalkBack. */
@Composable
fun PlainInput(
    value: String, onChange: (String) -> Unit, label: String, modifier: Modifier = Modifier, hint: String = "", limit: Int = 200, lines: Int = 1, size: Int = 17,
    weight: FontWeight = FontWeight.Medium, spacing: TextUnit = 0.sp, keyboard: KeyboardType = KeyboardType.Text, capitals: KeyboardCapitalization = KeyboardCapitalization.Sentences,
    contentType: ContentType? = null, autoFocus: Boolean = false, onDone: (() -> Unit)? = null, box: @Composable (Boolean) -> Modifier = { Modifier.inputBox(it) },
) {
    val touch = remember { MutableInteractionSource() }
    val focused by touch.collectIsFocusedAsState()
    val focus = remember { FocusRequester() }
    if (autoFocus) LaunchedEffect(Unit) { focus.requestFocus() }
    BasicTextField(
        value, { if (it.length <= limit) onChange(it) else onChange(it.take(limit)) },
        modifier.focusRequester(focus).semantics { hintText = label; contentType?.let { this.contentType = it } },
        textStyle = TextStyle(Brand.ink, size.sp, weight, fontFamily = Onest, letterSpacing = spacing),
        singleLine = lines == 1, minLines = lines, maxLines = if (lines == 1) 1 else maxOf(lines, 8), interactionSource = touch, cursorBrush = SolidColor(Brand.ink),
        keyboardOptions = KeyboardOptions(capitals, keyboardType = keyboard, imeAction = if (lines > 1) ImeAction.Default else ImeAction.Done),
        keyboardActions = if (onDone != null) KeyboardActions { onDone() } else KeyboardActions.Default,
    ) { field ->
        Box(box(focused)) {
            if (value.isEmpty()) Words(hint, size = size, color = Brand.hint, maxLines = lines, spacing = spacing)
            field()
        }
    }
}

@Composable
fun InputField(
    label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier, hint: String = "", limit: Int = 200, lines: Int = 1, big: Boolean = false, size: Int = 17,
    spacing: TextUnit = 0.sp, keyboard: KeyboardType = KeyboardType.Text, capitals: KeyboardCapitalization = KeyboardCapitalization.Sentences, contentType: ContentType? = null, autoFocus: Boolean = false, onDone: (() -> Unit)? = null,
) = Column(modifier, Arrangement.spacedBy(8.dp)) {
    if (big) Heading(label) else Words(label, size = 15, weight = FontWeight.SemiBold)
    PlainInput(value, onChange, label, hint = hint, limit = limit, lines = lines, size = size, spacing = spacing, keyboard = keyboard, capitals = capitals, contentType = contentType, autoFocus = autoFocus, onDone = onDone)
}

@Composable
fun Chip(title: String, on: Boolean, pick: () -> Unit) {
    Box(
        Modifier.heightIn(min = 44.dp).clip(CircleShape).background(if (on) Brand.ink else Brand.surface).clickable(role = Role.Button, onClick = pick).semantics { selected = on }.padding(horizontal = 16.dp),
        contentAlignment = Alignment.Center,
    ) { Words(title, size = 15, weight = FontWeight.SemiBold, color = if (on) Color.White else Brand.ink, maxLines = 1) }
}

/** Price control: tap the figure to type, or use the buttons for ₦500 steps. */
@Composable
fun PriceStepper(value: Int, onChange: (Int) -> Unit, minimum: Int = 500, label: String = "price") {
    var typing by remember { mutableStateOf(false) }
    var typed by remember { mutableStateOf(TextFieldValue()) }
    val focus = LocalFocusManager.current
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Brand.surface).padding(12.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        IconButton(Icon.Minus, "Lower the $label", 54.dp, Color.White) { focus.clearFocus(); onChange(maxOf(minimum, value - 500)) }
        BasicTextField(
            if (typing) typed else TextFieldValue(value.naira),
            {
                if (typing) {
                    val digits = it.text.digits(7)
                    typed = if (digits == it.text) it else TextFieldValue(digits, TextRange(digits.length))
                    digits.toIntOrNull()?.takeIf { n -> n > 0 }?.let(onChange)
                }
            },
            Modifier.weight(1f).semantics { hintText = "The $label in naira" }.onFocusChanged {
                if (it.isFocused && !typing) { val now = value.toString(); typed = TextFieldValue(now, TextRange(0, now.length)) }
                if (!it.isFocused && typing) onChange(maxOf(minimum, value))
                typing = it.isFocused
            },
            textStyle = TextStyle(Brand.ink, 32.sp, FontWeight.ExtraBold, fontFamily = Onest, textAlign = TextAlign.Center), singleLine = true, cursorBrush = SolidColor(Brand.ink),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done), keyboardActions = KeyboardActions { focus.clearFocus() },
        )
        IconButton(Icon.Plus, "Raise the $label", 54.dp, Color.White) { focus.clearFocus(); onChange(value + 500) }
    }
}

/** Looks like a field, opens the list of areas. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AreaField(label: String, area: String, hint: String = "Pick your area", onPick: (Catalog.Area) -> Unit) {
    var open by remember { mutableStateOf(false) }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Words(label, size = 15, weight = FontWeight.SemiBold)
        Row(Modifier.clip(RoundedCornerShape(14.dp)).clickable(role = Role.Button) { open = true }.semantics(mergeDescendants = true) { contentDescription = "$label ${area.ifEmpty { hint }}" }.inputBox(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            LineIcon(Icon.Pin, color = Brand.orange)
            Words(area.ifEmpty { hint }, Modifier.weight(1f), 17, color = if (area.isEmpty()) Brand.hint else Brand.ink)
            LineIcon(Icon.Next, 18.dp, Brand.sub)
        }
    }
    if (open) ModalBottomSheet({ open = false }, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = Color.White) {
        var search by remember { mutableStateOf("") }
        val list = Catalog.areas.filter { it.name.contains(search.trim(), ignoreCase = true) }
        Column(Modifier.padding(horizontal = 20.dp), Arrangement.spacedBy(12.dp)) {
            Heading("Pick your area")
            PlainInput(search, { search = it }, "Search areas", hint = "Search areas")
            LazyColumn(Modifier.weight(1f, fill = false)) {
                items(list, { it.name }) { a ->
                    Row(Modifier.fillMaxWidth().underlined().clickable(role = Role.Button) { onPick(a); open = false }.heightIn(min = 56.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) { LineIcon(Icon.Pin); Words(a.name, size = 17) }
                }
                if (list.isEmpty()) item { Note("We’re not there yet. Pick the closest area for now.", Modifier.padding(vertical = 16.dp)) }
            }
        }
    }
}
