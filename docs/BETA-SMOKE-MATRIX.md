# Closed Beta Smoke Matrix

Run this before TestFlight / Google Play Internal Testing.

## Devices

- iPhone physical device, fresh install
- Android physical device, fresh install
- Upgrade install over the previous internal build on at least one platform

## Required Scenarios

- Launch with no network, then with network restored
- Alerts tab loading, live feed, local fallback, empty state, and retry state
- Link check offline with a trusted HTTPS Belgian domain
- Link check offline with malformed, overlong, IP-host, punycode, shortener, `@`-sign, suspicious TLD, and long-query URLs
- Link check with remote providers disabled by config flags
- Link check with remote providers unavailable or failing
- Result screen: share text, share image, report action, emergency actions, check another item
- History: save result, open result, clear history
- Onboarding first-run flow
- Camera denied and photo library denied flows
- Locale and theme switching from settings

## Pass Criteria

- No crash or blank screen
- No raw user input appears in crash reports or logs
- Every failed remote service degrades to local analysis
- Low-risk copy remains cautious and never promises safety

### Physical iPhone execution — 2026-10-21

- Device: iPhone Stijnus, physical iPhone 16e, iOS 27.2.
- Generated the native iOS project and installed CocoaPods. Expo's run command stopped because this Xcode installation lacks the Simulator app; a direct Xcode build succeeded with the existing Apple development identity and command-line `IPHONEOS_DEPLOYMENT_TARGET=15.1`.
- Installed `be.klikniet.app` (Debug) successfully. Launch repeatedly returned to the home screen before onboarding.
- Retrieved the app's crash report: `EXC_BREAKPOINT` / `SIGTRAP`, with the fault in `___UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption_block_invoke`. The Expo 54 generated app does not adopt the scene lifecycle required when building with the iOS 27 SDK. This is a launch blocker, not a passed smoke test.
- Build log and retrieved crash report are temporarily available at `/tmp/klikniet-ios-build.log` and `/tmp/klikniet-iphone-crash.ips`.
- This initial run stopped before screen testing. The user subsequently approved temporary local-network serving; the continuation below supersedes the initial launch blocker for the patched native build.

#### Physical iPhone continuation — 2026-10-21, 13:24–13:40 CEST

Expo Go on the phone supports SDK 57 and rejected this SDK 54 project. Testing therefore continued in the standalone native app, after adding a scene lifecycle bridge to the generated iOS project. No dependency upgrade was performed.

Changes made by this device-testing task:

- Generated `ios/` through Expo prebuild and installed CocoaPods. The generated directory is untracked; it contains the native project, assets, workspace, Podfile and lockfile. Pods/build output and local Xcode environment overrides are ignored.
- `ios/KlikNiet/AppDelegate.swift`: create the window from `UIWindowScene`, start the existing React Native factory there, and forward cold/warm links and foreground/background callbacks through the Expo app delegate.
- `ios/KlikNiet/Info.plist`: register the scene delegate and disable multiple scenes.
- `app.json`: replace the iOS runtime-version policy with explicit `1.0.0`, matching the existing app/Android versions. The generated native workflow rejects the policy form at development-manifest generation.
- This smoke matrix and the iOS limitation in `README.md`: record failures, observed passes, build identity and limits. No app screen, Android or backend source was changed by this task.

| Check | Observed result |
| --- | --- |
| Native build/install | Passed with Xcode 27.1 SDK, physical iPhone 16e / iOS 27.2, existing development signing identity. |
| Onboarding | All four slides rendered; Belgium selected; completion reached Home. Subsequent launches skipped onboarding. |
| Warm deep link / malformed link | `https://bad url` populated the input and produced a space/invalid-link error on submission. |
| Trusted-domain local link | `https://www.kbc.be/login` returned Low risk with cautious verification copy and the local-analysis service banner. The website was never opened. |
| Cold-start message deep link | Relaunch with synthetic text opened Message check with the complete input. |
| High-risk message | `Geef uw itsme pincode door om uw account te beveiligen.` returned High risk / message phishing result. |
| Text sharing | Native share sheet opened with the result text; cancelled without selecting a recipient. |
| Image sharing | Native share sheet opened with a PNG thumbnail and a 171 KB image; cancelled without saving or sending. |
| Camera denied | Denial displayed the permanent-denial explanation and Open Settings action; the manual QR flow remained usable. |
| Manual QR example | Built-in Belfius-style URL example returned High risk / QR result with local-analysis banner. |
| History | Three distinct results appeared with correct kinds and risk levels. Reopening the older Link entry showed its original Low-risk result. No history was cleared. |
| Settings | English, Dark and Haptics Off survived a cold restart; selecting Off twice left it Off. Restored automatic language, system theme and Haptics On. |
| Saved preferences | Read the app's AsyncStorage manifest: country BE, language auto, theme system, haptics true. Diagnostics consent was absent (default off); it was never enabled. This is preference evidence, not a network-traffic audit. |
| Alerts | Loading state followed by populated Safeonweb cards. Remote scan enrichment was disabled; live RSS alerts can still use the network. |
| Background / foreground | Home button backgrounded the app; resuming restored the Alerts screen without a crash. |
| Server-free final build | Embedded JavaScript build cold-launched into QR check and then a trusted Link check after port 8082 was closed. Cold URL input and local Low-risk result worked. This was not an airplane-mode test. |
| Temporary connection cleanup | Stopped this task's server; no listener remained on port 8082. Revoked KlikNiet's Local Network permission in iPhone Settings. Other pre-existing servers were left untouched. |

Build/source boundary:

- Main flow checks at approximately 13:29–13:36 used the patched native Debug build and Metro on port 8082 with `EXPO_PUBLIC_USE_REMOTE=false`.
- Final installed build: `be.klikniet.app`, version `1.0.0`, build `1`, Debug/arm64 with a production-mode embedded JavaScript bundle, built around 13:39. A native development banner appeared briefly while tooling was disconnected; this is not a release/TestFlight build.
- Native build command used `DEVELOPMENT_TEAM=B6T4H8L3JU IPHONEOS_DEPLOYMENT_TARGET=15.1`; the final bundle additionally used `EXPO_PUBLIC_USE_REMOTE=false SENTRY_DISABLE_AUTO_UPLOAD=true EXTRA_PACKAGER_ARGS='--dev false'`. For that build only, `SKIP_BUNDLING` was unset in ignored `ios/.xcode.env.local`; the local file was restored afterward.
- Native Expo 54 / React Native 0.81.5 / Sentry 7.2.0. This was the changing working tree, not a committed release candidate. Earlier automated checks from other tasks predate these native changes and are not claimed as verification of this patch.
- Final app path: `/tmp/klikniet-ios-build/Build/Products/Debug-iphoneos/KlikNiet.app`. Build log: `/tmp/klikniet-ios-build.log`.
- Final executable SHA-256: `f3b4ad752d8a210a123c77c41676c81f29141ae88ffa2f4209d5f292bbc8d164`.
- Final `KlikNiet.debug.dylib` SHA-256: `4b3ccac5ee7fbcc697c201d1cea6515cdbe965017cfc18488c6fd5315a6205cb`.
- Final embedded `main.jsbundle` SHA-256: `a833dea1d52c45cd1ee9069847acb60213eedc2b088c7080ad24479204347e4c`.
- Native source SHA-256: AppDelegate `17be7cc46bc0cf02aac50d332451ef17bf3fde449bb557e63fa18cebe01488b2`; Info.plist `b81168eb9755f00ba3dab07479b1f90a7ee1c378fcc22ecd028efe55e209e42f`. App config SHA-256: `34aef2c7121a2f781b14b32051baccceeeb8f560a2b70c708341ac103d99444c`.

Settled scope: retain the generated native scene bridge and explicit runtime version for review; no dependency or framework upgrade, no screen redesign, no live reports or telemetry sent intentionally. **A clean Expo prebuild will erase the manual scene bridge. Preserve it or migrate it into configuration before regenerating native sources or making a release candidate.** The Xcode 27 pod deployment-target override also remains a build-command requirement.

Not covered: TestFlight/release signing, a full offline/network-restoration matrix, remote-provider failures, live Sentry ingestion/replay or opt-in lifecycle, actual QR-camera recognition, personal photos/photo-library denial, tactile haptics, phone/email-header/screenshot analysis, report submission, completed sharing, history deletion and an upgrade from an earlier beta. Synthetic test history remains on the device. Mac Device Hub keyboard forwarding did not populate manual QR text during this run, so the built-in QR example was used; this does not establish an app keyboard defect.

### Diagnostics consent

- Fresh install and upgrade without a saved consent: diagnostics off, no Sentry initialization or traffic.
- Enable Technical diagnostics in Settings: configured SDK initializes; non-production smoke test works.
- Restart: enabled preference is restored; disable and restart again: SDK stays off.
- Disable while initialized: new error captures and breadcrumbs are ignored; native SDK shuts down.
- Re-enable without restarting: diagnostics work again. Verify on physical Android and iOS, including masked replay.
- Missing DSN or unreadable local preference: app remains usable; no diagnostics are sent.

### Emulator execution — 2026-10-21

Tested a fresh Android debug build on `ELTA_Pixel_9_API_36_1` (ARM64, Android API 36.1). Remote scan enrichment was disabled. Sentry used a temporary local HTTP receiver; no test telemetry was sent to the live Sentry project.

| Check | Observed result |
| --- | --- |
| Fresh-install diagnostics | Off selected; local receiver received zero requests before opt-in. |
| Enable diagnostics | SDK initialized and the synthetic error reached the receiver; in-app flush reported success. |
| Restart with diagnostics enabled | On remained selected and the SDK resumed. |
| Disable diagnostics | Off selected; synthetic error action showed Sentry inactive; receiver traffic stopped. |
| Re-enable without restarting | On selected and another synthetic error was delivered. |
| Cold-start URL share | Android ACTION_SEND opened link check with the exact shared URL. |
| Running-app text share | Android ACTION_SEND opened message check with the exact shared text. |
| Direct share deep link | URL query parameter populated link check. |
| Image share | Granted MediaStore URI opened screenshot check and decoded a 540 × 1212 test image. ADB required a data URI plus read grant to simulate a normal sender's URI permissions. |
| Haptics enabled | Result displayed and Android recorded one completed app vibration. |
| Haptics disabled | Result displayed; app vibration history was unchanged. |

Issues corrected during the run:

- Native Android shares were declared but never forwarded to the JavaScript handler. MainActivity now normalizes text and image shares on both creation and new intents, preserves URI grants, and gives each share a unique ID so repeat shares remain actionable.
- The share hook lived under `app/` and was treated as a route without a default export. It now lives under `src/utils/`.
- Sentry 8.10's CPU profiler retained a timer after SDK shutdown and threw `Native is disabled`. CPU profiling is disabled pending an SDK lifecycle fix; crash capture, navigation timing and masked replay were retested.
- The haptics control now sets the selected value instead of reversing it when the already-selected option is tapped.

Limits: no iOS or physical-device run, no assessment of how vibration feels, and no live Sentry ingestion validation. Re-enabling the SDK emitted an Android development log-listener warning, while initialization, event delivery and subsequent shutdown still worked.

Final notes: the saved diagnostics value was independently verified as `false` in the emulator's AsyncStorage database, and receiver traffic remained stopped across restart. After refreshing Metro's cache, tapping an already-selected Haptics Off option twice kept it Off. The debug bundle address was set to `localhost:8081` using ADB reverse after the emulator's `10.0.2.2` connection failed. Other work modified this checkout and reinstalled dependencies during final checks, so this run is evidence for the listed flows rather than a release sign-off for all concurrent changes.

#### Build identity and source boundary

All times below are Europe/Brussels (CEST, UTC+02:00) on 2026-10-21.

- Git base: `d9a62e90d0e9378501acecce19172e6a3e679e4e`. The checkout was dirty throughout; this commit alone does **not** identify the tested source.
- The initial debug build completed around 12:07. Fresh-install default-off, initial opt-in/delivery and enabled-preference restoration were observed on that build. Its APK was overwritten by the incremental rebuild, so its exact digest was not retained.
- The corrected native-share build was produced at **12:15:46 CEST**, installed in the emulator, and used for subsequent Android sharing, vibration-history, and fixed diagnostics-shutdown/re-enable checks.
- Package: `be.klikniet.app`, version name `1.0.0`, version code `1`; debug ARM64 build, min SDK 24, target/compile SDK 36. Emulator: `ELTA_Pixel_9_API_36_1`, Android 16 / API 36, ARM64; the AVD uses the Android 36.1 system image.
- Tested APK: `android/app/build/outputs/apk/debug/app-debug.apk`.
- APK SHA-256: `f8d16b82b3d6bc94b9d3f3d42bfcfc6b49648a49a8454a090a87e09e08ec0014`. A read-only checksum of the **installed** emulator `base.apk` matched this digest after the run.
- This debug APK has no embedded JavaScript bundle. JavaScript was served by Metro from the changing working tree, using `EXPO_PUBLIC_USE_REMOTE=false`, `EXPO_PUBLIC_APP_ENV=smoke-test` and a synthetic DSN pointing at the local receiver. No immutable JavaScript snapshot was captured. The results are individual observed flow checks, not one reproducible release-candidate run.
- Versions observed during native build and functional tests: Expo 54.0.33, React Native 0.81.5, Sentry React Native **8.10.0**. The profile-timer workaround was verified with that SDK.

The last recorded app vibration was at 12:18:05 with feedback enabled. The 12:23 haptics-off comparison added no app vibration. The receiver accepted synthetic event/session/navigation/replay envelopes after opt-in and stopped at 12:22:16 after final opt-out; the saved consent was independently read as `false`. A later clean Metro refresh confirmed that selecting Haptics Off twice kept it Off.

Automated-check evidence: 196 tests passed at 12:38:16; the last recorded type check and lint run passed at approximately 12:35 and 12:37 respectively. These checks used the then-current working tree and do not validate later dependency/schema edits.

#### Later edits that require a fresh release candidate

At final coordination review, native manifest/build settings and app.json had changed after the 12:15 APK. Package manifests/lockfile also changed at approximately 12:39 to Sentry **7.2.0**, and node_modules now contains 7.2.0. Therefore the installed APK still has the native 8.10.0 SDK while a new Metro reload can serve JavaScript from 7.2.0. **Do not count that mixed pairing as a valid Sentry test.** Rebuild and install once the dependency owner has finished; do not resolve this by installing dependencies concurrently with another task.

Theme, shared UI, input/result screens, remote configuration persistence, analysis services and backend functions also changed during or after the observed checks. Preserve those edits. Backend/network behavior and final mobile layouts were not signed off by this run.

#### Focused retest after changes settle

1. Freeze a commit or save an exact source snapshot; complete one dependency install, then produce and identify a fresh native APK with matching Sentry JS/native versions. Include the current manifest, app.json and build settings. Record its digest and build profile.
2. With a local test receiver, verify fresh-install diagnostics off, opt-in/error delivery, On surviving restart, Off blocking captures and traffic across restart, and on/off/on without a crash or disabled-native callbacks. Include background/foreground and a delayed callback after shutdown. Keep CPU profiling off until this passes with the pinned SDK.
3. Recheck native ACTION_SEND for a URL and message on cold and warm starts, and repeat the same share after leaving the flow. Share an image from an actual sender's share sheet so its standard ClipData/read grant is exercised, then navigate away and back. The ADB image smoke used an explicit data URI grant and does not prove every sender's grant behavior.
4. Recheck low/suspicious/high result haptics on and off after a setting change and restart; tap the selected option again. Verify saved settings in both offline/local and remotely configured builds, since config persistence changed. Confirm actual vibration feel on hardware.
5. On the final layout, check that diagnostics and haptics controls are reachable above the tab bar, usable with large text and screen readers, and do not shift under the keyboard. Recheck locale changes while a share handler is mounted. The design owner owns the broader layout pass.
6. Run the same consent and sharing/privacy boundary checks on iOS and physical Android, and validate a signed beta build. Live Sentry ingestion, backend security, store metadata and release approval remain with the production-readiness owner.

### Matching Sentry 7.2 retest — 2026-10-21

The earlier mixed SDK pairing was resolved by rebuilding and installing the Android debug APK at **12:47:04 CEST** with Sentry React Native **7.2.0** in both JavaScript and the native build. Expo 54.0.33 / React Native 0.81.5, ARM64, package/version/AVD as above. No dependency installation was performed by this smoke-test worker. The existing Metro/web server was preserved.

APK SHA-256: `25c62e311c8a2b5b3abc01afa3d10233d0aba3c6a5bedd49d00a9bca7673b424`. The installed `base.apk` checksum matched immediately after installation. This remains a Metro-served debug build, not an immutable release bundle.

| Current-build check | Result |
| --- | --- |
| Fresh data, diagnostics default Off | PASS. The local receiver stayed at its previous 49 requests: zero new requests before opt-in. The in-app test reported Sentry inactive. |
| Opt-in and error delivery | PASS. Synthetic event `e52028afbe6340729dcdfd165ba6d823`, test time `2026-10-21T10:50:00.014Z`, reported `Flush: ok`; the receiver accepted an event envelope. |
| Enabled preference after app restart | PASS. On restored and the SDK resumed. |
| Repeated off/on | PASS. Two additional observed off/on cycles completed without restarting (12:51:56–12:52:49 CEST). The service regression test also checks five cycles and verifies navigation listeners are removed on each opt-out. |
| Final opt-out and restart | PASS. Off completed; receiver stayed at 93 requests after its last envelope at **12:53:08 CEST**, through scans, navigation, app restarts and emulator reboot. No disabled-native exception was observed. |
| Native URL/text shares | PASS. Cold URL share populated `https://example.com/sentry7-cold-share`; warm text share populated `Urgent-send-password`. Repeating the identical URL after leaving its flow opened link check again. |
| Ordinary app deep link | PASS. `klikniet://settings` opened Settings instead of becoming message text. |
| Real Photos image share | PASS after the URI fix below. Photos → Android share sheet → KlikNiet opened screenshot check, displayed the actual preview and read **540 × 1212** dimensions, using Photos' normal URI permission grant. This was repeated after emulator reboot with a cold app start. |
| Haptics On | PASS. Android recorded completed app vibrations for a low-risk link and a high-risk message (190 ms and 340 ms respectively). |
| Haptics Off and persistence | PASS. Off remained selected when tapped again. After force-stop/restart, the native-shared message analyzed as **High risk / Message check**, while app vibration history remained identical: **0 before, 0 after**. |

Two fixes were made during this focused retest:

- Sentry 7.2 leaves its navigation subscriptions attached after client close. The service now retains and removes those subscriptions before shutdown; regression coverage includes repeated consent cycles, container replacement and registration before the ref mounts.
- A real Photos URI exposed double decoding in Expo Linking's query parser. Its encoded path no longer matched Android's URI grant, producing a blank image and `0 × 0` metadata. The share hook now uses standard URL query parsing once, rejects duplicate values, and preserves nested escapes and literal percent signs. The real Photos share passed after this fix. Only `src/utils/use-share-intent.ts` and its test changed for this last fix.

The suspected stale result was **not reproduced on the settled screen**. The earlier observation occurred during incoming navigation in the live development run. A repeat of the same shared message displayed **High risk / Message check**, and the final post-restart haptics-off scan displayed the same correct result. No stale-result code fix was made or claimed.

Final source identifiers (dirty checkout based on `d9a62e90d0e9378501acecce19172e6a3e679e4e`):

| File | SHA-256 |
| --- | --- |
| `package-lock.json` | `da4ae8bf8ae59416d21c9105f653ae0661d9bef6fb5d68e69550f816fe587f9c` |
| `MainActivity.kt` | `14bba92118929104e692efebde81b7244e28171c33faa67b3d5eb2f5e19db232` |
| `src/services/crash-reporting.ts` | `df3438d274efe65d8d079c001dbd03ff85614e00395113d9408c70957eeb1e25` |
| `src/utils/use-share-intent.ts` | `a6bde677de6cee3a011de3987e4e7ea5641b731d6268330e4592edc07980fb5c` |

Checksums captured at 12:50 and 13:04 confirmed the package manifests, native build/manifest/MainActivity, app.json, root layout, Settings, result screen, diagnostics service and app state stayed unchanged during the run, except for the documented final share-hook fix. Other source was not frozen into an immutable snapshot. The image and final haptics-off checks used the corrected hook. Final local checks: **228 tests passed**, app type check passed, lint passed with **zero warnings**. Code edits are settled for combined validation; no further source edits are planned.

Evidence is retained locally under `/tmp/klikniet-sentry7-*`, including receiver/runtime logs, toggle observations, image previews and before/after vibration dumps. Physical Android/iOS, actual vibration feel, a signed beta build, and live Sentry ingestion remain unverified. CPU profiling remains disabled. The local test receiver and synthetic DSN do not verify a real Sentry account.


## Physical Android acceptance — signed preview APK

Build status: the original signed preview APK completed on 2026-10-21 and is **superseded; do not install it**. See the signed emulator acceptance section below for the replacement status. [Original Expo build](https://expo.dev/accounts/stijnus/projects/klikniet/builds/310a1dc1-efa5-4d85-b102-88443f86a894). Package be.klikniet.app, version 1.0.0 (1), Android 7.0+ (min SDK 24), approximately 99 MiB. APK Signature Scheme v2 verification passed using the existing Expo-managed keystore; not debuggable; embedded JavaScript present; microphone permission absent. APK SHA-256: 5dc118dc3113db7efe18dd3e0a780692877333aabf870a83e7214aa17ae47c62.

First attempt failed because Sentry source-map upload had no token. Preview alone now sets SENTRY_DISABLE_AUTO_UPLOAD=true; runtime diagnostics configuration is unchanged and preview currently has no Sentry DSN. Production configuration is unchanged. Native dependency/build caches are excluded from uploads (319 MB reduced to 4.3 MB). Signed APK installation/physical Android acceptance is still pending.

Use synthetic content only. Do not call test phone numbers or open suspicious links. Record phone model, Android version, build ID and each result as PASS/FAIL.

1. Install the new APK from its Expo build link using your phone browser. Allow installation from that browser if Android asks, then turn that permission off afterwards. Launch without a computer or development server. Expect onboarding/home, no blank screen. If Android reports a signature conflict, stop and report it; uninstalling the old app deletes local history/settings.
2. Start with diagnostics Off. Finish onboarding, visit every tab, rotate the phone and return from background. Expect reachable controls and no crash; portrait-only orientation is intentional.
3. Link check: submit https://example.com, then ftp://example.com/file. Expect a result for HTTPS and validation rejection for FTP. Submit https://example.com/?email=person@example.com: the @ in the query must not itself trigger a credential-in-URL warning. Network-provider warnings must remain visible.
4. Message check: use “Hallo, hoe gaat het? Tot later.”, then “Geef uw itsme pincode door om uw account te beveiligen.” Expect a lower-risk result for the first and a high-risk warning for the second. Check that the displayed input/result changes with each new scan.
5. Phone check: enter 0470 12 34 56 with Belgium selected, then 12-abc. Expect a valid local analysis for the first and validation rejection for the second. Missing Tellows coverage must be shown as unavailable, not as a successful live reputation check.
6. QR: scan a QR containing https://example.com from another screen or paper. Deny camera permission once, verify a usable recovery path, then grant permission and retry. Expect the correct URL result without opening it automatically.
7. Screenshot: share an ordinary synthetic screenshot from Photos to KlikNiet. Expect an image preview and readable dimensions. Select credential/payment warning signals and submit; expect stronger warnings. This feature is a manual checklist, not automatic OCR. Leave and share the same image again; it must work again.
8. Other sharing: from the browser share https://example.com to KlikNiet with the app closed, then share the synthetic message while it is running. Expect the matching input screen and exact content. Submit and verify the result belongs to that input, not the previous check. Repeat the same share once.
9. Haptics: set On and submit the high-risk synthetic message; feel feedback. Set Off, submit again, and expect none. Tap Off again, force-close/reopen, verify Off remains selected, and repeat: still no feedback.
10. Settings/layout: switch NL/EN/FR/DE, light/dark themes, and increase Android font size. Expect app-owned labels/checklists/examples to follow the language, no clipped essential controls, and settings to survive force-close/reopen. External news may remain in its original language. With TalkBack, complete one input/result flow and reach all tab controls.
11. News/offline/history: refresh alerts for BE/NL/LU. Source errors or labelled offline examples are acceptable; examples must not claim fresh publication dates. Turn on airplane mode, scan a synthetic message and reopen history: local functions remain usable and unavailable network checks are explicit. Restore internet and retry. Previous history must remain. Clear only the synthetic history at the end if desired.
12. Email headers: paste the synthetic block below. Expect parsed authentication failures or an explicit unavailable/error state; never a fabricated successful verdict on a failed request.

    From: Test <sender@example.com>
    Reply-To: reply@example.org
    Authentication-Results: mx.example.com; spf=fail smtp.mailfrom=example.com; dkim=fail header.d=example.com; dmarc=fail header.from=example.com

13. Diagnostics: while Off, use the settings diagnostics test action; expect inactive. If this preview has a DSN, enable diagnostics and repeat; save the event ID/time for verification in Sentry. Disable, force-close/reopen, and verify Off persists and the test action is inactive. If no preview DSN is configured, report “not configured”; this does not prove live Sentry delivery.

Report failures with step number, expected/actual behavior, screenshot or screen recording, phone/Android version, build ID and whether Wi-Fi/mobile data/airplane mode was active. Never include real passwords, banking details or private message content.

Acceptance limits: signed install/upgrade, live diagnostics, actual vibration feel, TalkBack, camera/keyboard behavior and network recovery require this hardware run. Google Safe Browsing/Tellows setup remains separate; do not treat unavailable providers as completed protection.


## Signed Android APK emulator acceptance — 2026-10-21

This is a separate acceptance run of the **signed release APK**, not the earlier Metro/debug smoke test. The baseline was [Expo preview build `310a1dc1-efa5-4d85-b102-88443f86a894`](https://expo.dev/accounts/stijnus/projects/klikniet/builds/310a1dc1-efa5-4d85-b102-88443f86a894), installed in Android emulator `emulator-5554`. Package `be.klikniet.app`, version `1.0.0 (1)`, min SDK 24 / target SDK 36; embedded JavaScript present, non-debuggable, microphone permission absent. APK v2 signature verification passed. Original APK SHA-256: `5dc118dc3113db7efe18dd3e0a780692877333aabf870a83e7214aa17ae47c62`.

**The original APK is not accepted for the phone:** this run found two real defects. [Replacement build `58dd87ce-85ff-4377-959e-46c617032d0b`](https://expo.dev/accounts/stijnus/projects/klikniet/builds/58dd87ce-85ff-4377-959e-46c617032d0b) finished successfully (Gradle: 7m 9s), passed independent package/signature checks and the runtime regressions recorded below. It is also **superseded**: fresh onboarding revealed an overbroad privacy headline despite the correct remote-processing disclosure in its body. The headline now promises only that history stays on the device in all four locales. Privacy-only build [`4b656c80-8e0c-4d0a-b222-978c290e8e57`](https://expo.dev/accounts/stijnus/projects/klikniet/builds/4b656c80-8e0c-4d0a-b222-978c290e8e57) was cancelled after the stricter offline-startup haptics failure below. No phone-ready final build is accepted here yet.

Replacement artifact: [signed APK](https://expo.dev/artifacts/eas/RPVfpYVgC2CH6XQqE6prCHA0EiHVwBB4_0JJ6AHdDQ8.apk), also saved as `dist/klikniet-android-preview-20261021-fixed.apk` (104,010,302 bytes). SHA-256: `fb1c783f3617447c175034fa5af8d70431bd9881a6e361805b24142e77dbb60e`. Android APK Signature Scheme v2 verifies with the same sole signing certificate as the original (`e44d6a8a3437c8c8e024aad190ac3978e3b16652fb46a189a7507fe470e954ed`). Confirmed package `be.klikniet.app`, version `1.0.0 (1)`, min SDK 24 / target SDK 36, embedded JavaScript, non-debuggable and no microphone permission.

| Baseline checklist area | Observed result on the original signed APK |
| --- | --- |
| Fresh installation and onboarding | PASS: all four onboarding slides and home launch. |
| Six scan kinds | PASS: link, message, phone, manual QR, manual screenshot checklist and live-backend email-header analysis completed. |
| Validation and verdict changes | PASS: FTP and malformed phone input `12-abc` rejected; `@` inside an HTTPS query did not create a URL-credentials warning; the neutral synthetic message returned Low risk and the itsme-PIN request returned High risk. |
| Incoming sharing from a visible result | **FAIL:** another share of the same scan kind could route to Home, including the Photos/result path. Fixed and retested successfully on build `58dd87ce` below. |
| Alerts country change | **FAIL:** selecting NL immediately changed the heading while old BE cards remained until the request finished. Final NL fallback was correct and labelled. Fixed and retested successfully on build `58dd87ce` below. |
| Camera permission | PASS: denial/recovery explanation; granting the second permission request opened CameraView, and Cancel returned to the input. Actual QR recognition was not exercised. |
| Screenshot gallery picker | PASS: Android 16 scoped system picker opened without broad photo access; Cancel returned safely. |
| Languages, theme and text size | PASS: NL/EN/FR/DE baseline layouts; dark theme and language persisted. English and German at 2× font scale retained visible, clickable tab labels, including the three-line German alert label. |
| Haptics and restart | PASS: enabled results added native app-vibration records; Off added none, including after restart. This verifies Android records, not physical vibration feel. |
| Offline and recovery | PASS: cold launch and local high-risk message while offline; offline email showed failure without inventing a verdict. Live alerts recovered after reconnection. |
| History | PASS: reopening saved results retained their distinct input kinds and verdicts. |
| Outgoing result sharing | PASS: native text share sheet contained the correct risk; image share sheet displayed the result thumbnail. Both were cancelled without choosing a recipient. |
| Luxembourg news | PASS: live GOVCERT.LU alerts and pull-to-refresh; genuine older publication ages (5/19 weeks) stayed visible. |
| Missing provider configuration | PASS: Google/Tellows unavailability remained explicit. This does not validate live Google or Tellows reputation coverage. |
| Diagnostics without a preview DSN | PASS: default Off and On/Off controls; test popup explicitly reported unavailable/missing configuration. No live Sentry delivery or SDK lifecycle is claimed for this APK. |

Source fixes for the replacement:

- Reserved `klikniet://share` links are handled by the existing share hook without a second Expo Router navigation. When a new same-kind share invalidates a visible result, the missing-result fallback now targets that scan's input instead of Home. Ordinary deep links and decoded image-URI handling are preserved.
- Alerts track the country belonging to the displayed feed, show loading immediately for a different selected country, and ignore late manual-refresh responses from the previous country. Same-country refreshes retain usable cards.

| Runtime retest on build `58dd87ce` | Observed result |
| --- | --- |
| Signed upgrade and fresh launch | PASS: same-certificate upgrade preserved 10 scans plus English, Dark and Haptics Off. A later fresh-data launch completed all four onboarding slides. The privacy headline issue above requires the next build. |
| URL/message routing | PASS: three warm URL and three warm message share/result runs, including repeated shares and an `@` query; cold URL/message shares and cold Settings/History deep links opened the correct routes. |
| Real Photos sharing | PASS: cold Photos share, QR-result → Screenshot share, and repeating the same Photos image from a Screenshot result all displayed the actual 540 × 1212 preview. |
| Manual screenshot and QR results | PASS: selected credential/payment signals produced High risk; clearing signals produced Low risk. The QR example produced High risk. This does not exercise camera QR recognition. |
| Country feed isolation | PASS: rapid BE → NL → LU → BE showed the correct headings without previous-country cards; LU pull-to-refresh worked and the live BE feed returned. |
| Haptics | PASS: Off kept the entire app vibration history unchanged at 30 → 30 through the sequence. A fresh-data High-risk message with On produced exactly one new finished native vibration. Physical vibration feel remains untested. |
| Manually typed phone input | PASS: clean sequential entry of Belgian `0470 12 34 56` produced Low risk. An earlier overlapping UI-runner attempt is not classified as an app failure. |
| Email-header rerun | PASS: complete synthetic headers were entered and verified (comparison ignored case only because the emulator keyboard normalized `smtp` to `SMTP`); the live backend returned Email header check / High risk. All six scan kinds have now passed on signed build `58dd87ce`. |

Latest automated checkpoint after the privacy-only wording fix: **247 tests passed**, lint and app TypeScript checks passed; Android/iOS/web production exports passed. At the preceding routing/feed checkpoint, Deno checking passed for all seven backend functions using the existing cached executable after the normal PATH lookup failed, Expo dependency compatibility reported up to date, and all three production exports passed into `/tmp/klikniet-signed-final-export`. These checks do not accept the queued privacy-only APK: independently verify its artifact, fresh onboarding/privacy copy and affected runtime flows after it arrives.

Local evidence: `/tmp/klikniet-signed-*`, including large-text screenshots, camera view, before/after vibration records and check logs. No emulator or physical-phone action was performed by the documentation worker. Still outside this run: physical Android acceptance, actual camera QR recognition, a full TalkBack journey, live Sentry ingestion, physical haptics, real Google/Tellows coverage and store distribution acceptance.

### Superseding offline-startup haptics failure

A stricter test on signed `58dd87ce` saved Off, confirmed Off after a restart, then cold-launched offline and immediately analyzed the high-risk synthetic message. One finished 334 ms app vibration was recorded despite saved Off (0 → 1). After network restoration, Settings still showed Off. Earlier warm or fully hydrated passes above remain valid but do not cover this startup window. That build read local preferences before the remote config query but withheld them from the provider until the query finished, leaving the initial haptics-enabled default active. Network settings were restored. Evidence: `/tmp/klikniet-signed-58-off-before-restart.json`, `/tmp/klikniet-signed-58-off-after-restart.json`, and `/tmp/klikniet-signed-58-off-after-failure.png`.

The startup fix is now settled: the repository supplies saved preferences/cache before waiting for remote config, and the provider mounts local app functions only after that disk snapshot applies. A stalled network request no longer blocks local scans. Later remote flags can still refresh without reverting completed user changes, language/theme/country or country-derived contacts; a preference save also retains remote flags received while the save was pending. The root onboarding redirect checks navigator readiness and listens for its `ready` event, avoiding navigation before the locally gated stack mounts.

All **seven focused persistence/startup cases passed**: restart/offline preference preservation; delayed-disk Haptics Off with a never-resolving remote request; the equivalent saved-On case; remote flags/theme refresh without a saved theme; user changes surviving late startup refresh; refreshed flags surviving a later preference save; and onboarding waiting for navigator readiness. Final combined checks passed: **253 tests**, lint, app/backend type checks, Expo dependency compatibility and Android/iOS/web production exports. The settled source snapshot covers 122 runtime/config files in `/tmp/klikniet-hydration-final-source.json`.

The latest phone candidate is [`68528fe0-b299-42d3-83ab-bb5e7e936575`](https://expo.dev/accounts/stijnus/projects/klikniet/builds/68528fe0-b299-42d3-83ab-bb5e7e936575), adding the user-authorized news update and replacement feed proxy: FOD Economie for BE, AFM/Politie for NL and GOVCERT.LU/BEE SECURE for LU. All 164 files in `/tmp/klikniet-news-source-manifest.json` match the current source, including all 27 final design files; startup hydration, share routing and privacy fixes are preserved. Earlier candidate [`e15aacb9-f27e-4c9b-aba3-e0be7ac948b9`](https://expo.dev/accounts/stijnus/projects/klikniet/builds/e15aacb9-f27e-4c9b-aba3-e0be7ac948b9) was cancelled as superseded before native acceptance; its source snapshot `/tmp/klikniet-candidate-final-source.json` passed **253 tests**, lint, app/backend types, Expo compatibility and all three platform exports. Build `0f5d2fb1` was cancelled. The coordinator reran combined checks on the unchanged news snapshot: **265 tests**, lint, app/backend type checks, Expo dependency compatibility and Android/iOS/web production exports all passed (`/tmp/klikniet-news-final-*`). Final artifact verification and native **saved-Off/saved-On acceptance remain pending**. Required checks on the exact final APK include fresh onboarding/privacy copy, repeated cold sharing, all six scan kinds, new country feeds/latest layouts, and saved Off followed by airplane-mode cold launch and an immediate high-risk message; confirm saved On still produces feedback and Off remains effective after another restart. The earlier signed failure remains unresolved at the native-acceptance level until the final retest passes.


## Physical iPhone update — 2026-10-21, 16:38 CEST

The latest local app was rebuilt and installed over the existing `be.klikniet.app` on iPhone Stijnus (physical iPhone 16e, iOS 27.2). Installation and launch succeeded; Device Hub showed the updated Home interface with the link action and scan tiles. No app uninstall or data reset was performed.

- Build: version `1.0.0`, build `1`, development-signed Debug/arm64 with an embedded production JavaScript bundle. Xcode build succeeded; signature validation passed. This remains a development build, not a TestFlight/store release.
- Uses the existing EAS preview public backend configuration with `EXPO_PUBLIC_APP_ENV=staging` and `EXPO_PUBLIC_USE_REMOTE=true`. Sentry DSN is empty and source-map upload was disabled, matching the preview configuration. No development server was started for this update.
- Existing onboarding completion and country/language/theme/haptics/diagnostics preferences were preserved. All four prior history entries matched exactly after parsing. The app's AsyncStorage directory was copied locally before and after installation for comparison; no scans were added or removed.
- Automated checks passed: 265 tests, app TypeScript and lint. A test file changed concurrently during that run; a later publisher-label-only edit in `country.ts` was covered by 33 passing focused country/config/feed/screen tests. No source changed between the bundle-phase SHA snapshot and the pre-install comparison.
- Embedded bundle SHA-256: `7644a9cbc8b360065a54d5a5bb4a4d6f7b8c7352fe41eb3164d86171413d85ec`. Source snapshot: `/tmp/klikniet-ios-update-bundling-source.json`. Build log: `/tmp/klikniet-ios-update-build.log`. Install/launch receipts: `/tmp/klikniet-ios-update-install.json`, `/tmp/klikniet-ios-update-launch.json`.
- The existing scene lifecycle bridge was preserved; no prebuild or dependency upgrade was run. The temporary build-environment override was restored. The downloaded preview env file was removed after use. Previous local app bundle retained at `/tmp/klikniet-ios-update-previous.app`.

Limits: this update verified installation, launch and data preservation. It did not repeat full scan/camera/share/haptics/network acceptance or TestFlight testing. The development UI can display a Metro connection banner even with the embedded bundle; developer signing expires on 2027-07-25. The clean-prebuild scene-bridge limitation documented above still applies.

## Android preview rebuild — 2027-01-02

- Build: [EAS build `52c5345e-ab6d-4132-9527-9237505cec36`](https://expo.dev/accounts/stijnus/projects/klikniet/builds/52c5345e-ab6d-4132-9527-9237505cec36), profile `preview`, runtime `1.1.0`, channel `preview`, version `1.0.0 (1)`, Android SDK 54.0.0, internal distribution. Finished at 15:39 Brussels.
- Source: git commit `e5b95bb8f6ee3b32d1a72664501aa42d6cf5572e` plus the uncommitted working tree (EAS copied the dirty tree). Fingerprint hash `3c6195dd55db75f4a9908e79425c3374b97b4126`.
- Artifact: [signed preview APK](https://expo.dev/artifacts/eas/tKAIoU9nbVuc_nkATZ-6pNvA9un_hbpGpH7GT1qcI8o.apk), saved locally as `dist/klikniet-android-preview-20270102-notifications.apk` (148,249,517 bytes). SHA-256: `9de24b55a80f32eced4002e272bdb3a7b0e35ec1e7adcecf14e2518351b349d9`. Embedded Hermes bundle SHA-256: `f54a0b5ffff68c3c84c3e7682777e56e94ef2856b5004be9c65f8d1c08ad6d4e`.
- Artifact checks: ZIP integrity passed; manifest contains `POST_NOTIFICATIONS` and package `be.klikniet.app`; native notification classes (`expo.modules.notifications`, `ExpoPushTokenManager`, `NotificationScheduler`) are present; embedded JS bundle contains the notification screen and `subscribe-alerts` integration; APK signing block is present.
- Source checks before build: 463 tests, app TypeScript, ESLint (0 errors), all Deno function checks, and web production export passed. Backend deployed: migration `alert_notifications`, `subscribe-alerts` v1, `sync-alerts` v23; live subscribe/unsubscribe round-trip verified.
- Not yet done: installation on an emulator or physical Android device (no local adb/SDK available), OS notification permission acceptance, local notification display, real push delivery with Expo/EAS credentials, and runtime smoke testing of the new screens. The previous signed build `58dd87ce` remains the most recent fully emulator-tested APK; features added since then require device acceptance on this new build.
