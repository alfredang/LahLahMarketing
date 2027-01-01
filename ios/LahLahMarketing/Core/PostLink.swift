import Foundation

/// A link the app is willing to open: https, and on the network's own site.
struct PostLink: Equatable {
    let platform: String
    let url: URL

    static let hosts: [String: [String]] = [
        "youtube": ["youtube.com", "youtu.be"],
        "tiktok": ["tiktok.com"],
        "instagram": ["instagram.com"],
        "facebook": ["facebook.com", "fb.watch"],
        "linkedin": ["linkedin.com"],
        "threads": ["threads.net", "threads.com"],
        "x": ["x.com", "twitter.com"],
        "bluesky": ["bsky.app"],
        "pinterest": ["pinterest.com"],
        "reddit": ["reddit.com"],
        "telegram": ["t.me"],
        "devto": ["dev.to"],
    ]

    init?(platform: String, _ text: String?) {
        guard let text, let c = URLComponents(string: text), c.scheme?.lowercased() == "https",
              c.user == nil, c.password == nil, c.port == nil || c.port == 443,
              let host = c.host?.lowercased(), let allowed = Self.hosts[platform],
              allowed.contains(where: { host == $0 || host.hasSuffix(".\($0)") }),
              // The server answers with the home page when a network gives no link to the post.
              c.path.trimmingCharacters(in: ["/"]).isEmpty == false,
              let url = c.url else { return nil }
        self.platform = platform
        self.url = url
    }

    /// TikTok sometimes names the account only, while it is still preparing the video.
    var isProfileOnly: Bool {
        platform == "tiktok" && url.pathComponents.count == 2 && url.lastPathComponent.hasPrefix("@")
    }
}

extension Post {
    func link(_ platform: String) -> PostLink? {
        guard let r = results[platform], r.state == .live else { return nil }
        return PostLink(platform: platform, r.url)
    }
}
