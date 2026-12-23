package com.hoofix.app.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.android.gms.maps.model.LatLngBounds
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.MarkerComposable
import com.google.maps.android.compose.rememberCameraPositionState
import com.google.maps.android.compose.rememberUpdatedMarkerState
import com.hoofix.app.BuildConfig
import com.hoofix.app.core.Place
import com.hoofix.app.core.kmTo
import com.hoofix.app.design.Brand
import com.hoofix.app.design.Icon
import com.hoofix.app.design.LineIcon
import com.hoofix.app.design.Nut
import kotlin.math.max

/** Where the job is, and where the Fixer is while they're on the way. */
@Composable
fun JobMap(to: Place, from: Place?, label: String, height: Dp) = Box(Modifier.fillMaxWidth().height(height).clearAndSetSemantics { contentDescription = label }) {
    // Google's map only works with a key, so builds without one show a simple drawing.
    if (BuildConfig.HAS_MAPS_KEY) RealMap(to, from) else DrawnMap(to, from)
}

@Composable
private fun RealMap(to: Place, from: Place?) {
    val home = LatLng(to.lat, to.lng)
    val fixer = from?.let { LatLng(it.lat, it.lng) }
    val camera = rememberCameraPositionState { position = CameraPosition.fromLatLngZoom(home, 14f) }
    LaunchedEffect(home, fixer) {
        // Keep both people in view. The map refuses this until it has been drawn once.
        if (fixer != null) runCatching { camera.animate(CameraUpdateFactory.newLatLngBounds(LatLngBounds.builder().include(home).include(fixer).build(), 160)) }
    }
    GoogleMap(Modifier.fillMaxSize(), cameraPositionState = camera, uiSettings = MapUiSettings(zoomControlsEnabled = false, mapToolbarEnabled = false, tiltGesturesEnabled = false, rotationGesturesEnabled = false)) {
        MarkerComposable(state = rememberUpdatedMarkerState(home)) { Box(Modifier.background(Brand.plum, CircleShape).padding(8.dp)) { LineIcon(Icon.Home, 20.dp, Color.White) } }
        if (fixer != null) MarkerComposable(state = rememberUpdatedMarkerState(fixer)) { Box(Modifier.background(Brand.orange, CircleShape).border(3.dp, Color.White, CircleShape).padding(9.dp)) { Nut(20.dp, Brand.ink) } }
    }
}

private val corners = listOf(Offset(83f, 98f), Offset(220f, 112f), Offset(228f, 217f), Offset(312f, 224f))

/** A simple picture of the trip. It shows how close they are, not which street. */
@Composable
private fun DrawnMap(to: Place, from: Place?) {
    fun shape(d: String): Path = PathParser().parsePathString(d).toPath()
    val park = remember { shape("M250-10h150v110H270z") }
    val water = remember { shape("M-10 230c60-20 110 10 160 90H-10z") }
    val wide = remember { shape("M-10 90 400 130M70-10 110 310M210-10 230 310M-10 200 400 230M320-10 310 310") }
    val narrow = remember { shape("M-10 145 400 180M150-10 165 310M270 90l5 220M-10 40l230 10") }
    val route = remember { shape("M83 98 220 112 228 217 312 224") }
    val pin = remember { shape("M0 0c-16-17-22-26-22-36a22 22 0 1 1 44 0c0 10-6 19-22 36z") }
    val house = remember { shape("M-10-35l10-9 10 9v11h-20z") }
    val nut = remember { shape("M-4-7h8l5 7-5 7h-8l-5-7z") }
    Canvas(Modifier.fillMaxSize().clipToBounds().background(Color(0xFFEFEAEE))) {
        val fill = max(size.width / 390f, size.height / 300f)
        withTransform({ translate((size.width - 390 * fill) / 2, (size.height - 300 * fill) / 2); scale(fill, fill, Offset.Zero) }) {
            drawPath(park, Color(0xFFCFE5C8))
            drawPath(water, Color(0xFFBBDDEA))
            drawPath(wide, Color.White, style = Stroke(16f, cap = StrokeCap.Round))
            drawPath(narrow, Color.White, style = Stroke(8f, cap = StrokeCap.Round))
            if (from != null) drawPath(route, Brand.plum, style = Stroke(7f, cap = StrokeCap.Round, join = StrokeJoin.Round))
            withTransform({ translate(corners[3].x, corners[3].y) }) { drawPath(pin, Brand.plum); drawPath(house, Color.White) }
            if (from != null) {
                val done = (1 - from.kmTo(to) / 3).coerceIn(0.0, 1.0).toFloat() * 3
                val leg = done.toInt().coerceAtMost(2)
                val at = corners[leg] + (corners[leg + 1] - corners[leg]) * (done - leg)
                drawCircle(Brand.orange.copy(alpha = 0.22f), 30f, at)
                drawCircle(Color.White, 20f, at)
                drawCircle(Brand.orange, 16f, at)
                withTransform({ translate(at.x, at.y) }) { drawPath(nut, Brand.ink) }
            }
        }
    }
}
