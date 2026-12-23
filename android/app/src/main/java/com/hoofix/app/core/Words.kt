package com.hoofix.app.core

import android.content.Context
import kotlinx.serialization.Serializable
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

/** The skills and areas Hoofix covers. The same file is used by the server and the website. */
object Catalog {
    @Serializable
    data class Trade(val key: String, val name: String, val plural: String, val short: String, val tint: String, val base: Int, val hint: String, val services: List<Service>, val icon: String) {
        val lowestPrice get() = services.minOfOrNull { it.price } ?: base
    }

    @Serializable
    data class Area(val name: String, val lat: Double, val lng: Double) { val place get() = Place(lat, lng) }

    @Serializable
    private class File(val trades: List<Trade>, val areas: List<Area>)

    lateinit var trades: List<Trade>; private set
    lateinit var areas: List<Area>; private set

    fun load(context: Context) {
        val file = Api.json.decodeFromString<File>(context.assets.open("catalog.json").use { it.readBytes().decodeToString() })
        trades = file.trades
        areas = file.areas
    }

    fun trade(key: String) = trades.firstOrNull { it.key == key } ?: trades.first()
    fun nearest(place: Place) = areas.minBy { place.kmTo(it.place) }
}

/** 8000 becomes ₦8,000. */
val Int.naira get() = (if (this < 0) "-₦" else "₦") + String.format(Locale.US, "%,d", abs(this))
val String.firstName get() = trim().substringBefore(' ')
fun String.digits(limit: Int) = filter { it in '0'..'9' }.take(limit)

/** 7.0 becomes 7, and 7.25 becomes 7.3. */
fun Double.short(): String = String.format(Locale.US, "%.1f", this).removeSuffix(".0")
fun stars(value: Double?): String = value?.let { String.format(Locale.US, "%.1f", it) } ?: "New"
fun away(km: Double?) = if (km == null) "Distance not known" else "${max(km, 0.1).short()} km away"

/** Rough city travel time. */
fun minutes(km: Double?): Int? = km?.let { max(3, (it * 5 + 3).roundToInt()) }

private val lagos = ZoneId.of("Africa/Lagos")
private val dayMonth = DateTimeFormatter.ofPattern("d MMMM", Locale.UK)

fun dateText(day: LocalDate): String = if (day == LocalDate.now(lagos)) "Today" else day.format(dayMonth)

/** The server sends moments as 2026-12-21T10:00:00Z. */
fun dateOf(moment: String): String = dateText(Instant.parse(moment).atZone(lagos).toLocalDate())
fun dayText(day: String): String = dateText(LocalDate.parse(day))
fun weekday(day: String): String = LocalDate.parse(day).format(DateTimeFormatter.ofPattern("EEE", Locale.UK))
fun clock(moment: String): String = Instant.parse(moment).atZone(ZoneId.systemDefault()).format(DateTimeFormatter.ofPattern("h:mm a", Locale.US)).lowercase()

val whens = listOf("now" to "Now", "today" to "Today", "tomorrow" to "Tomorrow", "weekend" to "This weekend")

/** "Tomorrow" stops being true the next day, so work it out from the date. */
val Job.whenText: String
    get() {
        if (whenKey == "now") return "Now"
        val date = LocalDate.parse(day)
        val days = ChronoUnit.DAYS.between(LocalDate.now(lagos), date)
        return when {
            whenKey == "weekend" && days > 0 -> "This weekend"
            days == 0L -> "Today"
            days == 1L -> "Tomorrow"
            else -> dateText(date)
        }
    }

/** One line about where a job stands, for the client. */
val Job.clientLine: String
    get() {
        val name = fixer?.name?.firstName.orEmpty()
        return when (status) {
            JobStatus.Open -> {
                val n = offerCount ?: 0
                when {
                    n > 0 -> "$n ${if (n == 1) "offer" else "offers"} to look at"
                    direct != null -> if (direct.declined) "${direct.name.firstName} can’t take it" else "Waiting for ${direct.name.firstName}"
                    else -> "Waiting for offers"
                }
            }
            JobStatus.Booked -> "$name is booked"
            JobStatus.OnWay -> "$name is on the way"
            JobStatus.Arrived -> "$name is at your door"
            JobStatus.Working -> "$name is working"
            JobStatus.Finished -> "Pay $name ${price.naira}"
            JobStatus.Paid -> "Finished"
            JobStatus.Cancelled -> "Cancelled"
            JobStatus.Expired -> "Ran out of time"
        }
    }
