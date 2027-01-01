import SwiftUI

struct PostsView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        @Bindable var model = model
        NavigationStack(path: $model.path) {
            Group {
                if let posts = model.posts { list(Board(posts)) } else if let problem = model.problem { unreachable(problem) } else { ProgressView("Getting your posts") }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Theme.background)
            .navigationTitle("Posts")
            .navigationDestination(for: String.self) { PostView(id: $0) }
        }
    }

    private func list(_ board: Board) -> some View {
        ScrollViewReader { reader in
            ScrollView {
                // Keeps the countdowns moving between checks.
                TimelineView(.periodic(from: .now, by: 20)) { time in
                    VStack(alignment: .leading, spacing: 12) {
                        if model.phase == .demo { SampleNotice() }
                        if let problem = model.problem { Text("\(problem) This is how things were at \(model.updated?.formatted(date: .omitted, time: .shortened) ?? "the last check").").font(.callout).foregroundStyle(Theme.danger) }
                        attentionBanner(board, reader)
                        if model.notify == nil && !board.sections.isEmpty { NotifyOffer() }
                        ForEach(board.sections, id: \.group) { section in
                            Text(section.group.rawValue).font(.title3.bold()).padding(.top, 10)
                                .accessibilityAddTraits(.isHeader).id(section.group)
                            ForEach(section.posts) { post in
                                NavigationLink(value: post.id) { PostRow(post: post, group: section.group, now: time.date) }
                                    .buttonStyle(.plain).accessibilityIdentifier("post-\(post.id)")
                            }
                        }
                        if board.sections.isEmpty { empty } else {
                            Text("Your 30 newest posts. Times are in your phone's time zone.").font(.footnote).foregroundStyle(Theme.muted).padding(.top, 8)
                        }
                    }
                    .readable()
                    .padding(16)
                }
            }
            .refreshable { await model.load() }
        }
    }

    /// The group that needs attention is last, so a long list would hide it.
    @ViewBuilder private func attentionBanner(_ board: Board, _ reader: ScrollViewProxy) -> some View {
        let count = board.posts(.attention).count
        if count > 0 && board.sections.count > 1 {
            Button { withAnimation { reader.scrollTo(Board.Group.attention, anchor: .top) } } label: {
                HStack {
                    Image(systemName: "exclamationmark.triangle.fill")
                    Text(count == 1 ? "1 post needs attention" : "\(count) posts need attention").fontWeight(.semibold)
                    Spacer()
                    Image(systemName: "chevron.down")
                }
                .foregroundStyle(Theme.danger)
                .padding(14)
                .background(Theme.danger.opacity(0.12), in: .rect(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("attention")
        }
    }

    private var empty: some View {
        ContentUnavailableView {
            Label("Nothing sent yet", systemImage: "play.rectangle.on.rectangle")
        } description: {
            Text("Send or schedule a video with LahLah Post, and it shows up here with its links.")
        }
        .padding(.top, 60)
    }

    private func unreachable(_ problem: String) -> some View {
        ContentUnavailableView {
            Label("Can't get your posts", systemImage: "wifi.slash")
        } description: { Text(problem) } actions: {
            Button("Try again") { Task { await model.load() } }.buttonStyle(.borderedProminent).tint(Theme.solid)
        }
    }
}

struct PostRow: View {
    let post: Post
    let group: Board.Group
    let now: Date

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 8) {
                Text(post.heading).font(.headline).lineLimit(3).multilineTextAlignment(.leading)
                HStack(spacing: 8) { ForEach(post.orderedResults, id: \.platform) { NetworkIcon(platform: $0.platform, size: 20) } }
                Text(post.summary(now: now)).font(.subheadline.weight(.semibold)).foregroundStyle(colour)
                Text(when).font(.subheadline).foregroundStyle(Theme.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if group == .publishing { ProgressView().accessibilityHidden(true) }
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Theme.muted).padding(.top, 4).accessibilityHidden(true)
        }
        .padding(16)
        .background(Theme.card, in: .rect(cornerRadius: 20, style: .continuous))
        .contentShape(.rect)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(post.heading). \(post.platforms.map(Network.name).formatted()). \(post.summary(now: now)). \(when)")
        .accessibilityAddTraits(.isButton)
    }

    private var when: String { post.date.formatted(.dateTime.weekday().day().month().hour().minute()) }
    private var colour: Color {
        switch group {
        case .comingUp, .publishing: Theme.accent
        case .live: Theme.success
        case .attention: Theme.danger
        }
    }
}

private extension Post { var platforms: [String] { orderedResults.map(\.platform) } }

/// Asked once, in the app's own words, before the phone's own question.
private struct NotifyOffer: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        Card(title: "Hear when a link is up?") {
            Text("A notification when your video goes live. Your phone decides when this app may check, so it can come some time after.")
                .font(.subheadline).foregroundStyle(Theme.muted)
            HStack(spacing: 12) {
                Button("Notify me") { Task { _ = await model.setNotify(true) } }.buttonStyle(.borderedProminent).tint(Theme.solid).accessibilityIdentifier("notify-yes")
                Button("Not now") { model.dismissNotifyOffer() }.buttonStyle(.bordered).accessibilityIdentifier("notify-no")
            }
        }
    }
}

struct SampleNotice: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        HStack {
            Text("These are sample posts.").font(.subheadline)
            Spacer()
            Button("Sign in") { model.signOut() }.font(.subheadline.weight(.semibold)).frame(minHeight: 44).accessibilityIdentifier("leave-demo")
        }
        .padding(.horizontal, 14).padding(.vertical, 2)
        .background(Theme.ember.opacity(0.16), in: .rect(cornerRadius: 14, style: .continuous))
    }
}
