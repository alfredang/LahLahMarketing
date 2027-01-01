package sg.com.tertiarycourses.lahlahmarketing

import java.time.Duration
import java.time.Instant
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The same cases as ios/Tests/MarketingTests.swift. */
class MarketingTest {
    private val now = Instant.ofEpochSecond(1_800_000_000)
    private fun post(id: String, status: String, results: Map<String, PostResult> = emptyMap(), scheduled: Long? = null, created: Long = 0) =
        Post(id, status, id, scheduled?.let { now.plusSeconds(it).toString() }, now.plusSeconds(created).toString(), results)
    private fun live(url: String?) = PostResult("published", url)
    private fun ids(posts: List<Post>, g: Group) = Board.of(posts).first { it.first == g }.second.map { it.id }

    // Grouping

    @Test fun groupsInOrder() {
        val posts = listOf(post("f", "failed"), post("l", "published"), post("p", "publishing"), post("s", "scheduled", scheduled = 60), post("d", "draft"), post("x", "partial", created = 5))
        assertEquals(Group.entries.toList(), Board.of(posts).map { it.first })
        assertEquals(listOf("x", "f"), ids(posts, Group.ATTENTION))
        assertFalse(Board.of(posts).flatMap { it.second }.any { it.id == "d" })
    }
    @Test fun soonestFirstThenNewestFirst() {
        val posts = listOf(post("late", "scheduled", scheduled = 900), post("soon", "scheduled", scheduled = 60), post("old", "published", created = -900), post("new", "published", created = -60))
        assertEquals(listOf("soon", "late"), ids(posts, Group.COMING_UP))
        assertEquals(listOf("new", "old"), ids(posts, Group.LIVE))
    }
    @Test fun emptyGroupsAndUnknownStatusesAreLeftOut() {
        assertTrue(Board.of(listOf(post("d", "draft"))).isEmpty())
        assertNull(Group.of(post("z", "archived")))
    }
    @Test fun countdown() {
        fun c(s: Long) = Board.countdown(now.plusSeconds(s), now)
        assertEquals("any moment now", c(-30))
        assertEquals("in 2 min", c(61))
        assertEquals("in 1 h", c(3600))
        assertEquals("in 2 h 15 min", c(8100))
        assertEquals("in 1 day 3 h", c(86400 + 3600 * 3))
        assertEquals("in 9 days", c(86400 * 9 + 3600 * 3))
    }
    @Test fun summaries() {
        assertEquals("Live on YouTube and TikTok, failed on Instagram", post("a", "partial", mapOf("youtube" to live(null), "tiktok" to live(null), "instagram" to PostResult("failed"))).summary(now))
        assertEquals("Live on YouTube, TikTok and Instagram", post("a", "published", mapOf("youtube" to live(null), "tiktok" to live(null), "instagram" to live(null))).summary(now))
        assertEquals("1 of 2 live so far", post("a", "publishing", mapOf("youtube" to live(null), "tiktok" to PostResult("pending"))).summary(now))
        assertEquals("Goes out in 10 min", post("a", "scheduled", scheduled = 600).summary(now))
    }

    // How often to look

    @Test fun looksEvery15SecondsWhilePublishing() {
        fun s(vararg p: Post) = Board.nextLook(p.toList(), now).seconds
        assertEquals(15, s(post("p", "publishing"), post("s", "scheduled", scheduled = 5000)))
        assertEquals(120, s())
        assertEquals(62, s(post("s", "scheduled", scheduled = 60)))
        assertEquals(15, s(post("s", "scheduled", scheduled = -60)))
    }
    @Test fun backgroundCheckTimes() {
        fun m(vararg p: Post) = Board.nextBackgroundCheck(p.toList(), now)
        assertEquals(Duration.ofMinutes(15), m(post("p", "publishing")))
        assertEquals(Duration.ofMinutes(65), m(post("s", "scheduled", scheduled = 3600)))
        assertEquals(Duration.ofMinutes(15), m(post("s", "scheduled", scheduled = 30)))
        assertEquals(Duration.ofHours(6), m(post("s", "scheduled", scheduled = 86400 * 5)))
        assertEquals(Duration.ofHours(6), m())
    }

    // Links

    @Test fun opensEachNetworksOwnLinks() = listOf(
        "youtube" to "https://www.youtube.com/watch?v=abc", "youtube" to "https://youtu.be/abc", "tiktok" to "https://www.tiktok.com/@a/video/1", "tiktok" to "https://vm.tiktok.com/Zabc/",
        "instagram" to "https://www.instagram.com/reel/abc/", "facebook" to "https://fb.watch/abc", "linkedin" to "https://www.linkedin.com/feed/update/urn:li:share:1",
    ).forEach { (p, u) -> assertEquals(u, PostLink.of(p, u)?.url) }

    @Test fun refusesEverythingElse() = listOf(
        "youtube" to "http://www.youtube.com/watch?v=abc", "youtube" to "https://www.tiktok.com/@a/video/1", "youtube" to "https://youtube.com.evil.example/watch",
        "youtube" to "https://notyoutube.com/watch", "youtube" to "https://youtube.com@evil.example/x", "youtube" to "https://a:b@youtube.com/x", "youtube" to "https://youtube.com:8443/x",
        "youtube" to "https://evil.example\\@youtube.com/x", "instagram" to "https://www.instagram.com/", "instagram" to "https://www.instagram.com", "tiktok" to "javascript:alert(1)",
        "tiktok" to "tiktok://video/1", "tiktok" to "", "tiktok" to null, "wordpress" to "https://blog.example.com/post", "unknown" to "https://unknown.com/x",
    ).forEach { (p, u) -> assertNull(u, PostLink.of(p, u)) }

    @Test fun tikTokProfileIsNotedAsSuch() {
        assertEquals(true, PostLink.of("tiktok", "https://www.tiktok.com/@a")?.isProfileOnly)
        assertEquals(false, PostLink.of("tiktok", "https://www.tiktok.com/@a/video/1")?.isProfileOnly)
    }
    @Test fun onlyLiveResultsHaveALink() = assertNull(post("a", "publishing", mapOf("youtube" to PostResult("publishing", "https://youtu.be/a"))).link("youtube"))

    // New links

    private val yt = "https://youtu.be/abc"
    private val tt = "https://www.tiktok.com/@a/video/1"
    private fun titles(seen: List<String>?, vararg p: Post) = LinkWatch.look(seen, p.toList()).second.map { it.title }

    @Test fun firstLookOnlyRemembers() {
        val (seen, news) = LinkWatch.look(null, listOf(post("a", "published", mapOf("youtube" to live(yt)))))
        assertEquals(listOf("a|youtube"), seen)
        assertTrue(news.isEmpty())
    }
    @Test fun tellsOnceWhenALinkAppears() {
        val half = post("a", "publishing", mapOf("youtube" to live(yt), "tiktok" to PostResult("pending")))
        val done = post("a", "published", mapOf("youtube" to live(yt), "tiktok" to live(tt)))
        val (one, first) = LinkWatch.look(emptyList(), listOf(half))
        assertEquals(listOf("Your video is live on YouTube"), first.map { it.title })
        val (two, second) = LinkWatch.look(one, listOf(done))
        assertEquals(listOf("Your video is live on TikTok"), second.map { it.title })
        assertTrue(LinkWatch.look(two, listOf(done)).second.isEmpty())
    }
    @Test fun wordsFitThePost() {
        assertEquals(listOf("Your video is live on YouTube and TikTok"), titles(emptyList(), post("a", "published", mapOf("youtube" to live(yt), "tiktok" to live(tt)))))
        assertEquals(listOf("Your post is live on LinkedIn"), titles(emptyList(), post("a", "published", mapOf("linkedin" to live("https://www.linkedin.com/feed/update/1")))))
    }
    @Test fun unsafeOrMissingLinksAreNotAnnounced() =
        assertTrue(titles(emptyList(), post("a", "published", mapOf("youtube" to live("https://evil.example/x"), "instagram" to live("https://www.instagram.com/"), "tiktok" to live(null)))).isEmpty())
    @Test fun aPostThatLeavesAndComesBackStaysKnown() {
        val seen = LinkWatch.look(listOf("a|youtube"), emptyList()).first
        assertTrue(titles(seen, post("a", "published", mapOf("youtube" to live(yt)))).isEmpty())
    }

    // Server answers and samples

    @Test fun readsTheServersPosts() {
        val p = Json { ignoreUnknownKeys = true }.decodeFromString<Post>("""{"request_id":"r1","status":"partial","title":"T","scheduled_date":null,"created_at":"2027-01-01T02:03:04.567Z","results":{"wordpress":{"status":"failed","error":"No"},"youtube":{"status":"published","url":"https://youtu.be/a"}}}""")
        assertEquals(listOf("youtube", "wordpress"), p.platforms)
        assertTrue(p.date > Instant.EPOCH)
    }
    @Test fun sessionComesFromTheCookie() {
        assertEquals("abc.def", Api.sessionToken("sp_session=abc.def; Path=/; HttpOnly"))
        assertNull(Api.sessionToken("other=1"))
    }
    @Test fun samplesFillEveryGroupAndOneGoesLive() {
        val before = DemoPosts.make(now, now)
        val after = DemoPosts.make(now, now.plusSeconds(60))
        assertEquals(Group.entries.toList(), Board.of(before).map { it.first })
        assertEquals(listOf("Your video is live on YouTube and Instagram"), LinkWatch.look(LinkWatch.look(null, before).first, after).second.map { it.title })
        after.forEach { p -> p.platforms(State.LIVE).forEach { assertNotNull("${p.id} $it", p.link(it)) } }
    }
}
