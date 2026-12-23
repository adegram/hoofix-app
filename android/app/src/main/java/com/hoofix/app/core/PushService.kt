package com.hoofix.app.core

import android.Manifest
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.hoofix.app.MainActivity
import com.hoofix.app.R
import kotlinx.coroutines.launch

/** Android shows notifications by itself while the app is closed. This shows them while it's open too. */
class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) { AppModel.scope.launch { AppModel.savePushToken(token) } }

    override fun onMessageReceived(message: RemoteMessage) {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && android.os.Build.VERSION.SDK_INT >= 33) return
        val note = message.notification ?: return
        val number = message.messageId.hashCode()
        val open = Intent(this, MainActivity::class.java).apply { message.data.forEach { (k, v) -> putExtra(k, v) } }
        val tap = PendingIntent.getActivity(this, number, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val shown = NotificationCompat.Builder(this, Device.CHANNEL).setSmallIcon(R.drawable.ic_notification).setColor(getColor(R.color.orange))
            .setContentTitle(note.title).setContentText(note.body).setStyle(NotificationCompat.BigTextStyle().bigText(note.body)).setAutoCancel(true).setContentIntent(tap).build()
        NotificationManagerCompat.from(this).notify(number, shown)
    }
}
