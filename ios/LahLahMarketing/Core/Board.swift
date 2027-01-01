import Foundation

/// The four groups on the Posts screen, and how often to look again. Android's Board.kt mirrors this file.
struct Board: Equatable {
    enum Group: String, CaseIterable, Identifiable {
        case comingUp = "Coming up", publishing = "Publishing now", live = "Live", attention = "Needs attention"
        var id: String { rawValue }

        /// Nil for a draft: nothing has been sent, so there is nothing to follow.
        static func of(_ post: Post) -> Group? {
            switch post.status {
            case "scheduled": .comingUp
            case "publishing", "pending", "queued": .publishing
            case "published": .live
            case "partial", "failed": .attention
            default: nil
            }
        }
    }

    let sections: [(group: Group, posts: [Post])]
    static func == (a: Board, b: Board) -> Bool { a.sections.map(\.group) == b.sections.map(\.group) && a.sections.map(\.posts) == b.sections.map(\.posts) }

    init(_ posts: [Post]) {
        let grouped = Dictionary(grouping: posts) { Group.of($0) }
        sections = Group.allCases.compactMap { g in
            guard let found = grouped[g], !found.isEmpty else { return nil }
            // The next one to go out first; everything else newest first.
            return (g, found.sorted { g == .comingUp ? $0.date < $1.date : $0.date > $1.date })
        }
    }

    func posts(_ g: Group) -> [Post] { sections.first { $0.group == g }?.posts ?? [] }

    /// Seconds until the open app looks again: quickly while something is publishing, slowly otherwise.
    static func nextLook(_ posts: [Post], now: Date) -> TimeInterval {
        if posts.contains(where: { Group.of($0) == .publishing }) { return 15 }
        let next = posts.filter { Group.of($0) == .comingUp }.map { $0.date.timeIntervalSince(now) + 2 }.min() ?? 120
        return min(max(next, 15), 120)
    }

    /// The earliest time worth checking while the app is closed. The phone decides the real time.
    static func nextBackgroundCheck(_ posts: [Post], now: Date) -> Date {
        let soon = now.addingTimeInterval(15 * 60), later = now.addingTimeInterval(6 * 3600)
        if posts.contains(where: { Group.of($0) == .publishing }) { return soon }
        guard let next = posts.filter({ Group.of($0) == .comingUp }).map(\.date).min() else { return later }
        // Publishing takes a few minutes, so a check right on time would be too early.
        return min(max(next.addingTimeInterval(5 * 60), soon), later)
    }

    static func countdown(to date: Date, now: Date) -> String {
        let minutes = Int((date.timeIntervalSince(now) / 60).rounded(.up))
        switch minutes {
        case ..<1: return "any moment now"
        case ..<60: return "in \(minutes) min"
        case ..<1440: return minutes % 60 == 0 ? "in \(minutes / 60) h" : "in \(minutes / 60) h \(minutes % 60) min"
        default:
            let days = minutes / 1440, hours = minutes % 1440 / 60
            return "in \(days) day\(days == 1 ? "" : "s")" + (hours > 0 && days < 7 ? " \(hours) h" : "")
        }
    }
}

extension Post {
    /// The line under the title in the list.
    func summary(now: Date) -> String {
        func names(_ s: PostResult.State) -> String { platforms(s).map(Network.name).formatted(.list(type: .and).locale(Locale(identifier: "en_GB"))) }
        let live = platforms(.live), failed = platforms(.failed)
        switch Board.Group.of(self) {
        case .comingUp: return "Goes out \(Board.countdown(to: date, now: now))"
        case .publishing: return live.isEmpty ? "Sending to \(results.count) network\(results.count == 1 ? "" : "s")" : "\(live.count) of \(results.count) live so far"
        case .live: return live.isEmpty ? "Live" : "Live on \(names(.live))"
        case .attention:
            if failed.isEmpty { return "Something went wrong" }
            return live.isEmpty ? "Failed on \(names(.failed))" : "Live on \(names(.live)), failed on \(names(.failed))"
        case nil: return "Draft"
        }
    }
}
