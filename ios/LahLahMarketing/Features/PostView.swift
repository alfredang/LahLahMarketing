import SwiftUI

struct PostView: View {
    let id: String
    @Environment(AppModel.self) private var model

    var body: some View {
        ScrollView {
            if let post = model.post(id) {
                VStack(alignment: .leading, spacing: 12) {
                    Text(post.heading).font(.title2.bold()).accessibilityAddTraits(.isHeader)
                    TimelineView(.periodic(from: .now, by: 20)) { time in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(post.summary(now: time.date)).fontWeight(.semibold)
                            Text("\(post.scheduledDate == nil ? "Sent" : "Scheduled for") \(post.date.formatted(date: .complete, time: .shortened))").foregroundStyle(Theme.muted)
                        }
                        .font(.subheadline)
                    }
                    .padding(.bottom, 8)
                    ForEach(post.orderedResults, id: \.platform) { NetworkCard(post: post, platform: $0.platform, result: $0.result) }
                    if Board.Group.of(post) == .attention {
                        Text("To send it again, open [LahLah Post](\(Config.server.absoluteString)).").font(.footnote).foregroundStyle(Theme.muted).padding(.top, 4)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .readable()
                .padding(16)
            } else if model.posts == nil && model.problem == nil {
                // Opened from a notification, before the list has arrived.
                ProgressView().padding(.top, 120).frame(maxWidth: .infinity)
            } else {
                ContentUnavailableView("This post isn't in your newest 30", systemImage: "play.slash", description: Text("Look for it in History on the LahLah Post website."))
                    .padding(.top, 60)
            }
        }
        .background(Theme.background)
        .navigationTitle("Post")
        .navigationBarTitleDisplayMode(.inline)
        .refreshable { await model.load() }
    }
}

private struct NetworkCard: View {
    let post: Post
    let platform: String
    let result: PostResult
    @Environment(AppModel.self) private var model
    @Environment(\.openURL) private var openURL
    @State private var copied = false
    @State private var sample = false

    var body: some View {
        let link = post.link(platform)
        Card {
            HStack(spacing: 12) {
                NetworkIcon(platform: platform, size: 28)
                VStack(alignment: .leading, spacing: 2) {
                    Text(Network.name(platform)).font(.headline)
                    Label(state.text, systemImage: state.icon).font(.subheadline.weight(.semibold)).foregroundStyle(state.colour)
                }
            }
            .accessibilityElement(children: .combine)
            if result.state == .failed { Text(API.forPhone(result.error) ?? "\(Network.name(platform)) didn't say why.").font(.subheadline) }
            if let link {
                if link.isProfileOnly { Text("TikTok hasn't given this video its own link yet. This one opens your profile.").font(.subheadline).foregroundStyle(Theme.muted) }
                Text(link.url.absoluteString).font(.footnote.monospaced()).foregroundStyle(Theme.muted).lineLimit(2).truncationMode(.middle).textSelection(.enabled)
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 10) { actions(link) }
                    VStack(alignment: .leading, spacing: 10) { actions(link) }
                }
            } else if result.state == .live {
                Text(result.url == nil || PostLink.hosts[platform] != nil ? "\(Network.name(platform)) hasn't given a link to this post. Look for it in the \(Network.name(platform)) app." : "Open this one from History on the LahLah Post website.")
                    .font(.subheadline).foregroundStyle(Theme.muted)
            }
        }
        .alert("This is a sample post", isPresented: $sample) { Button("OK", role: .cancel) {} } message: { Text("With your own posts, this opens \(Network.name(platform)).") }
    }

    @ViewBuilder private func actions(_ link: PostLink) -> some View {
        let name = Network.name(platform)
        Button { if model.phase == .demo { sample = true } else { openURL(link.url) } } label: { Label("Open", systemImage: "arrow.up.right") .frame(minHeight: 30) }
            .buttonStyle(.borderedProminent).tint(Theme.solid)
            .accessibilityLabel("Open on \(name)").accessibilityIdentifier("open-\(platform)")
        Button {
            UIPasteboard.general.string = link.url.absoluteString
            copied = true
            UIAccessibility.post(notification: .announcement, argument: "Link copied")
            Task { try? await Task.sleep(for: .seconds(4)); copied = false }
        } label: { Label(copied ? "Copied" : "Copy link", systemImage: copied ? "checkmark" : "doc.on.doc").frame(minHeight: 30) }
            .buttonStyle(.bordered).accessibilityIdentifier("copy-\(platform)")
        ShareLink(item: link.url, subject: Text(post.heading)) { Label("Share", systemImage: "square.and.arrow.up").frame(minHeight: 30) }
            .buttonStyle(.bordered).accessibilityIdentifier("share-\(platform)")
    }

    private var state: (text: String, icon: String, colour: Color) {
        switch result.state {
        case .waiting: ("Waiting", "clock", Theme.muted)
        case .publishing: ("Publishing", "arrow.up.circle", Theme.accent)
        case .live: ("Live", "checkmark.circle.fill", Theme.success)
        case .failed: ("Failed", "exclamationmark.triangle.fill", Theme.danger)
        }
    }
}
