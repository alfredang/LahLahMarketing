# LahLah Marketing for iPhone and iPad

Follows what LahLah Post has sent, and shows the YouTube, TikTok and Instagram link of each post once it is live.
It never posts anything. iOS 17 and later, SwiftUI, no packages.

## Build and test

```sh
xcodegen generate          # makes LahLahMarketing.xcodeproj, which is not in git
xcodebuild test -project LahLahMarketing.xcodeproj -scheme LahLahMarketing -destination 'platform=iOS Simulator,name=<a simulator>'
```

To test the real sign-in and list without the live site, run `python3 scripts/fake_server.py` and set
`TEST_RUNNER_LAHLAH_SERVER=http://127.0.0.1:8123`. `TEST_RUNNER_LAHLAH_THEME=dark` and
`TEST_RUNNER_LAHLAH_TEXT=AccessibilityL` run the same flow in dark mode and large text.

Debug builds read `LAHLAH_SERVER`, `LAHLAH_RESET=1` and `LAHLAH_DEMO=1` from the environment.

## How it works

- `Core/Board.swift`: the four groups, the countdown, and when to look again.
- `Core/PostLink.swift`: which links may be opened. Only https, only the network's own hosts, never a home page.
- `Core/LinkWatch.swift`: which links are new since the last look. The first look only remembers.
- `Core/DemoPosts.swift`: the sample posts behind "Look around with sample posts", also for store review.
- `App/AppModel.swift`: looks every 15 seconds while something is publishing and the app is open. Closed, it asks iOS for
  a background refresh, and iOS picks the moment.

Android mirrors these files (`../android`): change both. The icon for both comes from `swift scripts/icon/make_icon.swift`.

## Server

Uses the website's own routes, with its `sp_session` cookie kept in the Keychain: `/api/auth/request-otp`, `verify-otp`, `login`,
`/api/internal/posts` (the 30 newest), `/api/internal/profiles` (for the email) and `/api/internal/account` (delete).
