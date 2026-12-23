# Phase 8: remove Cordova from the SDK

> **Status:** in progress (started 23 Dec): all 3 blockers cleared; removal rows 2 (shared files, `01f1ec4e`) and 3 (classes, `c14dde9f`) committed 23 Dec; row 4 (platform values, `8f394450`) committed 23 Dec; row 5 (typings and mocks, `57542b66`, `7e07b1cd`) committed 23 Dec; row 6 (packages) done 23 Dec, not committed. After row 6 the SDK has no Cordova code, typings, mocks or packages · **Planned:** 25 to 31 Dec 2026 · **Last checked against the code:** 23 Dec 2026
> **Branch:** `feature/capacitor8-cordova-removal` · **Older notes and reasoning:** [phase-8-history.md](phase-8-history.md) (sections 8 and 9 cited by other documents are there)

## 1. In short

- The app already starts the SDK with `platform: 'capacitor'`. Once the SDK has started, none of the Cordova code listed here runs.
- Removing it should change nothing for users. It removes about 2,150 lines, two native plugins and a Gradle workaround. The SDK bundle gets only about 4% smaller, so this is a clean-up, not a speed gain.
- A full trial removal on a scratch copy (17 Dec) compiled with 0 errors and built, with no Cordova plugin calls left. It was **not** run in the app or on a phone.

How the SDK chooses its code today:

```
app.module.ts: SunbirdSdk.init({ platform: 'capacitor' })
        |
        +-- sdk.ts bindings ------- capacitor -> *CapacitorImpl classes      KEEP
        |                           otherwise -> Cordova classes             DELETE
        |
        +-- getSdkPlatform() ------ capacitor -> @capacitor/* call           KEEP
            in shared files         otherwise -> sbutility, cordova.*        DELETE
```

## 2. Where each Cordova plugin stands

| Plugin | Replaced by | State |
|---|---|---|
| `sb-cordova-plugin-customtabs`, `jjdltc-cordova-plugin-zip`, `cordova-plugin-inappbrowser` | `@capgo/inappbrowser`, `@capacitor/browser`, `@capgo/capacitor-zip` | Peers removed 9 Dec. Unused SDK classes and branches remain |
| `cordova-plugin-android-downloadmanager` | `capacitor-plugin-downloadmanager` | Peer removed 9 Dec. Still a dev dependency, and **its typing file is still needed** (gap A) |
| `sb-cordova-plugin-sync`, `sb-cordova-plugin-db` | `capacitor-plugin-sync`, `@capacitor-community/sqlite` | Replaced 16 Dec, committed 18 Dec |
| `sb-cordova-plugin-utility` | `@capacitor/filesystem`, `@capacitor/device`, `@capacitor/app` | Unused in Capacitor mode. Still a peer, still installed in the app |
| `cordova-plugin-awesome-shared-preferences` | `@capacitor/preferences` | Unused in Capacitor mode. Still a peer, still installed in the app |

Earlier gaps G1 to G7: G2 to G6 are fixed and committed. G1 (sync queue) and G7 (the old sync plugin needed advanced-http) are fixed by the new sync plugin (committed 18 Dec).

## 3. Blockers: clear these before deleting anything

| # | Blocker | Why it matters | Done when |
|---|---|---|---|
| 1 | New sync plugin is not committed | SDK and app `package.json` point to its GitHub branch, which still holds the old Cordova plugin. A fresh install gets the wrong code | [x] Done: plugin, SDK and app committed and pushed on `feature/aastrika-capacitor-plugin-sync` (18 Dec) |
| 2 | Offline sync not fully tested on real phones | The main replacement must be proven before the old code goes | [x] T2-40 to T2-48 pass on the Android emulator (16 to 18 Dec); data safety check (update from the store version, logged in) passed 23 Dec. Real-phone repeat in the week 4 regression |
| 3 | SDK tests mostly run in Cordova mode | All 1,179 pass today, but 28 fail when only the default mode is switched to Capacitor. They do not protect the path users run | [x] Done 23 Dec, committed (`4889f819`): default switched to `capacitor` (gap E, first part); the 28 tests in 11 spec files now test the Capacitor path (4 tests added, the Cordova-only UTM tests turned into Capacitor ones). Full run: 1,183 pass, 2 skipped. Two Capacitor-path bugs found and fixed: a failed transcript copy (`content-service-impl.ts` `copyFile`) and a failed download speed-log read (`telemetry-auto-sync-service-impl.ts`) were unhandled promise rejections; both now log, as the Cordova code did. A third, older one is recorded in the app as PE-54 |

## 4. Gaps and edge cases

**To fix during Phase 8**

| # | Gap | Fix |
|---|---|---|
| A | Deleting every `plugins/*.d.ts` breaks the build. Download, course, certificate, content and telemetry code use types from `cordova-plugin-android-downloadmanager.d.ts` | **Done 22 Dec, committed 23 Dec (`b3bdb634`):** types moved to `src/util/download/def/download-manager-api.ts` and imported by the 5 callers. Trial without the download manager and file typings: only the Cordova `download-service-impl.ts` (deleted in step 3) fails |
| B | `clean-up-exported-file.ts:37` (`Metadata`) and `file-service-impl.ts:31` (`FileSystem`) use types from `cordova-plugin-file.d.ts` | **Done 22 Dec, committed 23 Dec (`b3bdb634`):** `Metadata` imported from `src/util/file`; unused `fileSystem` field deleted |
| C | `certificate-service-impl.ts:140,148` uses `DownloadStatus` with no import. It compiles because of the typing file but would crash at runtime. The app never calls this method (`downloadLegacyeCertificate`) | **Done 22 Dec, committed 23 Dec (`b3bdb634`):** `DownloadStatus` imported from `util/download` |
| D | `platform: 'web'` also uses the Cordova classes (database, device, app info, zip, download, network) | **Done 23 Dec (`8f394450`):** `SdkConfig.platform` accepts only `'capacitor'`; the `'web'` binding is gone (the only `'web'` left is the unrelated page-request `source` field). Rechecked 23 Dec with step 5: no `'web'`/`'cordova'` platform value in `src` |
| E | Before the SDK starts, the mode defaults to `cordova` and the platform to `android`, even on iPhone | **Done 23 Dec (`4889f819`, `8f394450`):** default is `capacitor`; `platform-util.ts` reads only `@capacitor/device`, no `window.device`. Same device id on the emulator as all earlier builds |
| F | The SDK expects `client-services` 7.0.6; the app has 7.0.4 | **Done 22 Dec, committed 23 Dec (`b3bdb634`):** SDK pinned to 7.0.4. It is a webpack external, so the app's 7.0.4 was already the one used at run time; 7.0.4 and 7.0.6 have the same code (7.0.6 only bumps `telemetry-sdk` and `jsonld`), so moving the app up would add dependencies for nothing |

**To know about**

- **"Zero Cordova" cannot be literal.** Capacitor 8 itself includes `org.apache.cordova:framework` (Android) and `CapacitorCordova` (iOS), and `client-services` contains an unused Cordova HTTP adapter. Use this goal: no Cordova plugins, and no Cordova calls in our code.
- **Old data.** Decided 7 Dec: no data migration. Users updating from before iOS 3.0.1 or Android 3.1.1 / 2.1.1 lose their saved login and downloads. The app's `TECHNICAL.md` risk table and week 3 plan still say data must be moved. **To confirm: the 7 Dec decision stands.**
- **Old files stay on those phones.** The old preferences file (`org.ekstep.genieservices.preference_file`) may hold login tokens, and nothing deletes it. Optional: delete it at first start.
- **Already missing in Capacitor mode, not caused by removal:** install campaign data (UTM), and device memory and storage sizes (reported as 0).

## 5. Removal list

| Step | Delete or change | Check after |
|---|---|---|
| 1. Prepare | Gaps A, B, C | `tsc`, Jest |
| 2. Shared files | The Cordova branch in 23 files, found with `grep -rln "getSdkPlatform()" src` (skip specs and `platform-util.ts`). Make `fileService` required in `deletete-temp-dir.ts`, `copy-to-destination.ts`, `copy-asset.ts` | `tsc`, Jest · **Done 23 Dec, committed (`01f1ec4e`):** 34 places in 23 files now keep only the Capacitor code (net −488 lines); the 3 handlers take a required `fileService`; 4 Cordova-only tests removed, others converted. tsc clean, Jest 1,179 pass, `build:prod` OK |
| 3. Classes | `db-cordova-service.ts`, `shared-preferences-android.ts`, `zip-service-impl.ts`, `device-info-impl.ts`, `app-info-impl.ts`, `network-info-service-impl.ts`, `download-service-impl.ts`, `webview-runner-impl.ts`, their 7 specs, their `sdk.ts` bindings, and the unused `process-event.ts` | `tsc`, Jest  · **Done 23 Dec:** 17 files deleted (3,643 lines); `sdk.ts` binds the Capacitor classes with no platform check and drops the `'cordova'` HTTP case. tsc clean, Jest 1,097 pass (85 tests went with the deleted specs), bundle 723 KB → 701 KB with no `sbutility.` left. Emulator: start-up, delete, re-download, offline PDF and video the same as row 2 |
| 4. Platform values | `'cordova'` and `'web'` (gaps D, E) | `tsc`, Jest  · **Done 23 Dec (not committed):** `SdkConfig.platform` accepts only `'capacitor'` (anything else stops start-up with `FATAL_ERROR: Invalid platform`, as before); the `'web'` preferences binding and the Cordova HTTP adapter choice removed; `platform-util.ts` has no `window.device` fallbacks and no unused `getSdkPlatform()` (before init it returns `android` and an empty device id, which is what the old fallback gave in this app). `SharedPreferencesLocalStorage` kept: two specs use it as an in-memory stand-in. tsc clean, Jest 1,098 pass, no Cordova code left in `src` (comments only). Emulator: same device id, logged in, Hindi, dark mode, offline PDF. Committed (`8f394450`) |
| 5. Typings and mocks | The other 13 files in `plugins/`, then the download manager one after step 1; `src/__test__/cordova-mocks.js` and its `package.json` entry | `tsc`, Jest  · **Done 23 Dec (not committed):** all 14 files in `plugins/` deleted (the code compiles without any of them; gap A had already moved the download manager types) and the folder dropped from both tsconfigs; `cordova-mocks.js` and its Jest `setupFiles` entry removed. The 2 `auth-util` `endSession()` tests spied on `cordova.InAppBrowser`, which `endSession()` no longer uses (it only clears the saved session); rewritten to test that. The disabled `course-service-impl.specx.ts` gets a local `declare const cordova` so it compiles as before. tsc clean, Jest 1,098 pass, `build:prod` output byte-identical to row 4, so no new device check needed. Committed (`57542b66`; `7e07b1cd` re-adds the `declare` line, which was lost before the first commit) |
| 6. Packages | Peers `sb-cordova-plugin-utility` and `cordova-plugin-awesome-shared-preferences`; dev dependency `cordova-plugin-android-downloadmanager` | `build:prod`  · **Done 23 Dec (not committed):** the 3 removed from `package.json`; `package-lock.json` refreshed with `npm install --package-lock-only --legacy-peer-deps` (the flag is needed because of an older ts-jest/TypeScript peer conflict, which also fails without it on the committed code): only those entries and `nanoassert` (used only by the download manager) went. `sb-cordova-plugin-db` was already gone from `package.json`. No `src` file imports any of them. tsc clean, Jest 1,098 pass, `build:prod` code byte-identical to the emulator-tested bundle. The app still lists `cordova-plugin-awesome-shared-preferences` and `sb-cordova-plugin-utility` itself; they go in the app clean-up (week 4 task 4.2) |

Expect about 15 more test files to need rewriting: they mock Cordova calls. Blocker 3 covers most of them.

Use one commit per step, so each can be undone alone.

## 6. After the SDK removal

1. Copy the local `dist/` into the app (do not publish). Test login, logout, course download and delete, certificates, offline sync, telemetry, push and local notifications.
2. App: uninstall the two native plugins, remove them from the Capacitor configs, and remove the `play:app-update` block from the Gradle files.
3. Build Android Sphere, Android Ekshamata and iOS Ekshamata. Repeat the tests, including an update over the store version.
4. Publish SDK 7.1.0 only after all week 4 tests pass. Then write `phase-8-summary.md`.

**Finished when** this finds nothing except comments:

```bash
grep -rnE "cordova|sbutility|JJzip|customtabs|window.*device\b" src --include='*.ts'
```
