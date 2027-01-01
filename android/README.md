# LahLah Marketing for Android

The same app as `../ios`, in Kotlin and Compose. Android 8 and later. `Board.kt`, `PostLink.kt`, `LinkWatch.kt` and
`DemoPosts.kt` mirror the Swift files of the same name: change both.

## Build and test

```sh
./gradlew :app:testDebugUnitTest :app:assembleDebug
./gradlew :app:connectedDebugAndroidTest     # needs an emulator
```

The sign-in test needs `python3 ../ios/scripts/fake_server.py` and
`-Pandroid.testInstrumentationRunnerArguments.server=http://10.0.2.2:8123`; without it, it is skipped.

Debug builds take launch options: `--es server URL`, `--ez reset true`, `--ez demo true`.

Closed, the app asks WorkManager for the next look (`Notices.kt`), and Android picks the moment.

## Release

`./gradlew :app:bundleRelease` signs with `keystore/lahlahmarketing-release.jks` and `keystore/keystore.properties`
(`storePassword`, `keyAlias`, `keyPassword`). Neither is in git. Without them the bundle is unsigned.
