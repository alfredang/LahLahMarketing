import Foundation

/// Works out which links are new since the last look. Android's LinkWatch.kt mirrors this file.
struct LinkWatch: Equatable {
    struct News: Equatable {
        let post: Post
        let platforms: [String]
        var title: String { "Your \(post.noun) is live on \(platforms.map(Network.name).formatted(.list(type: .and).locale(Locale(identifier: "en_GB"))))" }
    }

    /// The links already seen, as "post|network"; nil before the first look.
    private(set) var seen: [String]?
    static let limit = 500

    init(seen: [String]? = nil) { self.seen = seen }

    /// Returns what went live since the last look and remembers it. The first look only remembers,
    /// so signing in doesn't announce old posts.
    mutating func look(at posts: [Post]) -> [News] {
        let known = Set(seen ?? [])
        var fresh: [String] = [], news: [News] = []
        for p in posts {
            let new = p.orderedResults.map(\.platform).filter { p.link($0) != nil && !known.contains("\(p.id)|\($0)") }
            fresh += new.map { "\(p.id)|\($0)" }
            if !new.isEmpty { news.append(News(post: p, platforms: new)) }
        }
        let first = seen == nil
        // Links stay remembered after their post leaves the list, so one that comes back isn't announced twice.
        seen = Array(((seen ?? []) + fresh).suffix(Self.limit))
        return first ? [] : news
    }

    private static let key = "seenLinks"
    static func saved() -> LinkWatch { LinkWatch(seen: UserDefaults.standard.stringArray(forKey: key)) }
    func save() { UserDefaults.standard.set(seen, forKey: Self.key) }
    static func forget() { UserDefaults.standard.removeObject(forKey: key) }
}
