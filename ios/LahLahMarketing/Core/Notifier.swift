import UserNotifications

/// Notifications the phone shows by itself. There is no push server: they appear when a check finds a new link.
@MainActor
final class Notifier: NSObject, UNUserNotificationCenterDelegate {
    /// Called with the post's id when a notification is tapped.
    var opened: (String) -> Void = { _ in }

    override init() {
        super.init()
        UNUserNotificationCenter.current().delegate = self
    }

    func ask() async -> Bool { (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false }
    func allowed() async -> Bool { await UNUserNotificationCenter.current().notificationSettings().authorizationStatus == .authorized }

    func tell(_ news: [LinkWatch.News]) async {
        for n in news {
            let c = UNMutableNotificationContent()
            c.title = n.title
            c.body = n.post.heading
            c.sound = .default
            c.userInfo = ["post": n.post.id]
            let id = "\(n.post.id)|\(n.platforms.joined(separator: ","))"
            try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: c, trigger: nil))
        }
    }

    func clear() { UNUserNotificationCenter.current().removeAllDeliveredNotifications() }

    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .list, .sound] }
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
        guard let id = r.notification.request.content.userInfo["post"] as? String else { return }
        await MainActor.run { opened(id) }
    }
}
