import SwiftUI

struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @AppStorage(ThemeChoice.key) private var theme = ThemeChoice.light
    @State private var confirmSignOut = false
    @State private var confirmDelete = false
    @State private var blocked = false
    @State private var busy = false
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                Group {
                    Section("Account") {
                        if model.phase == .demo {
                            Text("You're looking at sample posts.")
                            Button("Sign in with your own account") { model.signOut() }
                        } else {
                            Text(model.email.isEmpty ? "Signed in" : model.email).textSelection(.enabled)
                            Button("Sign out") { confirmSignOut = true }.accessibilityIdentifier("sign-out")
                        }
                    }
                    Section("Theme") {
                        Picker("Theme", selection: $theme) { ForEach(ThemeChoice.allCases) { Text($0.label).tag($0) } }
                            .pickerStyle(.segmented).labelsHidden()
                    }
                    Section {
                        Toggle("Tell me when a link is live", isOn: Binding(get: { model.notify == true }, set: { on in
                            Task { if await !model.setNotify(on) { blocked = true } }
                        }))
                        .tint(Theme.solid).accessibilityIdentifier("notify")
                    } header: { Text("Notifications") } footer: {
                        Text("While the app is closed, your phone decides when it may check for new links. That can be minutes or hours after your video goes up. Open the app to check right away.")
                    }
                    Section {
                        Link("Get it for Mac or Windows", destination: Config.desktop)
                        ShareLink("Send the link to your computer", item: Config.desktop)
                    } header: { Text("LahLah Marketing on your computer") } footer: {
                        Text("Find an idea, write the script, make the video and schedule it there. Follow it here.")
                    }
                    Section("About") {
                        Text("LahLah Marketing shows what LahLah Post has sent and where it went live. Made by Tertiary Infotech Academy in Singapore.")
                        Link("Privacy Policy", destination: Config.privacy)
                        Link("Terms", destination: Config.terms)
                        Link("Email support", destination: Config.support)
                        LabeledContent("Version", value: Config.version)
                    }
                    if model.phase == .signedIn {
                        Section {
                            Button("Delete account", role: .destructive) { confirmDelete = true }.accessibilityIdentifier("delete-account")
                        } footer: {
                            Text("This deletes your whole LahLah Post account: connected channels, scheduled posts and history. Posts already on your channels stay there.")
                        }
                    }
                }
                .listRowBackground(Theme.card)
            }
            .disabled(busy)
            .scrollContentBackground(.hidden)
            .background(Theme.background)
            .navigationTitle("Settings")
        }
        .errorAlert($error)
        .alert("Notifications are blocked", isPresented: $blocked) {
            Button("Open phone settings") { if let u = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(u) } }
            Button("Not now", role: .cancel) {}
        } message: { Text("Allow them for LahLah Marketing in your phone's settings, then turn this on.") }
        .confirmationDialog("Sign out of LahLah Marketing?", isPresented: $confirmSignOut, titleVisibility: .visible) { Button("Sign out", role: .destructive) { model.signOut() } }
        .alert("Delete your account?", isPresented: $confirmDelete) {
            Button("Cancel", role: .cancel) {}
            Button("Delete account", role: .destructive) { busy = true; Task { error = await model.deleteAccount(); busy = false } }
        } message: { Text("Your LahLah Post account, channels, scheduled posts and history are deleted now. This can't be undone.") }
    }
}
