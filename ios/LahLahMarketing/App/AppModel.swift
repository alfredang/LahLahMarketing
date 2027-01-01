import BackgroundTasks
import SwiftUI

@MainActor @Observable
final class AppModel {
    enum Phase { case signedOut, signedIn, demo }
    enum Tab { case posts, settings }
    static let refreshTask = "com.tertiaryinfotech.lahlahmarketing.refresh"

    let api = API()
    private let notifier = Notifier()
    private(set) var phase = Phase.signedOut
    private(set) var email = ""
    /// Nil until the first answer arrives.
    private(set) var posts: [Post]?
    private(set) var updated: Date?
    /// Why the last look failed. The list keeps what it had.
    private(set) var problem: String?
    /// Shown once on the sign-in screen after a session ends by itself.
    private(set) var signInNotice: String?
    var tab = Tab.posts
    /// The post on screen, by id.
    var path: [String] = []

    /// What the user chose in Settings. Nil until they choose.
    private(set) var notify: Bool? = UserDefaults.standard.object(forKey: "notify") as? Bool {
        didSet { UserDefaults.standard.set(notify, forKey: "notify") }
    }

    private var demoStart = Date.now
    private var demoWatch = LinkWatch()
    /// Changes on every sign-in and sign-out, so a late answer can't land in the wrong account.
    private var session = 0

    init() {
        #if DEBUG
        let env = ProcessInfo.processInfo.environment
        if env["LAHLAH_RESET"] == "1" {
            api.store.save(nil)
            LinkWatch.forget()
            notify = nil
        }
        if env["LAHLAH_DEMO"] == "1" { startDemo() }
        #endif
        notifier.opened = { [weak self] id in
            self?.tab = .posts
            self?.path = [id]
        }
        if phase != .demo, api.store.token != nil { phase = .signedIn }
    }

    func post(_ id: String) -> Post? { posts?.first { $0.id == id } }

    // MARK: Account

    func signedIn() {
        reset()
        phase = .signedIn
    }

    func startDemo() {
        reset()
        demoStart = .now
        demoWatch = LinkWatch()
        phase = .demo
        email = DemoPosts.email
        posts = DemoPosts.make(start: demoStart, now: .now)
        updated = .now
        _ = demoWatch.look(at: posts ?? [])
    }

    func signOut(notice: String? = nil) {
        if phase == .signedIn {
            api.store.save(nil)
            LinkWatch.forget()
        }
        BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: Self.refreshTask)
        notifier.clear()
        reset()
        phase = .signedOut
        signInNotice = notice
    }

    func deleteAccount() async -> String? {
        do { try await api.deleteAccount(); signOut(); return nil } catch APIError.signedOut { expire(); return nil } catch { return error.localizedDescription }
    }

    private func reset() {
        session += 1
        posts = nil
        updated = nil
        problem = nil
        signInNotice = nil
        email = ""
        path = []
        tab = .posts
    }

    private func expire() { signOut(notice: "You've been signed out. Sign in to carry on.") }

    // MARK: Looking for changes

    /// Keeps the list fresh for as long as the app is open.
    func watch() async {
        while !Task.isCancelled && phase != .signedOut {
            await load()
            let wait = problem == nil ? Board.nextLook(posts ?? [], now: .now) : 30
            try? await Task.sleep(for: .seconds(wait))
        }
    }

    func load() async {
        if phase == .demo {
            let fresh = DemoPosts.make(start: demoStart, now: .now)
            posts = fresh
            updated = .now
            await announce(demoWatch.look(at: fresh))
            return
        }
        let mine = session
        do {
            let fresh = try await api.posts()
            guard mine == session else { return }
            posts = fresh
            updated = .now
            problem = nil
            await remember(fresh)
            if mine == session, email.isEmpty, let address = try? await api.email(), mine == session { email = address }
        } catch APIError.signedOut {
            if mine == session { expire() }
        } catch is CancellationError {
        } catch {
            if mine == session { problem = error.localizedDescription }
        }
    }

    /// Links are remembered even with notifications off, so turning them on doesn't announce old ones.
    private func remember(_ fresh: [Post]) async {
        var seen = LinkWatch.saved()
        let news = seen.look(at: fresh)
        seen.save()
        await announce(news)
    }

    private func announce(_ news: [LinkWatch.News]) async {
        if notify == true, !news.isEmpty { await notifier.tell(news) }
    }

    // MARK: Notifications

    /// Returns false when the phone itself is set to block them.
    func setNotify(_ on: Bool) async -> Bool {
        if on {
            guard await notifier.ask() else { notify = false; return false }
        }
        notify = on
        if !on { BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: Self.refreshTask) }
        return true
    }
    func dismissNotifyOffer() { notify = false }

    /// Catches permission taken away in the phone's own settings.
    func checkPermission() async {
        if notify == true, await !notifier.allowed() { notify = false }
    }

    /// Asks the phone to wake the app later. The phone picks the moment.
    func scheduleCheck(after date: Date? = nil) {
        guard phase == .signedIn, notify == true else { return }
        let request = BGAppRefreshTaskRequest(identifier: Self.refreshTask)
        request.earliestBeginDate = date ?? Board.nextBackgroundCheck(posts ?? [], now: .now)
        try? BGTaskScheduler.shared.submit(request)
    }

    func backgroundCheck() async {
        guard phase == .signedIn else { return }
        // Booked first, in case the phone stops this check early.
        scheduleCheck(after: .now.addingTimeInterval(30 * 60))
        await load()
        if problem == nil { scheduleCheck() }
    }
}
