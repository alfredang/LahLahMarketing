package sg.com.tertiarycourses.lahlahmarketing

import java.time.Instant
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** The networks the app has an icon for. Any other one a post used is shown by name. */
enum class Network(val icon: Int) {
    YOUTUBE(R.drawable.youtube), TIKTOK(R.drawable.tiktok), INSTAGRAM(R.drawable.instagram), FACEBOOK(R.drawable.facebook), LINKEDIN(R.drawable.linkedin);

    val id = name.lowercase()

    companion object {
        private val names = mapOf("youtube" to "YouTube", "tiktok" to "TikTok", "instagram" to "Instagram", "facebook" to "Facebook", "linkedin" to "LinkedIn",
            "x" to "X", "google_business" to "Google Business", "devto" to "Dev.to", "wordpress" to "WordPress")
        fun of(id: String) = entries.firstOrNull { it.id == id }
        fun nameOf(id: String) = names[id] ?: id.split('_').joinToString(" ") { w -> w.replaceFirstChar(Char::uppercase) }
        /** "YouTube, TikTok and Instagram" */
        fun list(ids: List<String>) = ids.map(::nameOf).let { if (it.size < 2) it.joinToString() else it.dropLast(1).joinToString() + " and " + it.last() }
    }
}

enum class State { WAITING, PUBLISHING, LIVE, FAILED }

@Serializable
data class PostResult(val status: String, val url: String? = null, val error: String? = null) {
    val state get() = when (status) {
        "published" -> State.LIVE
        "failed" -> State.FAILED
        "publishing" -> State.PUBLISHING
        else -> State.WAITING
    }
}

@Serializable
data class Post(
    @SerialName("request_id") val id: String,
    val status: String,
    val title: String = "",
    @SerialName("scheduled_date") val scheduledDate: String? = null,
    @SerialName("created_at") val createdAt: String,
    val results: Map<String, PostResult> = emptyMap(),
) {
    val heading get() = title.ifEmpty { "Untitled" }
    /** When it goes out, or when it was sent. */
    val date: Instant get() = runCatching { Instant.parse(scheduledDate ?: createdAt) }.getOrDefault(Instant.EPOCH)

    /** YouTube, TikTok and Instagram first, then whatever else the post used. */
    val platforms get() = results.keys.sortedWith(compareBy({ Network.of(it)?.ordinal ?: 99 }, { it }))
    fun platforms(state: State) = platforms.filter { results[it]?.state == state }

    /** The server doesn't say what kind of post it is. YouTube and TikTok mean a video. */
    val noun get() = if ("youtube" in results || "tiktok" in results) "video" else "post"

    fun link(platform: String) = results[platform]?.takeIf { it.state == State.LIVE }?.let { PostLink.of(platform, it.url) }
}
