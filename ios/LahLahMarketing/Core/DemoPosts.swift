import Foundation

/// Made-up posts for looking around without an account, for store review and for screenshots.
/// One of them goes live while you watch, so the refresh and the notification can be seen working.
enum DemoPosts {
    static let email = "sample@example.com"
    /// How long after the samples open the publishing post goes live.
    static let goesLive: TimeInterval = 40

    static func make(start: Date, now: Date) -> [Post] {
        func at(_ minutes: Double) -> String { start.addingTimeInterval(minutes * 60).ISO8601Format(.init(includingFractionalSeconds: true)) }
        func live(_ url: String) -> PostResult { PostResult(status: "published", url: url) }
        let waiting = PostResult(status: "pending"), sending = PostResult(status: "publishing")
        let done = now.timeIntervalSince(start) >= goesLive
        return [
            Post(requestId: "demo-sourdough", status: "scheduled", title: "Three sourdough mistakes everyone makes once", scheduledDate: at(135), createdAt: at(-20),
                 results: ["youtube": waiting, "tiktok": waiting, "instagram": waiting]),
            Post(requestId: "demo-knife", status: "scheduled", title: "How to sharpen a kitchen knife in two minutes", scheduledDate: at(60 * 27), createdAt: at(-30),
                 results: ["youtube": waiting, "tiktok": waiting]),
            Post(requestId: "demo-noodles", status: done ? "published" : "publishing", title: "Chilli oil noodles in ten minutes", scheduledDate: nil, createdAt: at(-2),
                 results: ["youtube": done ? live("https://www.youtube.com/shorts/sampleNood1") : sending,
                           "tiktok": live("https://www.tiktok.com/@samplekitchen/video/7000000000000000001"),
                           "instagram": done ? live("https://www.instagram.com/reel/sampleNoodles/") : waiting]),
            Post(requestId: "demo-kaya", status: "published", title: "Kaya toast, the way my grandmother made it", scheduledDate: at(-60 * 5), createdAt: at(-60 * 30),
                 results: ["youtube": live("https://www.youtube.com/watch?v=sampleKaya1"),
                           "tiktok": live("https://www.tiktok.com/@samplekitchen/video/7000000000000000002"),
                           "instagram": live("https://www.instagram.com/reel/sampleKaya/")]),
            Post(requestId: "demo-class", status: "published", title: "Our weekend baking class opens for sign-ups on Friday", scheduledDate: nil, createdAt: at(-60 * 50),
                 results: ["facebook": live("https://www.facebook.com/samplekitchen/posts/1001"),
                           "linkedin": live("https://www.linkedin.com/feed/update/urn:li:share:7000000000000000003")]),
            Post(requestId: "demo-laksa", status: "partial", title: "Laksa paste from scratch", scheduledDate: at(-60 * 26), createdAt: at(-60 * 28),
                 results: ["youtube": live("https://www.youtube.com/watch?v=sampleLaksa"),
                           "tiktok": live("https://www.tiktok.com/@samplekitchen/video/7000000000000000004"),
                           "instagram": PostResult(status: "failed", error: "Instagram needs you to connect your account again.")]),
        ]
    }
}
