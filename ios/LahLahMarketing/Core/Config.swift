import Foundation

enum Config {
    static let server: URL = {
        #if DEBUG
        if let s = ProcessInfo.processInfo.environment["LAHLAH_SERVER"], let u = URL(string: s) { return u }
        #endif
        return URL(string: "https://lahlahpost.tertiaryinfotech.com")!
    }()
    static let privacy = URL(string: "https://www.tertiaryinfotech.com/privacy")!
    static let terms = URL(string: "https://www.tertiaryinfotech.com/terms")!
    static let support = URL(string: "mailto:enquiry@tertiaryinfotech.com?subject=LahLah%20Marketing%20app")!
    /// Where the Mac and Windows app is downloaded from.
    static let desktop = URL(string: "https://github.com/alfredang/LahLahMarketing/releases/latest")!
    static let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
}
