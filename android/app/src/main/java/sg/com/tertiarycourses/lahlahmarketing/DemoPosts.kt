package sg.com.tertiarycourses.lahlahmarketing

import java.time.Duration
import java.time.Instant

/** Made-up posts for looking around without an account, for store review and for screenshots.
 *  One of them goes live while you watch, so the refresh and the notification can be seen working. */
object DemoPosts {
    /** How long after the samples open the publishing post goes live. */
    val goesLive: Duration = Duration.ofSeconds(40)

    fun make(start: Instant, now: Instant): List<Post> {
        fun at(minutes: Long) = start.plusSeconds(minutes * 60).toString()
        fun live(url: String) = PostResult("published", url)
        val waiting = PostResult("pending")
        val sending = PostResult("publishing")
        val done = Duration.between(start, now) >= goesLive
        return listOf(
            Post("demo-sourdough", "scheduled", "Three sourdough mistakes everyone makes once", at(135), at(-20), mapOf("youtube" to waiting, "tiktok" to waiting, "instagram" to waiting)),
            Post("demo-knife", "scheduled", "How to sharpen a kitchen knife in two minutes", at(60 * 27), at(-30), mapOf("youtube" to waiting, "tiktok" to waiting)),
            Post("demo-noodles", if (done) "published" else "publishing", "Chilli oil noodles in ten minutes", null, at(-2), mapOf(
                "youtube" to if (done) live("https://www.youtube.com/shorts/sampleNood1") else sending,
                "tiktok" to live("https://www.tiktok.com/@samplekitchen/video/7000000000000000001"),
                "instagram" to if (done) live("https://www.instagram.com/reel/sampleNoodles/") else waiting)),
            Post("demo-kaya", "published", "Kaya toast, the way my grandmother made it", at(-60 * 5), at(-60 * 30), mapOf(
                "youtube" to live("https://www.youtube.com/watch?v=sampleKaya1"),
                "tiktok" to live("https://www.tiktok.com/@samplekitchen/video/7000000000000000002"),
                "instagram" to live("https://www.instagram.com/reel/sampleKaya/"))),
            Post("demo-class", "published", "Our weekend baking class opens for sign-ups on Friday", null, at(-60 * 50), mapOf(
                "facebook" to live("https://www.facebook.com/samplekitchen/posts/1001"),
                "linkedin" to live("https://www.linkedin.com/feed/update/urn:li:share:7000000000000000003"))),
            Post("demo-laksa", "partial", "Laksa paste from scratch", at(-60 * 26), at(-60 * 28), mapOf(
                "youtube" to live("https://www.youtube.com/watch?v=sampleLaksa"),
                "tiktok" to live("https://www.tiktok.com/@samplekitchen/video/7000000000000000004"),
                "instagram" to PostResult("failed", error = "Instagram needs you to connect your account again."))),
        )
    }
}
