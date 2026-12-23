package com.hoofix.app.design

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.hoofix.app.R

object Brand {
    val ink = Color(0xFF1E1420)
    val sub = Color(0xFF665A67)
    val hint = Color(0xFF8D8391)
    val line = Color(0xFFE8E1E7)
    val surface = Color(0xFFF6F2F5)
    val muted = Color(0xFFD8CFD7)
    val orange = Color(0xFFFF6B2C)
    val peach = Color(0xFFFFE3D4)
    val plum = Color(0xFF3A1236)
    val plumLight = Color(0xFF55284F)
    val lilac = Color(0xFFCDB9CB)
    val pale = Color(0xFFE5D6E3)
    val green = Color(0xFF0B6E43)
    val greenLight = Color(0xFFDDF3E6)
    val red = Color(0xFFB3261E)
}

/** Reads a colour written as #FFE3D4. */
fun hexColor(text: String) = Color(0xFF000000 or text.drop(1).toLong(16))

val Onest = FontFamily(
    Font(R.font.onest_regular, FontWeight.Normal),
    Font(R.font.onest_medium, FontWeight.Medium),
    Font(R.font.onest_semibold, FontWeight.SemiBold),
    Font(R.font.onest_bold, FontWeight.Bold),
    Font(R.font.onest_heavy, FontWeight.ExtraBold),
)

@Composable
fun HoofixTheme(content: @Composable () -> Unit) {
    val colors = lightColorScheme(
        primary = Brand.ink, onPrimary = Color.White, secondary = Brand.orange, onSecondary = Brand.ink,
        background = Color.White, onBackground = Brand.ink, surface = Color.White, onSurface = Brand.ink, onSurfaceVariant = Brand.sub,
        surfaceContainer = Color.White, surfaceContainerLow = Color.White, surfaceContainerHigh = Color.White, secondaryContainer = Brand.peach, onSecondaryContainer = Brand.ink, error = Brand.red,
    )
    MaterialTheme(colorScheme = colors, content = content)
}

/** All words in the app go through here, so the typeface and spacing stay the same everywhere. */
@Composable
fun Words(
    text: String,
    modifier: Modifier = Modifier,
    size: Int = 16,
    weight: FontWeight = FontWeight.Medium,
    color: Color = Color.Unspecified,
    align: TextAlign? = null,
    maxLines: Int = Int.MAX_VALUE,
    lineHeight: TextUnit = 1.35.em,
    spacing: TextUnit = 0.sp,
) = Text(text, modifier, color, fontSize = size.sp, fontWeight = weight, fontFamily = Onest, textAlign = align, maxLines = maxLines, overflow = TextOverflow.Ellipsis, lineHeight = lineHeight, letterSpacing = spacing)

/** The large line at the top of a screen. */
@Composable
fun Title(text: String, modifier: Modifier = Modifier, size: Int = 30, color: Color = Color.Unspecified, align: TextAlign? = null) =
    Words(text, modifier.semantics { heading() }, size, FontWeight.ExtraBold, color, align, lineHeight = 1.15.em, spacing = (-0.025).em)

@Composable
fun Heading(text: String, modifier: Modifier = Modifier, size: Int = 19) = Words(text, modifier.semantics { heading() }, size, FontWeight.Bold)

/** Ordinary supporting text. */
@Composable
fun Note(text: String, modifier: Modifier = Modifier, size: Int = 16, color: Color = Brand.sub, align: TextAlign? = null) =
    Words(text, modifier, size, FontWeight.Normal, color, align, lineHeight = 1.5.em)
