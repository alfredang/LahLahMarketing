import SwiftUI

/// The LahLah family look: warm paper, dark ink and one ember accent, with white cards.
enum Theme {
    static let background = Color("Background")
    static let card = Color("Card")
    /// Ember deep or light enough to read as text, for links and live states.
    static let accent = Color("AccentColor")
    /// The brand ember, for button fills. Its text is dark ink: white is too faint on it.
    static let ember = Color(red: 0.910, green: 0.455, blue: 0.231)     // #E8743B
    static let onEmber = Color(red: 0.110, green: 0.106, blue: 0.098)   // #1C1B19
    /// A deeper ember that carries white text in light and dark.
    static let solid = Color(red: 0.698, green: 0.290, blue: 0.094)     // #B24A18
    /// Quieter text that still reads clearly on paper and on cards.
    static let muted = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.722, green: 0.706, blue: 0.667, alpha: 1) : UIColor(red: 0.349, green: 0.341, blue: 0.314, alpha: 1) })
    static let success = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.435, green: 0.839, blue: 0.608, alpha: 1) : UIColor(red: 0.075, green: 0.478, blue: 0.263, alpha: 1) })
    static let danger = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 1, green: 0.604, blue: 0.557, alpha: 1) : UIColor(red: 0.706, green: 0.137, blue: 0.094, alpha: 1) })
}

/// How the app looks. Light unless the user says otherwise, whatever the phone is set to.
enum ThemeChoice: String, CaseIterable, Identifiable {
    case light, dark, system
    static let key = "theme"
    var id: String { rawValue }
    var label: String { rawValue.capitalized }
    var scheme: ColorScheme? {
        switch self {
        case .light: .light
        case .dark: .dark
        case .system: nil
        }
    }
}

/// The mark from the app icon, drawn on the same 24-point grid: a play shape meeting a path that climbs.
/// `scripts/icon/make_icon.swift` draws the same points.
struct MarketingMark: View {
    var size: CGFloat
    var body: some View {
        Canvas { g, box in
            g.scaleBy(x: box.width / 24, y: box.height / 24)
            let play = Path { p in
                p.addLines([CGPoint(x: 3.5, y: 8), CGPoint(x: 13.5, y: 14), CGPoint(x: 3.5, y: 20)])
                p.closeSubpath()
            }
            let climb = Path { p in
                p.addLines([CGPoint(x: 13.5, y: 14), CGPoint(x: 21, y: 4.5)])
                p.addLines([CGPoint(x: 14.8, y: 4.5), CGPoint(x: 21, y: 4.5), CGPoint(x: 21, y: 10.7)])
            }
            let line = StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)
            g.fill(play, with: .color(Theme.ember))
            g.stroke(play, with: .color(Theme.onEmber), style: line)
            g.stroke(climb, with: .color(Theme.onEmber), style: line)
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

/// The logo: the same disc, ember ring and mark as the app icon.
struct LogoMark: View {
    var size: CGFloat = 44
    var body: some View {
        MarketingMark(size: size * 0.585)
            .frame(width: size, height: size)
            .background(.white, in: Circle())
            .overlay { Circle().strokeBorder(Theme.ember, lineWidth: max(1.5, size * 0.067)) }
            .accessibilityHidden(true)
    }
}

struct NetworkIcon: View {
    let platform: String
    var size: CGFloat = 24
    var body: some View {
        Group {
            if let n = Network(rawValue: platform) { Image(n.rawValue).resizable().scaledToFit() }
            else { Image(systemName: "dot.radiowaves.left.and.right").resizable().scaledToFit().foregroundStyle(.secondary) }
        }
        .frame(width: size, height: size)
        .accessibilityHidden(true)
    }
}

struct Card<Content: View>: View {
    var title: String?
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if let title { Text(title).font(.headline).accessibilityAddTraits(.isHeader) }
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(Theme.card, in: .rect(cornerRadius: 20, style: .continuous))
    }
}

struct PrimaryButton: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity, minHeight: 52)
            .foregroundStyle(enabled ? Theme.onEmber : Theme.muted)
            .background(enabled ? AnyShapeStyle(Theme.ember) : AnyShapeStyle(Color.secondary.opacity(0.18)), in: .rect(cornerRadius: 16, style: .continuous))
            .opacity(configuration.isPressed ? 0.8 : 1)
    }
}

extension View {
    /// Keeps lines readable on iPad.
    func readable() -> some View { frame(maxWidth: 640).frame(maxWidth: .infinity) }
    func errorAlert(_ message: Binding<String?>) -> some View {
        alert("That didn't work", isPresented: Binding(get: { message.wrappedValue != nil }, set: { if !$0 { message.wrappedValue = nil } })) {
            Button("OK", role: .cancel) {}
        } message: { Text(message.wrappedValue ?? "") }
    }
}
