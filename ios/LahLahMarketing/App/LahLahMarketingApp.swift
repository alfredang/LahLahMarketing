import SwiftUI

@main
struct LahLahMarketingApp: App {
    @State private var model = AppModel()
    @AppStorage(ThemeChoice.key) private var theme = ThemeChoice.light
    @Environment(\.scenePhase) private var scene

    var body: some Scene {
        WindowGroup {
            Group {
                if model.phase == .signedOut { SignInView() } else { MainTabs() }
            }
            .environment(model)
            .tint(Theme.accent)
            .preferredColorScheme(theme.scheme)
        }
        .onChange(of: scene) { _, now in
            if now == .background { model.scheduleCheck() }
            if now == .active { Task { await model.checkPermission() } }
        }
        .backgroundTask(.appRefresh(AppModel.refreshTask)) { await model.backgroundCheck() }
    }
}

struct MainTabs: View {
    @Environment(AppModel.self) private var model
    @Environment(\.scenePhase) private var scene

    var body: some View {
        @Bindable var model = model
        TabView(selection: $model.tab) {
            PostsView().tabItem { Label("Posts", systemImage: "play.rectangle.on.rectangle") }.tag(AppModel.Tab.posts)
            SettingsView().tabItem { Label("Settings", systemImage: "gearshape") }.tag(AppModel.Tab.settings)
        }
        // Starts again each time the app comes back to the front, and stops when it leaves.
        .task(id: scene == .active) { if scene == .active { await model.watch() } }
    }
}
