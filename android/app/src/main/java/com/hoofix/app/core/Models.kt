package com.hoofix.app.core

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// What the server sends and receives. Field names match the server's JSON exactly.

@Serializable
enum class Side { @SerialName("client") Client, @SerialName("fixer") Fixer }

@Serializable
enum class PayMethod(val key: String, val label: String) {
    @SerialName("transfer") Transfer("transfer", "Bank transfer"),
    @SerialName("card") Card("card", "Card"),
    @SerialName("cash") Cash("cash", "Cash"),
}

@Serializable
data class ServerConfig(val demo: Boolean, val feePercent: Double, val payMethods: List<PayMethod>)

@Serializable
data class Service(val name: String, val price: Int)

@Serializable
data class Place(val lat: Double, val lng: Double)

@Serializable
enum class FixerStatus {
    @SerialName("draft") Draft,
    @SerialName("pending") Pending,
    @SerialName("approved") Approved,
    @SerialName("rejected") Rejected,
}

/** The signed-in person. */
@Serializable
data class Me(
    val id: String,
    val phone: String,
    val name: String,
    val area: String,
    val lat: Double? = null,
    val lng: Double? = null,
    val unread: Int = 0,
    val fixer: Profile? = null,
) {
    @Serializable
    data class Profile(
        val trade: String,
        val bio: String,
        val visitFee: Int,
        val status: FixerStatus,
        val rejectReason: String? = null,
        val online: Boolean,
        val photo: String? = null,
        val hasId: Boolean,
        val work: List<String>,
        val services: List<Service>,
        val rating: Double? = null,
        val jobsDone: Int = 0,
    )

    /** True once their Fixer profile has been sent for checking. */
    val isFixer get() = fixer != null && fixer.status != FixerStatus.Draft
}

/** A Fixer as shown in lists. */
@Serializable
data class FixerCard(
    val id: String,
    val name: String,
    val photo: String? = null,
    val trade: String,
    val visitFee: Int,
    val jobsDone: Int,
    val rating: Double? = null,
    val ratingCount: Int = 0,
    val online: Boolean = false,
    val km: Double? = null,
)

/** A Fixer's full profile page. */
@Serializable
data class FixerPage(
    val id: String,
    val name: String,
    val photo: String? = null,
    val trade: String,
    val visitFee: Int,
    val jobsDone: Int,
    val rating: Double? = null,
    val ratingCount: Int = 0,
    val online: Boolean = false,
    val km: Double? = null,
    val bio: String,
    val services: List<Service>,
    val work: List<String>,
    val reviews: List<Review>,
) {
    @Serializable
    data class Review(val stars: Int, val tags: List<String>, val comment: String, val by: String)
}

@Serializable
enum class JobStatus {
    @SerialName("open") Open,
    @SerialName("booked") Booked,
    @SerialName("on_way") OnWay,
    @SerialName("arrived") Arrived,
    @SerialName("working") Working,
    @SerialName("finished") Finished,
    @SerialName("paid") Paid,
    @SerialName("cancelled") Cancelled,
    @SerialName("expired") Expired;

    val isLive get() = this != Paid && this != Cancelled && this != Expired
}

/** One job. The server leaves out anything this person shouldn't see, such as the address, so many fields are optional. */
@Serializable
data class Job(
    val id: String,
    val status: JobStatus,
    val trade: String,
    val description: String,
    val photo: String? = null,
    val price: Int,
    @SerialName("when") val whenKey: String,
    val day: String,
    val area: String,
    val paidAt: String? = null,
    val payMethod: PayMethod? = null,
    val visitOnly: Boolean = false,
    val cancelReason: String? = null,
    val cancelledByMe: Boolean = false,
    val client: Person,
    val fixer: FixerCard? = null,
    val km: Double? = null,
    val address: String? = null,
    val lat: Double? = null,
    val lng: Double? = null,
    val fixerAt: Place? = null,
    val code: String? = null,
    val offerCount: Int? = null,
    val direct: Direct? = null,
    val review: Review? = null,
    val myOffer: MyOffer? = null,
    val offers: List<Offer> = emptyList(),
    val fee: Int? = null,
    val stars: Int? = null,
) {
    @Serializable data class Person(val id: String, val name: String)
    @Serializable data class Direct(val id: String, val name: String, val declined: Boolean)
    @Serializable data class Review(val stars: Int)
    @Serializable data class MyOffer(val price: Int, val status: String)
    @Serializable data class Offer(val id: String, val price: Int, val km: Double? = null, val fixer: FixerCard)

    val place get() = if (lat != null && lng != null) Place(lat, lng) else null

    /** The server only sends a fee to the Fixer who has the job. */
    val isMineAsFixer get() = fee != null
    val fixerKeeps get() = price - (fee ?: 0)
}

@Serializable
data class ChatThread(val id: String, val at: String, val role: Side, val last: String, val unread: Int, val other: Other) {
    @Serializable data class Other(val id: String, val name: String, val photo: String? = null)
}

@Serializable
data class ChatMessage(val id: String, val me: Boolean, val text: String, val at: String)

@Serializable
data class Conversation(val other: Job.Person, val messages: List<ChatMessage>)

@Serializable
data class Earnings(val balance: Int, val feePercent: Double, val days: List<Day>, val history: List<Finished>, val withdrawals: List<Withdrawal>) {
    @Serializable data class Day(val day: String, val amount: Int, val jobs: Int)
    @Serializable data class Finished(val id: String, val description: String, val price: Int, val fee: Int, val method: PayMethod, val at: String)
    @Serializable data class Withdrawal(val id: String, val amount: Int, val bank: String, val last4: String, val status: String, val at: String)
}

@Serializable data class BlockedPerson(val id: String, val name: String)

// Small replies
@Serializable data class CodeSent(val phone: String, val devCode: String? = null)
@Serializable data class SignedIn(val token: String, val me: Me)
@Serializable data class NewId(val id: String)
@Serializable data class PhoneNumber(val phone: String)
@Serializable data class JobReply(val job: Job? = null, val url: String? = null)
@Serializable class Done
