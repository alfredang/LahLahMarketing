package sg.com.tertiarycourses.lahlahmarketing

import java.net.URI
import java.net.URISyntaxException

/** A link the app is willing to open: https, and on the network's own site. */
data class PostLink(val platform: String, val url: String) {
    /** TikTok sometimes names the account only, while it is still preparing the video. */
    val isProfileOnly get() = platform == "tiktok" && URI(url).path.trim('/').let { it.startsWith("@") && '/' !in it }

    companion object {
        val hosts = mapOf(
            "youtube" to listOf("youtube.com", "youtu.be"),
            "tiktok" to listOf("tiktok.com"),
            "instagram" to listOf("instagram.com"),
            "facebook" to listOf("facebook.com", "fb.watch"),
            "linkedin" to listOf("linkedin.com"),
            "threads" to listOf("threads.net", "threads.com"),
            "x" to listOf("x.com", "twitter.com"),
            "bluesky" to listOf("bsky.app"),
            "pinterest" to listOf("pinterest.com"),
            "reddit" to listOf("reddit.com"),
            "telegram" to listOf("t.me"),
            "devto" to listOf("dev.to"),
        )

        fun of(platform: String, text: String?): PostLink? {
            val uri = try { URI(text ?: return null) } catch (e: URISyntaxException) { return null }
            val host = uri.host?.lowercase() ?: return null
            val own = hosts[platform]?.any { host == it || host.endsWith(".$it") } == true
            if (uri.scheme?.lowercase() != "https" || uri.rawUserInfo != null || (uri.port != -1 && uri.port != 443) || !own) return null
            // The server answers with the home page when a network gives no link to the post.
            if (uri.path.orEmpty().trim('/').isEmpty()) return null
            return PostLink(platform, text)
        }
    }
}
