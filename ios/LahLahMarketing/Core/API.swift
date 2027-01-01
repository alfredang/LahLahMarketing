import Foundation

enum APIError: LocalizedError, Equatable {
    case signedOut
    case message(String)
    case offline

    var errorDescription: String? {
        switch self {
        case .signedOut: "Please sign in again."
        case .message(let m): m
        case .offline: "Can't reach LahLah Post. Check your connection and try again."
        }
    }
}

struct API: Sendable {
    let store = SessionStore()
    private let session: URLSession

    init() {
        let c = URLSessionConfiguration.ephemeral
        // The session lives in the Keychain, not in a cookie file.
        c.httpShouldSetCookies = false
        c.httpCookieAcceptPolicy = .never
        c.timeoutIntervalForRequest = 25
        session = URLSession(configuration: c)
    }

    // MARK: Sign in

    func requestCode(email: String) async throws { _ = try await call("POST", "/api/auth/request-otp", json: ["email": email]) }
    func verify(email: String, code: String) async throws { _ = try await call("POST", "/api/auth/verify-otp", json: ["email": email, "code": code]) }
    func logIn(email: String, password: String) async throws { _ = try await call("POST", "/api/auth/login", json: ["email": email, "password": password]) }

    // MARK: Account

    /// The address the user signed in with.
    func email() async throws -> String {
        struct R: Decodable { let email: String }
        let r: R = try decode(try await call("GET", "/api/internal/profiles"))
        return r.email
    }
    func deleteAccount() async throws { _ = try await call("DELETE", "/api/internal/account") }

    // MARK: Posts

    /// The 30 newest posts; the server sends no more than that.
    func posts() async throws -> [Post] {
        struct R: Decodable { let posts: [Post] }
        let r: R = try decode(try await call("GET", "/api/internal/posts"))
        return r.posts
    }

    // MARK: Plumbing

    private func url(_ path: String, _ query: [String: String] = [:]) -> URL {
        var c = URLComponents(url: Config.server.appending(path: path), resolvingAgainstBaseURL: false)!
        if !query.isEmpty {
            c.queryItems = query.map { URLQueryItem(name: $0.key, value: $0.value) }
            // URLComponents leaves "+" alone, which a server reads as a space.
            c.percentEncodedQuery = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        }
        return c.url!
    }

    private func request(_ method: String, _ path: String, _ query: [String: String] = [:]) -> URLRequest {
        var r = URLRequest(url: url(path, query))
        r.httpMethod = method
        if let t = store.token { r.setValue("sp_session=\(t)", forHTTPHeaderField: "Cookie") }
        return r
    }

    private func call(_ method: String, _ path: String, query: [String: String] = [:], json: [String: Any]? = nil) async throws -> Data {
        var r = request(method, path, query)
        if let json {
            r.httpBody = try JSONSerialization.data(withJSONObject: json)
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        let isSignIn = path.hasPrefix("/api/auth/")
        return try await perform(isSignIn: isSignIn) { [r] in try await session.data(for: r) }
    }

    private func perform(isSignIn: Bool = false, _ send: () async throws -> (Data, URLResponse)) async throws -> Data {
        let data: Data, response: URLResponse
        do { (data, response) = try await send() } catch let e as URLError {
            if e.code == .cancelled { throw CancellationError() }
            throw APIError.offline
        }
        guard let http = response as? HTTPURLResponse else { throw APIError.offline }
        if isSignIn, http.statusCode < 300, let t = Self.sessionToken(http.value(forHTTPHeaderField: "Set-Cookie")) { store.save(t) }
        if http.statusCode < 300 { return data }
        if http.statusCode == 401 && !isSignIn { throw APIError.signedOut }
        struct E: Decodable { let error: String? }
        let text = (try? JSONDecoder().decode(E.self, from: data))?.error
        throw APIError.message(Self.forPhone(text) ?? "LahLah Post had a problem (\(http.statusCode)). Try again in a moment.")
    }

    private func decode<T: Decodable>(_ data: Data) throws -> T {
        do { return try JSONDecoder().decode(T.self, from: data) } catch {
            throw APIError.message("LahLah Post sent an answer this version doesn't understand. Update the app and try again.")
        }
    }

    static func sessionToken(_ header: String?) -> String? {
        guard let m = header?.firstMatch(of: /sp_session=([^;,\s]+)/) else { return nil }
        return String(m.1)
    }

    /// Server messages are written for the website; plans and the Users page aren't in the app.
    static func forPhone(_ text: String?) -> String? {
        guard var t = text, !t.isEmpty else { return nil }
        t = t.replacing(/\s*Upgrade[^.]*\./, with: "")
        t = t.replacingOccurrences(of: "on the Users page", with: "on the LahLah Post website")
        return t
    }
}
