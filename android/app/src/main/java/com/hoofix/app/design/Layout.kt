package com.hoofix.app.design

import android.view.Window
import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat
import coil3.compose.AsyncImage
import com.hoofix.app.core.Api
import com.hoofix.app.core.AppModel
import com.hoofix.app.core.stars
import kotlinx.coroutines.launch
import java.util.WeakHashMap

/** The bar at the top of most screens. */
@Composable
fun TopBar(title: String = "", back: (() -> Unit)? = AppModel::back, dark: Boolean = false, trailing: @Composable RowScope.() -> Unit = {}) {
    Row(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 12.dp, vertical = 6.dp).heightIn(min = 48.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        if (back != null) IconButton(Icon.Back, "Go back", background = Color.Transparent, color = if (dark) Color.White else Brand.ink) { back() }
        Heading(title, Modifier.weight(1f).padding(start = if (back == null) 8.dp else 0.dp), 18)
        trailing()
    }
}

/** The shape most screens share: a bar, scrolling content, and an optional row of buttons fixed at the bottom. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Screen(
    top: (@Composable () -> Unit)? = null, spacing: Dp = 20.dp, padding: PaddingValues = PaddingValues(start = 20.dp, top = 12.dp, end = 20.dp, bottom = 28.dp),
    refresh: (suspend () -> Unit)? = null, footer: (@Composable RowScope.() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit,
) {
    val bottom = WindowInsets.ime.union(WindowInsets.navigationBars)
    Column(Modifier.fillMaxSize().background(Color.White).then(if (footer == null) Modifier.windowInsetsPadding(WindowInsets.ime) else Modifier)) {
        top?.invoke()
        val body = @Composable {
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).then(if (footer == null) Modifier.windowInsetsPadding(WindowInsets.navigationBars) else Modifier).padding(padding), Arrangement.spacedBy(spacing), content = content)
        }
        Box(Modifier.weight(1f)) {
            if (refresh == null) body() else {
                var pulling by remember { mutableStateOf(false) }
                PullToRefreshBox(pulling, { pulling = true; AppModel.scope.launch { try { refresh() } finally { pulling = false } } }) { body() }
            }
        }
        if (footer != null) Footer(Modifier.windowInsetsPadding(bottom), footer)
    }
}

@Composable
fun Footer(modifier: Modifier = Modifier, content: @Composable RowScope.() -> Unit) = Row(
    Modifier.fillMaxWidth().background(Color.White).drawBehind { drawLine(Brand.line, Offset.Zero, Offset(size.width, 0f), 1.dp.toPx()) }.then(modifier).padding(horizontal = 20.dp, vertical = 12.dp),
    Arrangement.spacedBy(10.dp), Alignment.CenterVertically, content,
)

/** Space for the clock and battery on screens without a bar. */
@Composable
fun StatusSpace(color: Color = Color.White) = Box(Modifier.fillMaxWidth().background(color).statusBarsPadding())

/** How many dark screens each window is showing. One can appear before the last has gone. */
private val darkScreens = WeakHashMap<Window, Int>()

/** White clock and battery icons while a dark screen is showing. */
@Composable
fun LightStatusIcons() {
    val window = LocalActivity.current?.window ?: return
    DisposableEffect(window) {
        fun count(by: Int) {
            val now = (darkScreens[window] ?: 0) + by
            darkScreens[window] = now
            WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = now == 0
        }
        count(1)
        onDispose { count(-1) }
    }
}

/** First load, or a load that failed. */
@Composable
fun Loading(error: String? = null, retry: suspend () -> Unit = {}) {
    Column(Modifier.fillMaxWidth().heightIn(min = 240.dp).padding(40.dp), Arrangement.spacedBy(16.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        if (error != null) {
            Note(error, align = TextAlign.Center)
            MainButton("Try again", Modifier, ButtonKind.Soft, small = true, action = retry)
        } else CircularProgressIndicator(color = Brand.orange)
    }
}

/** A whole screen that is still loading. */
@Composable
fun LoadingScreen(error: String?, back: (() -> Unit)? = AppModel::back, retry: suspend () -> Unit) = Screen({ TopBar(back = back) }) { Loading(error, retry) }

@Composable
fun EmptyState(title: String, text: String, extra: @Composable () -> Unit = {}) {
    Column(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 40.dp), Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally) {
        Heading(title)
        Note(text, align = TextAlign.Center)
        Box(Modifier.padding(top = 8.dp)) { extra() }
    }
}

/** A name on the left, a value on the right. */
@Composable
fun InfoRow(label: String, value: String) = InfoRow(label) { Words(value, weight = FontWeight.SemiBold, align = TextAlign.End) }

@Composable
fun InfoRow(label: String, value: @Composable () -> Unit) = Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, Arrangement.spacedBy(16.dp)) {
    Words(label, Modifier.weight(1f), weight = FontWeight.Normal, color = Brand.sub)
    value()
}

@Composable
fun RatingLabel(value: Double?) = Row(Modifier.clearAndSetSemantics { contentDescription = if (value == null) "New" else "Rated ${stars(value)}" }, Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
    Star(color = if (value == null) Brand.muted else Brand.orange)
    Words(stars(value), size = 15, weight = FontWeight.Bold)
}

/** A photo from the server that fills its space. */
@Composable
fun RemotePhoto(id: String, label: String?, modifier: Modifier) = AsyncImage(Api.photo(id), label, modifier.background(Brand.surface), contentScale = ContentScale.Crop)

private val tints = listOf(0xFFD9C8F0, 0xFFF7B7C5, 0xFFFFD3BA, 0xFFBFE3E0, 0xFFFFC94D, 0xFFD3E2B8, 0xFFB9C6E4).map(::Color)

/** Someone's photo, or their initials on a colour. */
@Composable
fun Avatar(name: String, photo: String? = null, size: Dp = 56.dp) {
    val initials = name.trim().split(' ').filter { it.isNotEmpty() }.take(2).joinToString("") { it.take(1).uppercase() }
    val letters = with(LocalDensity.current) { (size.value * 0.38f / fontScale).toInt() }
    Box(Modifier.size(size).clip(RoundedCornerShape(size * 0.28f)).background(tints[name.sumOf { it.code } % tints.size]).clearAndSetSemantics {}, Alignment.Center) {
        Words(initials, size = letters, weight = FontWeight.ExtraBold)
        if (photo != null) AsyncImage(Api.photo(photo), null, Modifier.size(size), contentScale = ContentScale.Crop)
    }
}

/** The steps of a job, with the current one marked. */
@Composable
fun StepsList(steps: List<String>, current: Int) = Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
    steps.forEachIndexed { i, step ->
        Row(Modifier.clearAndSetSemantics { contentDescription = "$step, ${if (i < current) "done" else if (i == current) "now" else "next"}" }, Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
            Box(Modifier.size(24.dp).clip(CircleShape).background(if (i < current) Brand.green else if (i == current) Brand.orange else Brand.muted), Alignment.Center) { if (i < current) LineIcon(Icon.Check, 15.dp, Color.White, 3f) }
            Words(step, weight = if (i == current) FontWeight.Bold else FontWeight.Medium, color = if (i <= current) Brand.ink else Brand.sub)
        }
    }
}
