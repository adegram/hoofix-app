package com.hoofix.app

import android.content.ContentValues
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.provider.MediaStore
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.Direction
import androidx.test.uiautomator.StaleObjectException
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import com.hoofix.app.core.Api
import com.hoofix.app.core.AppModel
import com.hoofix.app.core.ClientTab
import org.json.JSONObject
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import java.io.File
import java.net.URL
import java.net.URLEncoder
import java.util.regex.Pattern

/** Taps through the app the way a person would. The helper in e2e/phones.mjs gives each test its own server and plays the other person. */
abstract class Phone {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    protected val device: UiDevice = UiDevice.getInstance(instrumentation)
    private val context = instrumentation.targetContext
    private var port = 0

    @Before
    fun prepare() {
        for (name in listOf("window_animation_scale", "transition_animation_scale", "animator_duration_scale")) device.executeShellCommand("settings put global $name 0")
        device.executeShellCommand("settings put secure show_ime_with_hard_keyboard 1")
        // The tests need a photo to choose, so put one on the phone.
        val photos = context.contentResolver
        val photo = photos.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, ContentValues().apply { put(MediaStore.Images.Media.DISPLAY_NAME, "hoofix-test.png"); put(MediaStore.Images.Media.MIME_TYPE, "image/png") }) ?: return
        photos.openOutputStream(photo)?.use { Bitmap.createBitmap(1600, 1200, Bitmap.Config.ARGB_8888).apply { eraseColor(Color.rgb(255, 107, 44)) }.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    /** Start a fresh server and open the app as if it was just installed. */
    protected fun open(demo: Boolean) {
        port = ask("new", mapOf("demo" to if (demo) "1" else "0", "host" to "10.0.2.2")).getInt("port")
        instrumentation.runOnMainSync {
            Api.base = "http://10.0.2.2:$port"
            AppModel.forget()
        }
        instrumentation.runOnMainSync { AppModel.create(context) } // read the settings again from the new server
        launch()
    }

    /** Close the app and open it again. It should remember the login by itself, from the phone's safe storage. */
    protected fun reopen() {
        device.pressHome()
        instrumentation.runOnMainSync {
            AppModel.device.activity?.finish()
            AppModel.live.stop()
            AppModel.me = null
            AppModel.goHome()
            AppModel.clientTab = ClientTab.Home
            AppModel.create(context)
        }
        launch()
    }

    private fun launch(fresh: Boolean = true) {
        val open = context.packageManager.getLaunchIntentForPackage(context.packageName)!!
        context.startActivity(if (fresh) open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK) else open)
        assertTrue("the app didn’t open", device.wait(Until.hasObject(By.pkg(context.packageName).depth(0)), 15_000))
    }

    /** Ask the helper to do something as the other person. */
    protected fun other(act: String, vararg details: Pair<String, String>) = ask(act, details.toMap() + ("port" to "$port"))

    private fun ask(act: String, details: Map<String, String>): JSONObject {
        val query = details.entries.joinToString("&") { "${it.key}=${URLEncoder.encode(it.value, "UTF-8")}" }
        // A failed step answers with status 500, which throws here and stops the test.
        return JSONObject(URL("http://10.0.2.2:8090/$act?$query").readText())
    }

    // ---------- Looking

    private fun anywhere(text: String): Pattern = Pattern.compile(".*" + Pattern.quote(text) + ".*", Pattern.DOTALL)
    protected fun shows(text: String) = device.hasObject(By.text(anywhere(text))) || device.hasObject(By.desc(anywhere(text)))

    protected fun see(text: String, seconds: Int = 12) {
        val end = System.currentTimeMillis() + seconds * 1000
        while (System.currentTimeMillis() < end) { if (shows(text)) return; Thread.sleep(80) }
        // It may be further down the page, or back up.
        repeat(5) { if (scroll(Direction.DOWN) && shows(text)) return }
        repeat(8) { if (scroll(Direction.UP) && shows(text)) return }
        shot("FAIL")
        fail("never saw “$text”")
    }

    protected fun dontSee(text: String) = assertFalse("should not show “$text”", shows(text))

    /** The words in the first text that contains this. */
    protected fun read(part: String): String {
        device.wait(Until.findObject(By.text(anywhere(part))), 8000)?.let { return it.text }
        repeat(4) { scroll(Direction.DOWN); device.findObject(By.text(anywhere(part)))?.let { return it.text } }
        shot("FAIL")
        error("never saw “$part”")
    }

    /** Pictures land in the app's own folder on the phone, under files/screens. */
    protected fun shot(name: String) {
        Thread.sleep(500)
        val picture = instrumentation.uiAutomation.takeScreenshot() ?: return
        val folder = File(context.getExternalFilesDir(null), "screens").apply { mkdirs() }
        File(folder, "$name.png").outputStream().use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    // ---------- Doing

    private fun scroll(direction: Direction): Boolean = try {
        val page = device.findObjects(By.scrollable(true)).maxByOrNull { it.visibleBounds.height() }
        if (page == null) false else { page.setGestureMargin(page.visibleBounds.width() / 5); page.scroll(direction, 0.6f); true }
    } catch (_: StaleObjectException) { true }

    /** On a small screen the keyboard covers most of the page. */
    private fun hideKeyboard() {
        if ("mInputShown=true" in device.executeShellCommand("dumpsys input_method")) { device.pressBack(); Thread.sleep(400) }
    }

    /** Some choices sit in a row that moves sideways. */
    private fun swipeRow() = try {
        device.findObjects(By.scrollable(true)).filter { it.visibleBounds.height() < 300 }.forEach { it.scroll(Direction.RIGHT, 0.5f) }
    } catch (_: StaleObjectException) {}

    private fun find(selectors: List<BySelector>): UiObject2? = selectors.firstNotNullOfOrNull { s -> device.findObjects(s).lastOrNull { it.isEnabled } }

    private fun reach(what: String, selectors: List<BySelector>): UiObject2 {
        val end = System.currentTimeMillis() + 7000
        while (System.currentTimeMillis() < end) { find(selectors)?.let { return it }; Thread.sleep(80) }
        hideKeyboard()
        repeat(3) { swipeRow(); find(selectors)?.let { return it } }
        repeat(6) { scroll(Direction.DOWN); find(selectors)?.let { return it } }
        repeat(8) { scroll(Direction.UP); find(selectors)?.let { return it } }
        shot("FAIL")
        error("couldn’t find “$what”")
    }

    /** Tap a button by its words. [part] matches a button that says more than this. */
    protected fun tap(text: String, part: Boolean = false) {
        val words = if (part) anywhere(text) else Pattern.compile(Pattern.quote(text))
        val selectors = listOf(By.desc(words), By.text(words))
        for (i in 0..3) try { reach(text, selectors).click(); break } catch (e: StaleObjectException) { if (i == 3) throw e }
        Thread.sleep(250)
    }

    protected fun type(field: String, text: String) {
        val box = reach(field, listOf(By.clazz("android.widget.EditText").hint(field)))
        box.click()
        Thread.sleep(250)
        reach(field, listOf(By.clazz("android.widget.EditText").hint(field))).text = text
        Thread.sleep(150)
    }

    /** Answer the phone's own questions about location and notifications. */
    protected fun allow() {
        var wait = 4000L
        repeat(2) {
            device.wait(Until.findObject(By.res(Pattern.compile(".*permission_allow(_foreground_only)?_button"))), wait)?.click() ?: return
            wait = 2000
            Thread.sleep(400)
        }
    }

    /** Close the web page. Some browsers need more than one press of Back. */
    protected fun backToApp() {
        repeat(4) { if (device.currentPackageName == context.packageName) return; device.pressBack(); Thread.sleep(800) }
        if (device.currentPackageName != context.packageName) launch(fresh = false)
    }

    protected fun choosePhoto(button: String) {
        tap(button, part = true)
        tap("Choose from my photos")
        val photo = device.wait(Until.findObject(By.desc(Pattern.compile("(Photo|Media) (taken|item).*", Pattern.CASE_INSENSITIVE))), 15_000)
        if (photo == null) { shot("FAIL"); error("no photos to choose from") }
        photo.click()
        device.wait(Until.hasObject(By.pkg(context.packageName).depth(0)), 8000)
    }

    // ---------- Whole tasks

    protected fun signUp(side: String, phone: String, name: String) {
        val fixer = side == "fixer"
        tap("Create an account")
        tap(if (fixer) "I am a Fixer" else "I need a fixer", part = true)
        type("Phone number", phone)
        tap("Send code")
        type("Code", read("Your code is").substringAfter("Your code is ").take(6))
        see("Nice to meet you")
        type(if (fixer) "Full name" else "Your name", name)
        tap("Pick your area", part = true)
        tap("Yaba, Lagos")
        tap(if (fixer) "Continue" else "Find a fixer")
    }

    protected fun becomeFixer(trade: String) {
        see("What do you do?")
        tap(trade)
        tap("Continue")
        see("Your visit fee")
        tap("Raise the visit fee")
        tap("Continue")
        see("Show clients they can trust you")
        choosePhoto("Your ID")
        see("Added. Tap to change", 15)
        choosePhoto("A clear photo of you")
        Thread.sleep(1500)
        choosePhoto("Photos of your work")
        Thread.sleep(1500)
    }
}
