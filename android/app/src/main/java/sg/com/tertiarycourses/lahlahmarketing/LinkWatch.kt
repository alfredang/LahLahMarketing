package sg.com.tertiarycourses.lahlahmarketing

/** What went live since the last look, for one post. */
data class News(val post: Post, val platforms: List<String>) {
    val title get() = "Your ${post.noun} is live on ${Network.list(platforms)}"
}

/** Works out which links are new since the last look. Mirrors LinkWatch.swift on iPhone. */
object LinkWatch {
    const val LIMIT = 500

    /** [seen] holds the links already known, as "post|network"; null before the first look.
     *  The first look only remembers, so signing in doesn't announce old posts. */
    fun look(seen: List<String>?, posts: List<Post>): Pair<List<String>, List<News>> {
        val known = seen.orEmpty().toSet()
        val news = posts.mapNotNull { p ->
            p.platforms.filter { p.link(it) != null && "${p.id}|$it" !in known }.takeIf { it.isNotEmpty() }?.let { News(p, it) }
        }
        // Links stay remembered after their post leaves the list, so one that comes back isn't announced twice.
        val now = (seen.orEmpty() + news.flatMap { n -> n.platforms.map { "${n.post.id}|$it" } }).takeLast(LIMIT)
        return now to if (seen == null) emptyList() else news
    }
}
