package com.hoofix.app.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import androidx.activity.result.contract.ActivityResultContracts.TakePicture
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.hoofix.app.core.AppModel
import com.hoofix.app.core.PhotoKind
import com.hoofix.app.design.Heading
import com.hoofix.app.design.Icon
import com.hoofix.app.design.MenuRow
import kotlinx.coroutines.launch

/** Returns a function that asks "camera or photos?", then hands back the picture. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun rememberPhotoSource(picked: suspend (PhotoKind, Uri) -> Unit): (PhotoKind) -> Unit {
    var asking by rememberSaveable { mutableStateOf(false) }
    var kind by rememberSaveable { mutableStateOf(PhotoKind.Job) }
    var target by rememberSaveable { mutableStateOf<Uri?>(null) }
    fun use(photo: Uri) { AppModel.scope.launch { picked(kind, photo) } }
    val library = rememberLauncherForActivityResult(PickVisualMedia()) { it?.let(::use) }
    val camera = rememberLauncherForActivityResult(TakePicture()) { saved -> if (saved) target?.let(::use) }
    if (asking) ModalBottomSheet({ asking = false }, containerColor = Color.White) {
        Column(Modifier.navigationBarsPadding().padding(start = 20.dp, end = 20.dp, bottom = 12.dp)) {
            Heading(when (kind) { PhotoKind.Id -> "Your ID"; PhotoKind.Face -> "A photo of you"; PhotoKind.Work -> "Photos of your work"; PhotoKind.Job -> "Add a photo" })
            MenuRow(Icon.Camera, "Take a photo") {
                asking = false
                val file = AppModel.device.newPhotoFile()
                target = file
                try { camera.launch(file) } catch (_: Exception) { AppModel.say("This device has no camera.") }
            }
            MenuRow(Icon.Photo, "Choose from my photos") { asking = false; library.launch(PickVisualMediaRequest(PickVisualMedia.ImageOnly)) }
        }
    }
    return { kind = it; asking = true }
}
