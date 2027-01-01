package sg.com.tertiarycourses.lahlahmarketing

import java.time.Duration
import java.time.Instant

/** The four groups on the Posts screen, and how often to look again. Mirrors Board.swift on iPhone. */
enum class Group(val label: String) {
    COMING_UP("Coming up"), PUBLISHING("Publishing now"), LIVE("Live"), ATTENTION("Needs attention");

    companion object {
        /** Null for a draft: nothing has been sent, so there is nothing to follow. */
        fun of(post: Post) = when (post.status) {
            "scheduled" -> COMING_UP
            "publishing", "pending", "queued" -> PUBLISHING
            "published" -> LIVE
            "partial", "failed" -> ATTENTION
            else -> null
        }
    }
}

object Board {
    fun of(posts: List<Post>): List<Pair<Group, List<Post>>> = Group.entries.mapNotNull { g ->
        val found = posts.filter { Group.of(it) == g }
        // The next one to go out first; everything else newest first.
        if (found.isEmpty()) null else g to if (g == Group.COMING_UP) found.sortedBy { it.date } else found.sortedByDescending { it.date }
    }

    private fun nextUp(posts: List<Post>) = posts.filter { Group.of(it) == Group.COMING_UP }.minOfOrNull { it.date }
    private fun publishing(posts: List<Post>) = posts.any { Group.of(it) == Group.PUBLISHING }

    /** Until the open app looks again: quickly while something is publishing, slowly otherwise. */
    fun nextLook(posts: List<Post>, now: Instant): Duration {
        if (publishing(posts)) return Duration.ofSeconds(15)
        val next = nextUp(posts)?.let { Duration.between(now, it).plusSeconds(2) } ?: Duration.ofSeconds(120)
        return next.coerceIn(Duration.ofSeconds(15), Duration.ofSeconds(120))
    }

    /** The shortest wait worth asking for while the app is closed. The phone decides the real time. */
    fun nextBackgroundCheck(posts: List<Post>, now: Instant): Duration {
        val soon = Duration.ofMinutes(15)
        val later = Duration.ofHours(6)
        if (publishing(posts)) return soon
        // Publishing takes a few minutes, so a check right on time would be too early.
        return (nextUp(posts)?.let { Duration.between(now, it).plusMinutes(5) } ?: later).coerceIn(soon, later)
    }

    fun countdown(to: Instant, now: Instant): String {
        val minutes = Math.ceil(Duration.between(now, to).toMillis() / 60_000.0).toLong()
        return when {
            minutes < 1 -> "any moment now"
            minutes < 60 -> "in $minutes min"
            minutes < 1440 -> "in ${minutes / 60} h" + if (minutes % 60 > 0) " ${minutes % 60} min" else ""
            else -> {
                val days = minutes / 1440
                val hours = minutes % 1440 / 60
                "in $days day${if (days == 1L) "" else "s"}" + if (hours > 0 && days < 7) " $hours h" else ""
            }
        }
    }
}

/** The line under the title in the list. */
fun Post.summary(now: Instant): String {
    val live = platforms(State.LIVE)
    val failed = platforms(State.FAILED)
    return when (Group.of(this)) {
        Group.COMING_UP -> "Goes out ${Board.countdown(date, now)}"
        Group.PUBLISHING -> if (live.isEmpty()) "Sending to ${results.size} network${if (results.size == 1) "" else "s"}" else "${live.size} of ${results.size} live so far"
        Group.LIVE -> if (live.isEmpty()) "Live" else "Live on ${Network.list(live)}"
        Group.ATTENTION -> when {
            failed.isEmpty() -> "Something went wrong"
            live.isEmpty() -> "Failed on ${Network.list(failed)}"
            else -> "Live on ${Network.list(live)}, failed on ${Network.list(failed)}"
        }
        null -> "Draft"
    }
}
