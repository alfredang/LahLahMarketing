import SwiftUI

struct SignInView: View {
    private enum Step { case email, code, password }
    private enum Field { case email, code, password }

    @Environment(AppModel.self) private var model
    @State private var step = Step.email
    @State private var email = ""
    @State private var code = ""
    @State private var password = ""
    @State private var busy = false
    @State private var error: String?
    @FocusState private var focus: Field?
    @State private var size = CGSize.zero
    @ScaledMetric(relativeTo: .largeTitle) private var titleSize = 38

    var body: some View {
        ScrollViewReader { reader in
            ScrollView {
                Group {
                    // An iPad on its side. Judged by width alone: the height shrinks with the keyboard.
                    if size.width >= 1000 {
                        HStack(spacing: 56) {
                            VStack(alignment: .leading, spacing: 24) { welcome; form }.frame(maxWidth: 460)
                            SamplePostCard().frame(maxWidth: 420)
                        }
                        .frame(minHeight: max(0, size.height - 48))
                    } else {
                        VStack(alignment: .leading, spacing: 24) { welcome; SamplePostCard(); form }.frame(maxWidth: 520)
                    }
                }
                .padding(24)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            // Brings the whole form above the keyboard, not just the box being typed in.
            .onChange(of: focus) { _, new in
                if new != nil && size.width < 1000 { withAnimation { reader.scrollTo("form", anchor: .top) } }
            }
        }
        .background(Theme.background)
        .onGeometryChange(for: CGSize.self) { $0.size } action: { size = $0 }
        .onChange(of: code) { _, new in if new.count == 6 && !busy { submit() } }
    }

    private var welcome: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 10) {
                LogoMark(size: 38)
                Text("LahLah \(Text("Marketing").foregroundStyle(Theme.accent))").font(.title3.bold())
            }
            .padding(.bottom, 4)
            Text("See it go live")
                .font(.system(size: titleSize, weight: .heavy)).tracking(-0.8)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
            Text("Follow the videos and posts you send with LahLah Post, and get each YouTube, TikTok and Instagram link once it's up.")
                .foregroundStyle(Theme.muted).fixedSize(horizontal: false, vertical: true)
        }
    }

    private var form: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let notice = model.signInNotice { Text(notice).font(.callout) }
            if step == .code {
                Text("We sent a 6-digit code to \(address).")
                TextField("6-digit code", text: $code, prompt: hint("6-digit code"))
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .font(.title2.monospacedDigit()).focused($focus, equals: .code).signInBox()
                    .accessibilityIdentifier("code")
            } else {
                TextField("Email", text: $email, prompt: hint("The email you use for LahLah Post"))
                    .keyboardType(.emailAddress).textContentType(.username)
                    .textInputAutocapitalization(.never).autocorrectionDisabled()
                    .focused($focus, equals: .email).signInBox()
                    .accessibilityIdentifier("email")
                if step == .password {
                    SecureField("Password", text: $password, prompt: hint("Password"))
                        .textContentType(.password).focused($focus, equals: .password).signInBox()
                        .accessibilityIdentifier("password")
                }
            }
            if let error { Text(error).font(.callout).foregroundStyle(Theme.danger).accessibilityIdentifier("error") }
            Button(action: submit) {
                if busy { ProgressView() } else { Text(step == .email ? "Email me a code" : "Sign in") }
            }
            .buttonStyle(PrimaryButton())
            .disabled(busy || !ready)
            .accessibilityIdentifier("submit")

            Button(alternative) {
                error = nil
                code = ""
                step = step == .email ? .password : .email
                focus = .email
            }
            .font(.callout.weight(.medium)).frame(minHeight: 44).disabled(busy)

            Button("Look around with sample posts") { model.startDemo() }
                .font(.callout.weight(.medium)).frame(minHeight: 44).disabled(busy)
                .accessibilityIdentifier("demo")

            Text("New here? Signing in with a code makes your LahLah Post account. By continuing you agree to the [Terms](\(Config.terms.absoluteString)) and [Privacy Policy](\(Config.privacy.absoluteString)).")
                .font(.footnote).foregroundStyle(Theme.muted)
        }
        .id("form")
    }

    private func hint(_ text: String) -> Text { Text(text).foregroundStyle(Theme.muted) }
    private var address: String { email.trimmingCharacters(in: .whitespacesAndNewlines) }

    private var alternative: String {
        switch step {
        case .email: "Use a password instead"
        case .code: "Use another email"
        case .password: "Email me a code instead"
        }
    }

    private var ready: Bool {
        switch step {
        case .email: address.contains("@")
        case .code: code.count == 6
        case .password: address.contains("@") && !password.isEmpty
        }
    }

    private func submit() {
        busy = true
        error = nil
        Task {
            defer { busy = false }
            do {
                switch step {
                case .email:
                    try await model.api.requestCode(email: address)
                    step = .code
                    focus = .code
                case .code:
                    try await model.api.verify(email: address, code: code)
                    model.signedIn()
                case .password:
                    try await model.api.logIn(email: address, password: password)
                    model.signedIn()
                }
            } catch is CancellationError {
            } catch let e {
                error = e.localizedDescription
                // An empty box is ready for another try.
                if step == .code { code = "" }
            }
        }
    }
}

/// What the app does, in one picture: a post with its three links up.
private struct SamplePostCard: View {
    var body: some View {
        Card {
            Text("Chilli oil noodles in ten minutes").font(.headline)
            ForEach(["youtube", "tiktok", "instagram"], id: \.self) { n in
                HStack(spacing: 12) {
                    NetworkIcon(platform: n, size: 24)
                    Text(Network.name(n))
                    Spacer()
                    Label("Live", systemImage: "checkmark.circle.fill").font(.subheadline.weight(.semibold)).foregroundStyle(Theme.success)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Example: a video that is live on YouTube, TikTok and Instagram")
    }
}

private extension View {
    /// A white box with an edge, so it can't be taken for the greyed-out button below it.
    func signInBox() -> some View {
        padding(14)
            .background(Theme.card, in: .rect(cornerRadius: 14, style: .continuous))
            .overlay { RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Theme.muted.opacity(0.55)) }
    }
}
