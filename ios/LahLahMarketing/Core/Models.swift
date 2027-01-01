import Foundation

/// The networks the app has an icon for. Any other one a post used is shown by name.
enum Network: String, CaseIterable, Sendable {
    case youtube, tiktok, instagram, facebook, linkedin

    private static let names = [
        "youtube": "YouTube", "tiktok": "TikTok", "instagram": "Instagram", "facebook": "Facebook", "linkedin": "LinkedIn",
        "x": "X", "google_business": "Google Business", "devto": "Dev.to", "wordpress": "WordPress",
    ]
    static func name(_ id: String) -> String { names[id] ?? id.replacingOccurrences(of: "_", with: " ").capitalized }
}

struct PostResult: Codable, Equatable, Sendable {
    let status: String
    var url: String?
    var error: String?

    enum State: Equatable { case waiting, publishing, live, failed }
    var state: State {
        switch status {
        case "published": .live
        case "failed": .failed
        case "publishing": .publishing
        default: .waiting
        }
    }
}

struct Post: Codable, Identifiable, Equatable, Sendable {
    let requestId: String
    let status: String
    let title: String
    let scheduledDate: String?
    let createdAt: String
    let results: [String: PostResult]

    var id: String { requestId }
    enum CodingKeys: String, CodingKey {
        case requestId = "request_id", status, title, scheduledDate = "scheduled_date", createdAt = "created_at", results
    }

    var heading: String { title.isEmpty ? "Untitled" : title }
    /// When it goes out, or when it was sent.
    var date: Date { (scheduledDate ?? createdAt).isoDate ?? .distantPast }

    /// YouTube, TikTok and Instagram first, then whatever else the post used.
    var orderedResults: [(platform: String, result: PostResult)] {
        let order = Network.allCases.map(\.rawValue)
        return results
            .sorted { (order.firstIndex(of: $0.key) ?? 99, $0.key) < (order.firstIndex(of: $1.key) ?? 99, $1.key) }
            .map { ($0.key, $0.value) }
    }
    func platforms(_ state: PostResult.State) -> [String] { orderedResults.filter { $0.result.state == state }.map(\.platform) }

    /// The server doesn't say what kind of post it is. YouTube and TikTok mean a video.
    var noun: String { results.keys.contains { $0 == "youtube" || $0 == "tiktok" } ? "video" : "post" }
}

extension String {
    /// The server writes dates with milliseconds.
    var isoDate: Date? { try? Date(self, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)) }
}
