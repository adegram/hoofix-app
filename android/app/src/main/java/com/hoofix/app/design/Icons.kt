package com.hoofix.app.design

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** Hoofix's own line icons, drawn on a 24 by 24 grid. */
enum class Icon(val path: String) {
    Back("M15 5l-7 7 7 7"),
    Next("M9 5l7 7-7 7"),
    Phone("M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"),
    Chat("M4 5h16v11H10l-5 4v-4H4z"),
    Search("M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.5 16.5 21 21"),
    Pin("M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"),
    Shield("M12 3l8 3v6c0 5-3.5 7.8-8 9-4.5-1.2-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5"),
    Home("M4 11l8-7 8 7v9h-5v-6H9v6H4z"),
    Jobs("M3 8h18v12H3zM8 8V5h8v3M3 13h18"),
    Wallet("M3 6h15v3M3 6v13h18V9H3M16 14h2"),
    User("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"),
    Plus("M12 5v14M5 12h14"),
    Minus("M5 12h14"),
    Close("M6 6l12 12M18 6 6 18"),
    Check("M5 12.5l4.5 4.5L19 7"),
    Camera("M3 8h4l2-3h6l2 3h4v11H3zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"),
    Send("M4 12 20 4l-5 16-3-7z"),
    Swap("M4 8h14l-4-4M20 16H6l4 4"),
    Id("M3 5h18v14H3zM8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16c.5-2 5.5-2 6 0M14.5 9.5h3.5M14.5 13h3.5"),
    Flag("M5 21V4M5 4h12l-2.5 4L17 12H5"),
    Photo("M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.5 9.5h.01"),
    Trash("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"),
}

@Composable
fun LineIcon(icon: Icon, size: Dp = 22.dp, color: Color = Brand.ink, weight: Float = 2f, modifier: Modifier = Modifier) = LineIcon(icon.path, size, color, weight, modifier)

@Composable
fun LineIcon(path: String, size: Dp = 22.dp, color: Color = Brand.ink, weight: Float = 2f, modifier: Modifier = Modifier) {
    val drawn = remember(path) { PathParser().parsePathString(path).toPath() }
    Canvas(modifier.size(size)) { scale(this.size.width / 24f, Offset.Zero) { drawPath(drawn, color, style = Stroke(weight, cap = StrokeCap.Round, join = StrokeJoin.Round)) } }
}

@Composable
private fun SolidIcon(path: String, size: Dp, color: Color, modifier: Modifier = Modifier) {
    val drawn = remember(path) { PathParser().parsePathString(path).toPath().apply { fillType = PathFillType.EvenOdd } }
    Canvas(modifier.size(size)) { scale(this.size.width / 24f, Offset.Zero) { drawPath(drawn, color) } }
}

@Composable
fun Star(size: Dp = 15.dp, color: Color = Brand.orange, modifier: Modifier = Modifier) =
    SolidIcon("M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7-6-3.3-6 3.3 1.3-6.7-5-4.7 6.8-.8z", size, color, modifier)

/** The hexagon nut from the logo. */
@Composable
fun Nut(size: Dp = 24.dp, color: Color = Brand.orange, modifier: Modifier = Modifier) =
    SolidIcon("M7.2 1.8h9.6L22.5 12l-5.7 10.2H7.2L1.5 12zM12 6.8a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4z", size, color, modifier)

@Composable
fun Logo(size: Int = 34, color: Color = Brand.ink) {
    val nut = with(LocalDensity.current) { (size * 0.62f * fontScale).dp }
    Row(Modifier.clearAndSetSemantics { contentDescription = "Hoofix" }, verticalAlignment = Alignment.CenterVertically) {
        Words("h", size = size, weight = FontWeight.ExtraBold, color = color)
        Row(Modifier.padding(start = (size * 0.05f).dp, end = (size * 0.05f).dp, top = (size * 0.18f).dp)) { Nut(nut); Nut(nut) }
        Words("fix", size = size, weight = FontWeight.ExtraBold, color = color)
    }
}
