import XCTest
@testable import LahLahMarketing

final class MarketingTests: XCTestCase {
    private let now = Date(timeIntervalSince1970: 1_800_000_000)
    private func iso(_ seconds: TimeInterval) -> String { now.addingTimeInterval(seconds).ISO8601Format(.init(includingFractionalSeconds: true)) }
    private func post(_ id: String, _ status: String, scheduled: TimeInterval? = nil, created: TimeInterval = 0, _ results: [String: PostResult] = [:]) -> Post {
        Post(requestId: id, status: status, title: id, scheduledDate: scheduled.map(iso), createdAt: iso(created), results: results)
    }
    private func live(_ url: String?) -> PostResult { PostResult(status: "published", url: url) }

    // MARK: Grouping

    func testGroupsInOrder() {
        let b = Board([post("f", "failed"), post("l", "published"), post("p", "publishing"), post("s", "scheduled", scheduled: 60), post("d", "draft"), post("x", "partial", created: 5)])
        XCTAssertEqual(b.sections.map(\.group), [.comingUp, .publishing, .live, .attention])
        XCTAssertEqual(b.posts(.attention).map(\.id), ["x", "f"])
        XCTAssertFalse(b.sections.flatMap(\.posts).contains { $0.id == "d" })
    }
    func testSoonestFirstThenNewestFirst() {
        let b = Board([post("late", "scheduled", scheduled: 900), post("soon", "scheduled", scheduled: 60), post("old", "published", created: -900), post("new", "published", created: -60)])
        XCTAssertEqual(b.posts(.comingUp).map(\.id), ["soon", "late"])
        XCTAssertEqual(b.posts(.live).map(\.id), ["new", "old"])
    }
    func testEmptyGroupsAreLeftOut() { XCTAssertTrue(Board([post("d", "draft")]).sections.isEmpty) }
    func testUnknownStatusIsLeftOut() { XCTAssertNil(Board.Group.of(post("z", "archived"))) }

    func testCountdown() {
        func c(_ s: TimeInterval) -> String { Board.countdown(to: now.addingTimeInterval(s), now: now) }
        XCTAssertEqual(c(-30), "any moment now")
        XCTAssertEqual(c(61), "in 2 min")
        XCTAssertEqual(c(3600), "in 1 h")
        XCTAssertEqual(c(8100), "in 2 h 15 min")
        XCTAssertEqual(c(86400 * 1 + 3600 * 3), "in 1 day 3 h")
        XCTAssertEqual(c(86400 * 9 + 3600 * 3), "in 9 days")
    }
    func testSummary() {
        XCTAssertEqual(post("a", "partial", ["youtube": live(nil), "tiktok": live(nil), "instagram": PostResult(status: "failed")]).summary(now: now), "Live on YouTube and TikTok, failed on Instagram")
        XCTAssertEqual(post("a", "published", ["youtube": live(nil), "tiktok": live(nil), "instagram": live(nil)]).summary(now: now), "Live on YouTube, TikTok and Instagram")
        XCTAssertEqual(post("a", "publishing", ["youtube": live(nil), "tiktok": PostResult(status: "pending")]).summary(now: now), "1 of 2 live so far")
        XCTAssertEqual(post("a", "scheduled", scheduled: 600, [:]).summary(now: now), "Goes out in 10 min")
    }

    // MARK: How often to look

    func testLooksEvery15SecondsWhilePublishing() {
        XCTAssertEqual(Board.nextLook([post("p", "publishing"), post("s", "scheduled", scheduled: 5000)], now: now), 15)
        XCTAssertEqual(Board.nextLook([], now: now), 120)
        XCTAssertEqual(Board.nextLook([post("s", "scheduled", scheduled: 60)], now: now), 62, accuracy: 0.1)
        XCTAssertEqual(Board.nextLook([post("s", "scheduled", scheduled: -60)], now: now), 15)
    }
    func testBackgroundCheckTimes() {
        func t(_ p: [Post]) -> TimeInterval { Board.nextBackgroundCheck(p, now: now).timeIntervalSince(now) }
        XCTAssertEqual(t([post("p", "publishing")]), 900)
        XCTAssertEqual(t([post("s", "scheduled", scheduled: 3600)]), 3900, accuracy: 0.1)
        XCTAssertEqual(t([post("s", "scheduled", scheduled: 30)]), 900)
        XCTAssertEqual(t([post("s", "scheduled", scheduled: 86400 * 5)]), 21600)
        XCTAssertEqual(t([]), 21600)
    }

    // MARK: Links

    func testOpensEachNetworksOwnLinks() {
        for (p, u) in [("youtube", "https://www.youtube.com/watch?v=abc"), ("youtube", "https://youtu.be/abc"), ("tiktok", "https://www.tiktok.com/@a/video/1"),
                       ("tiktok", "https://vm.tiktok.com/Zabc/"), ("instagram", "https://www.instagram.com/reel/abc/"), ("facebook", "https://fb.watch/abc"), ("linkedin", "https://www.linkedin.com/feed/update/urn:li:share:1")] {
            XCTAssertEqual(PostLink(platform: p, u)?.url.absoluteString, u, u)
        }
    }
    func testRefusesEverythingElse() {
        for (p, u) in [("youtube", "http://www.youtube.com/watch?v=abc"), ("youtube", "https://www.tiktok.com/@a/video/1"), ("youtube", "https://youtube.com.evil.example/watch"),
                       ("youtube", "https://notyoutube.com/watch"), ("youtube", "https://youtube.com@evil.example/x"), ("youtube", "https://a:b@youtube.com/x"), ("youtube", "https://youtube.com:8443/x"),
                       ("instagram", "https://www.instagram.com/"), ("instagram", "https://www.instagram.com"), ("tiktok", "javascript:alert(1)"), ("tiktok", "tiktok://video/1"), ("tiktok", ""),
                       ("wordpress", "https://blog.example.com/post"), ("unknown", "https://unknown.com/x")] {
            XCTAssertNil(PostLink(platform: p, u), u)
        }
        XCTAssertNil(PostLink(platform: "youtube", nil))
    }
    func testTikTokProfileIsNotedAsSuch() {
        XCTAssertEqual(PostLink(platform: "tiktok", "https://www.tiktok.com/@a")?.isProfileOnly, true)
        XCTAssertEqual(PostLink(platform: "tiktok", "https://www.tiktok.com/@a/video/1")?.isProfileOnly, false)
    }
    func testOnlyLiveResultsHaveALink() {
        XCTAssertNil(post("a", "publishing", ["youtube": PostResult(status: "publishing", url: "https://youtu.be/a")]).link("youtube"))
    }

    // MARK: New links

    private let yt = "https://youtu.be/abc", tt = "https://www.tiktok.com/@a/video/1"

    func testFirstLookOnlyRemembers() {
        var w = LinkWatch()
        XCTAssertTrue(w.look(at: [post("a", "published", ["youtube": live(yt)])]).isEmpty)
        XCTAssertEqual(w.seen, ["a|youtube"])
    }
    func testTellsOnceWhenALinkAppears() {
        var w = LinkWatch()
        _ = w.look(at: [post("a", "publishing", ["youtube": PostResult(status: "publishing"), "tiktok": PostResult(status: "pending")])])
        let one = w.look(at: [post("a", "publishing", ["youtube": live(yt), "tiktok": PostResult(status: "pending")])])
        XCTAssertEqual(one.map(\.title), ["Your video is live on YouTube"])
        let two = w.look(at: [post("a", "published", ["youtube": live(yt), "tiktok": live(tt)])])
        XCTAssertEqual(two.map(\.title), ["Your video is live on TikTok"])
        XCTAssertTrue(w.look(at: [post("a", "published", ["youtube": live(yt), "tiktok": live(tt)])]).isEmpty)
    }
    func testSeveralNetworksMakeOneNotification() {
        var w = LinkWatch(seen: [])
        XCTAssertEqual(w.look(at: [post("a", "published", ["youtube": live(yt), "tiktok": live(tt)])]).map(\.title), ["Your video is live on YouTube and TikTok"])
    }
    func testPostWithoutAVideoNetworkIsCalledAPost() {
        var w = LinkWatch(seen: [])
        XCTAssertEqual(w.look(at: [post("a", "published", ["linkedin": live("https://www.linkedin.com/feed/update/1")])]).map(\.title), ["Your post is live on LinkedIn"])
    }
    func testUnsafeOrMissingLinksAreNotAnnounced() {
        var w = LinkWatch(seen: [])
        XCTAssertTrue(w.look(at: [post("a", "published", ["youtube": live("https://evil.example/x"), "instagram": live("https://www.instagram.com/"), "tiktok": live(nil)])]).isEmpty)
    }
    func testAPostThatLeavesAndComesBackStaysKnown() {
        var w = LinkWatch(seen: ["a|youtube"])
        _ = w.look(at: [])
        XCTAssertTrue(w.look(at: [post("a", "published", ["youtube": live(yt)])]).isEmpty)
    }

    // MARK: Server answers and samples

    func testReadsTheServersPosts() throws {
        let json = #"{"request_id":"r1","status":"partial","title":"T","scheduled_date":null,"created_at":"2027-01-01T02:03:04.567Z","results":{"youtube":{"status":"published","url":"https://youtu.be/a"},"wordpress":{"status":"failed","error":"No"}}}"#
        let p = try JSONDecoder().decode(Post.self, from: Data(json.utf8))
        XCTAssertEqual(p.orderedResults.map(\.platform), ["youtube", "wordpress"])
        XCTAssertNotEqual(p.date, .distantPast)
    }
    func testSessionComesFromTheCookie() {
        XCTAssertEqual(API.sessionToken("sp_session=abc.def; Path=/; HttpOnly"), "abc.def")
        XCTAssertNil(API.sessionToken("other=1"))
    }
    func testSamplesFillEveryGroupAndOneGoesLive() {
        let before = DemoPosts.make(start: now, now: now), after = DemoPosts.make(start: now, now: now.addingTimeInterval(60))
        XCTAssertEqual(Board(before).sections.map(\.group), Board.Group.allCases)
        var w = LinkWatch()
        _ = w.look(at: before)
        XCTAssertEqual(w.look(at: after).map(\.title), ["Your video is live on YouTube and Instagram"])
        for p in after { for r in p.orderedResults where r.result.state == .live { XCTAssertNotNil(p.link(r.platform), "\(p.id) \(r.platform)") } }
    }
}
