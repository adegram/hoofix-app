package com.hoofix.app

import android.app.Application
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts.RequestMultiplePermissions
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.hoofix.app.core.AppModel
import com.hoofix.app.core.Catalog
import com.hoofix.app.core.LiveEvent
import com.hoofix.app.design.HoofixTheme
import com.hoofix.app.screens.Root
import kotlinx.coroutines.CompletableDeferred

class HoofixApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        Catalog.load(this)
        AppModel.create(this)
        AppModel.device.createChannel()
    }
}

/** The one Android screen that holds the whole app. */
class MainActivity : ComponentActivity() {
    private var answer: CompletableDeferred<Unit>? = null
    private val permissions = registerForActivityResult(RequestMultiplePermissions()) { answer?.complete(Unit); answer = null }
    private var opened = false

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen().setKeepOnScreenCondition { !AppModel.ready }
        enableEdgeToEdge(SystemBarStyle.light(0, 0), SystemBarStyle.light(0, 0))
        super.onCreate(savedInstanceState)
        AppModel.device.activity = this
        if (savedInstanceState == null) follow(intent)
        setContent { HoofixTheme { Root() } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        follow(intent)
    }

    override fun onStart() {
        super.onStart()
        if (opened) AppModel.live.events.tryEmit(LiveEvent.CatchUp)
        opened = true
    }

    override fun onResume() {
        super.onResume()
        AppModel.device.cameBack()
    }

    override fun onDestroy() {
        if (AppModel.device.activity === this) AppModel.device.activity = null
        answer?.complete(Unit)
        super.onDestroy()
    }

    /** Ask for something the phone protects, and wait for the answer. */
    suspend fun askFor(vararg names: String) {
        val asked = CompletableDeferred<Unit>()
        answer = asked
        permissions.launch(arrayOf(*names))
        asked.await()
    }

    /** A tapped notification says which screen to open. */
    private fun follow(intent: Intent?) {
        val screen = intent?.getStringExtra("screen") ?: return
        AppModel.open(screen, intent.getStringExtra("id").orEmpty())
    }
}
