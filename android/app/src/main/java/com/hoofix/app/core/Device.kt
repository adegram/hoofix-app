package com.hoofix.app.core

import android.Manifest
import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.location.Location
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.graphics.scale
import androidx.core.location.LocationListenerCompat
import androidx.core.location.LocationManagerCompat
import androidx.core.location.LocationRequestCompat
import androidx.core.net.toUri
import android.os.CancellationSignal
import androidx.exifinterface.media.ExifInterface
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.hoofix.app.MainActivity
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.io.ByteArrayOutputStream
import java.io.File
import kotlin.coroutines.resume
import kotlin.math.max
import kotlin.math.min

/** Everything that needs the phone itself: location, photos, calls, web pages and notifications. */
class Device(private val context: Context) {
    /** Set while the app is on screen. */
    var activity: MainActivity? = null
    private val locations = context.getSystemService(LocationManager::class.java)
    private var sharing: LocationListenerCompat? = null
    private var pageClosed: CompletableDeferred<Unit>? = null

    private fun has(permission: String) = ContextCompat.checkSelfPermission(context, permission) == PackageManager.PERMISSION_GRANTED

    // ---------- Location. It never blocks the app: if they'd rather not say, the answer is null.

    private suspend fun mayLocate(): Boolean {
        val both = arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
        if (both.none(::has)) activity?.askFor(*both)
        return both.any(::has)
    }

    private fun providers(): List<String> {
        val best = if (Build.VERSION.SDK_INT >= 31) listOf(LocationManager.FUSED_PROVIDER) else emptyList()
        return (best + LocationManager.NETWORK_PROVIDER + LocationManager.GPS_PROVIDER).filter { it in locations.allProviders && locations.isProviderEnabled(it) }
    }

    @SuppressLint("MissingPermission")
    suspend fun whereAmI(): Place? {
        if (!mayLocate()) return null
        for (provider in providers()) {
            val found: Location? = withTimeoutOrNull(5000) {
                suspendCancellableCoroutine { answer ->
                    val stop = CancellationSignal()
                    answer.invokeOnCancellation { stop.cancel() }
                    runCatching { LocationManagerCompat.getCurrentLocation(locations, provider, stop, ContextCompat.getMainExecutor(context)) { if (answer.isActive) answer.resume(it) } }.onFailure { if (answer.isActive) answer.resume(null) }
                }
            } ?: runCatching { locations.getLastKnownLocation(provider) }.getOrNull()
            if (found != null) return Place(found.latitude, found.longitude)
        }
        return null
    }

    /** While a Fixer is on the way and the app is open, tell the client where they are. */
    @SuppressLint("MissingPermission")
    suspend fun shareTrip(onMove: (Place) -> Unit) {
        stopSharing()
        if (!mayLocate()) return
        val provider = providers().firstOrNull() ?: return
        val request = LocationRequestCompat.Builder(10_000).setMinUpdateDistanceMeters(40f).setQuality(LocationRequestCompat.QUALITY_HIGH_ACCURACY).build()
        val listener = LocationListenerCompat { onMove(Place(it.latitude, it.longitude)) }
        sharing = listener
        runCatching { LocationManagerCompat.requestLocationUpdates(locations, provider, request, ContextCompat.getMainExecutor(context), listener) }
    }

    @SuppressLint("MissingPermission") // sharing only starts once permission is given
    fun stopSharing() {
        sharing?.let { LocationManagerCompat.removeUpdates(locations, it) }
        sharing = null
    }

    // ---------- Photos

    /** A private file for the camera app to save into. */
    fun newPhotoFile(): Uri {
        val folder = File(context.cacheDir, "photos").apply { mkdirs() }
        folder.listFiles()?.forEach { it.delete() }
        return FileProvider.getUriForFile(context, "${context.packageName}.photos", File(folder, "${System.currentTimeMillis()}.jpg"))
    }

    /** Shrink a photo so it uploads quickly. Redrawing it also drops hidden details such as where it was taken. */
    suspend fun readyToUpload(photo: Uri, kind: PhotoKind): ByteArray = withContext(Dispatchers.IO) {
        try {
            val face = kind == PhotoKind.Face
            val maxSide = if (face) 640 else 1400
            fun <T> open(read: (java.io.InputStream) -> T): T = context.contentResolver.openInputStream(photo)!!.use(read)
            val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            open { BitmapFactory.decodeStream(it, null, size) }
            var skip = 1
            val measured = if (face) min(size.outWidth, size.outHeight) else max(size.outWidth, size.outHeight)
            while (measured / (skip * 2) >= maxSide) skip *= 2
            var picture = open { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = skip }) }!!
            val exif = open { ExifInterface(it) }
            if (exif.rotationDegrees != 0 || exif.isFlipped) {
                val turn = Matrix().apply { if (exif.isFlipped) postScale(-1f, 1f); postRotate(exif.rotationDegrees.toFloat()) }
                picture = Bitmap.createBitmap(picture, 0, 0, picture.width, picture.height, turn, true)
            }
            if (face) {
                val side = min(picture.width, picture.height)
                picture = Bitmap.createBitmap(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side)
            }
            val shrink = min(1f, maxSide.toFloat() / max(picture.width, picture.height))
            if (shrink < 1f) picture = picture.scale((picture.width * shrink).toInt(), (picture.height * shrink).toInt())
            ByteArrayOutputStream().also { picture.compress(Bitmap.CompressFormat.JPEG, 80, it) }.toByteArray()
        } catch (_: Exception) {
            throw ApiException("We couldn’t read that photo. Try another one.")
        }
    }

    // ---------- Other apps

    private fun open(intent: Intent) = runCatching { activity!!.startActivity(intent) }.isSuccess

    fun dial(phone: String) = open(Intent(Intent.ACTION_DIAL, "tel:$phone".toUri()))

    fun directions(to: Place) = open(Intent(Intent.ACTION_VIEW, "https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}".toUri()))

    /** Show a web page over the app, such as the payment page, and wait until they come back. */
    suspend fun showPage(url: String) {
        val here = activity ?: return
        val done = CompletableDeferred<Unit>()
        pageClosed = done
        try { CustomTabsIntent.Builder().setShowTitle(true).build().launchUrl(here, url.toUri()) } catch (_: Exception) { AppModel.say("This device can’t open web pages."); return }
        done.await()
    }

    fun cameBack() {
        pageClosed?.complete(Unit)
        pageClosed = null
    }

    // ---------- Notifications, sent by Google's service on behalf of our server

    fun createChannel() {
        val channel = NotificationChannel(CHANNEL, "Jobs and messages", NotificationManager.IMPORTANCE_HIGH)
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }

    /** Asked after posting a job or going online, when the reason is clear. */
    suspend fun askForNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) activity?.askFor(Manifest.permission.POST_NOTIFICATIONS)
        registerForPush()
    }

    fun registerForPush() {
        // Without google-services.json there is no Firebase, and the app simply has no notifications.
        if (FirebaseApp.getApps(context).isEmpty()) return
        FirebaseMessaging.getInstance().token.addOnSuccessListener { AppModel.scope.launch { AppModel.savePushToken(it) } }
    }

    companion object { const val CHANNEL = "jobs" }
}

/** Rough distance across a city. */
fun Place.kmTo(other: Place) = Math.hypot((lat - other.lat) * 111, (lng - other.lng) * 110)
