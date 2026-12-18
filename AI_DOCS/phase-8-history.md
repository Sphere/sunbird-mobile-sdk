> **History, not current status.** These are the dated working notes for Phase 8 (7 to 14 Dec 2026), moved here unchanged on 17 Dec 2026. Section numbers are the original ones, so "`phase-8-analysis.md` section 8 / 9" in other documents means section 8 / 9 below. For what is true now, read [phase-8-analysis.md](phase-8-analysis.md).

# Phase 8 analysis: Cordova peers, their replacements, and what can go

Date: 2026-12-07 · Branch: `feature/capacitor8-cordova-removal` · Host app: sphere-mobile (`platform: 'capacitor'`, `app.module.ts:413`)

Question: do we still need each Cordova peer, and is there a Capacitor replacement?

Method:
- Read the platform switch in `src/sdk.ts` (lines 318 to 420) and the `getSdkPlatform() === 'capacitor'` branches.
- Listed every non-spec file that uses each plugin's global (`JJzip`, `customtabs`, `cordova.InAppBrowser`, `plugins.SharedPreferences`, `sbutility`, `db`, `downloadManager`, `sbsync`).
- Checked whether each call is in a Cordova-only class, in a guarded else-branch, or in shared code with no guard.
- Checked whether the host app uses the plugin directly (`src/`), and whether the plugin is installed natively (`npx cap ls android`).

## 1. Verdict per plugin

| Cordova peer | SDK use in Capacitor mode | Capacitor replacement (already in the SDK) | App uses it directly? | Can it go? |
|---|---|---|---|---|
| `sb-cordova-plugin-customtabs` | **None.** Only `webview-runner-impl.ts` (the Cordova login runner) | `WebviewRunnerCapacitorImpl` → `@capgo/inappbrowser` | No, and it is not even installed in the app | **Yes, now.** Remove the peer; delete the Cordova runner in Phase 8 |
| `jjdltc-cordova-plugin-zip` | **None.** Only `zip-service-impl.ts` (`ZipServiceImpl`, bound for Cordova) | `ZipServiceCapacitorImpl` → `@capgo/capacitor-zip` | No. The app installs it under the name `cordova-zip-plugin` (`github:Sunbird-Ed/jjdltc-cordova-plugin-zip`) only to satisfy this peer | **Yes, now.** Remove the peer; the app can uninstall `cordova-zip-plugin` |
| `cordova-plugin-android-downloadmanager` | **None.** `DownloadServiceCapacitorImpl` sets `window.downloadManager` to a shim backed by `capacitor-plugin-downloadmanager` (enqueue, query, remove, fetchSpeedLog), so course, certificate, content and telemetry calls already use Capacitor | `capacitor-plugin-downloadmanager` | **Yes:** `widget-content.service.ts:208` `cordova.exec('DownloadManagerPlugin')` | SDK: **yes** (peer + `DownloadServiceImpl` in Phase 8). App: after its step 15 |
| `cordova-plugin-inappbrowser` | **None.** Only in Cordova else-branches: `webview-runner-impl.ts`, `course-service-impl.ts:403`, `profile-service-impl.ts:723` | `@capacitor/browser` (discussion forum) and `@capgo/inappbrowser` (login, logout) | **Yes**, 12 files | SDK: **yes** (peer + branches in Phase 8). App: after its step 14 |
| `cordova-plugin-awesome-shared-preferences` | **None.** Only `shared-preferences-android.ts` (Cordova binding) | `SharedPreferencesCapacitorImpl` → `@capacitor/preferences` | No | **Yes, with Phase 8.** Decided 2026-12-07: no data migration. Capacitor mode is already live in both stores (iOS 3.0.1, Android 3.1.1/2.1.1) and working, and upgraded users already started with fresh storage |
| `sb-cordova-plugin-db` | **None in TS.** `DbServiceCapacitorImpl` uses `@capacitor-community/sqlite` | `@capacitor-community/sqlite` | No direct TS use | **Not yet.** (1) `sb-cordova-plugin-sync` Android imports `org.sunbird.db.SunbirdDBHelper` from this plugin, so it is a native dependency until the sync plugin is converted (gap G1). (2) Old Cordova-mode data is not needed (no data migration, decided 2026-12-07) |
| `sb-cordova-plugin-utility` | **Yes, in one place.** `content/handlers/export/deletete-temp-dir.ts:13` calls `sbutility.rm` with no platform guard (gap G2), so it runs in Capacitor mode. All other calls (13 shared files) are in Cordova else-branches, or in Cordova-only classes (`device-info-impl.ts`, `app-info-impl.ts`) | `@capacitor/filesystem` through `FileService` (already used by every guarded branch); `CapacitorDeviceInfoImpl`, `AppInfoCapacitorImpl` | No | **Not yet.** Fix G2 first (one guarded branch using `fileService.removeRecursively`), then it can go. App side: its Android build needs `play:app-update` only because of this plugin, so that Gradle line goes with it |
| `sb-cordova-plugin-sync` (**not declared as a peer**, but used) | **Yes.** `api/network-queue/impl/network-queue-impl.ts:31` calls `sbsync.enqueue` with no guard (gap G1); also used by `sync-assessment-events-handler.ts`, `update-content-state-api-handler.ts`, `telemetry-service-impl.ts` | None yet. Plan: wrap the same native code as a Capacitor plugin + `NetworkQueueCapacitorImpl` (app week 2) | Yes: `enqueue.service.ts`, `network-availability-toast.service.ts` | **No.** Needed until G1. Add it to `peerDependencies` so the dependency is visible |

## 2. Summary

**Not used in Capacitor mode and safe to remove now (peer entries):**
1. `sb-cordova-plugin-customtabs`
2. `jjdltc-cordova-plugin-zip`

Neither is used by the SDK in Capacitor mode, neither is used by the app, and neither has native dependents or stored data. Their Cordova classes (`webview-runner-impl.ts`, `zip-service-impl.ts`) are deleted in Phase 8.

**The SDK no longer needs these in Capacitor mode, but the app still calls them directly:**
3. `cordova-plugin-android-downloadmanager`: the SDK peer can go now; the app needs the native plugin until its step 15.
4. `cordova-plugin-inappbrowser`: the SDK peer can go now; the app needs the native plugin until its step 14.

**Still needed:**
5. `sb-cordova-plugin-utility`: one unguarded call (G2). Small fix, then removable.
6. `sb-cordova-plugin-db`: native dependency of the sync plugin, plus old data.
7. `cordova-plugin-awesome-shared-preferences`: unused; remove with Phase 8 (no data migration, decided 2026-12-07).
8. `sb-cordova-plugin-sync` (undeclared): the network queue (G1).

## 3. App-side extras found

| Package in the app | Used? | Action |
|---|---|---|
| `cordova-zip-plugin` (= jjdltc zip) | No. It only satisfies the SDK peer | Uninstall from the app with step "remove unused" (also remove it from `includePlugins` in the 5 configs) |
| `cordova-plugin-zip` 3.1.0 (`zip` global) | Not by app or SDK code, but **`cordova-plugin-code-push` declares it as a dependency** (code-push unzips downloaded updates) | Uninstall together with code-push (app step 3) |

## 4. Bug found while checking

`player-pdf.component.ts:537` and `player-video.component.ts:880` note that `enqueue()` depends on the native `sb-cordova-plugin-db` singleton, which the app never initialises (no `db.init()`), so it **always fails**. The code swallows the error and saves progress locally instead. Server-side progress sync through the native queue is therefore not working in Capacitor mode today. Gap G1 (Capacitor sync plugin + `NetworkQueueCapacitorImpl`) must fix this, and offline progress sync must be tested on devices.

## 5. Phase 8 removal list (when the blockers are cleared)

| Cordova code to delete | Blocked by |
|---|---|
| `auth/.../webview-runner-impl.ts` + the Cordova branch in both session providers | nothing |
| `util/zip/impl/zip-service-impl.ts` + its binding | nothing |
| `util/download/impl/download-service-impl.ts` + binding; `cordova['exec']` fallback in `telemetry-auto-sync-service-impl.ts:20` (G4) | nothing for the SDK |
| `cordova.InAppBrowser` branches (`course-service-impl.ts:403`, `profile-service-impl.ts:723`) | nothing for the SDK |
| `util/shared-preferences/impl/shared-preferences-android.ts` + `'cordova'` case | nothing (no data migration) |
| `db/impl/db-cordova-service.ts` + binding | G1 |
| `util/device/impl/device-info-impl.ts`, `util/app/impl/app-info-impl.ts` + bindings; every `sbutility` else-branch in the 13 shared files | G2 fix |
| `network-queue-impl.ts` `sbsync` use | G1 |
| G6 (found 2026-12-07): `telemetry/impl/decorator-impl.ts:93` builds `pdata.platform` from `window['device']` (only `cordova-plugin-device` provides it). Use `getPlatform()` + an OS version saved by `initPlatformUtil()` from `Device.getInfo()` | nothing; the app then uninstalls `cordova-plugin-device` |
| `src/__test__/cordova-mocks.js`, Cordova `plugins/*.d.ts`, the `'cordova'` platform value | all of the above |

## 6. Proposed next actions

1. Now: remove the peers `sb-cordova-plugin-customtabs`, `jjdltc-cordova-plugin-zip`, `cordova-plugin-android-downloadmanager` and `cordova-plugin-inappbrowser` from `package.json`. Validate with `tsc`, `build:prod` and Jest.
2. Now: add `sb-cordova-plugin-sync` to `peerDependencies` (undeclared but used).
3. Fix G2 (`deletete-temp-dir.ts`) with a Capacitor branch and a spec. `sb-cordova-plugin-utility` can then go.
4. App: uninstall `cordova-zip-plugin` (unused); `cordova-plugin-zip` goes with code-push (step 3).
5. Week 2: G1 sync plugin. Then `sb-cordova-plugin-db` and `sbsync` can go.
6. No data migration (decided 2026-12-07): `cordova-plugin-awesome-shared-preferences` goes with Phase 8; `sb-cordova-plugin-db` goes after G1.

## 7. G6 detail: telemetry `pdata.platform` (2026-12-07)

**Where:** `src/telemetry/impl/decorator-impl.ts:93`, in `patchPData()`, runs for every telemetry event when the app has not set `pdata.platform`:
```ts
pData.platform = `${window['device']?.platform}-${window['device']?.['version'] || window['device']?.['sdkVersion']}`;
```
`window.device` exists only when the native `cordova-plugin-device` is installed. The app removed its last direct use of that plugin (app step 6), so this line is the only thing keeping the plugin in the app.

**Other `window.device` reads:** `device-info-impl.ts` (Cordova-only class; Capacitor mode binds `CapacitorDeviceInfoImpl`, `sdk.ts:345`) and the Cordova fallbacks in `platform-util.ts`. Neither runs in Capacitor mode.

**Value today:** Cordova plugin gives `platform` = `Android` / `iOS` and `version` = OS version (`14`, `18.2`), so events carry e.g. `Android-14`. `@capacitor/device` gives `platform` = `android` / `ios` / `web` and `osVersion` = the same OS version string.

**Change:**
1. `platform-util.ts`: `initPlatformUtil('capacitor')` already calls `Device.getInfo()`; also keep `osVersion`. Add `getTelemetryPlatform()`: in Capacitor mode returns `<Android|iOS|web>-<osVersion>` (same casing as the Cordova plugin so dashboards don't split); otherwise (Cordova mode, or before init) keeps the old `window.device` expression unchanged.
2. `decorator-impl.ts:93`: `pData.platform = getTelemetryPlatform();`.
3. Specs: new `platform-util.spec.ts` (Capacitor android/ios/web, Cordova fallback, no device); decorator spec case for `pdata.platform`.

**Risk:** low. Same output format; Cordova mode unchanged. If `initPlatformUtil` has not run yet (events before SDK init), the Cordova expression is used, which is what happens today.

**After release:** the app uninstalls `cordova-plugin-device` and removes it from `ios.includePlugins` in its 5 Capacitor configs.

## 8. Week 1 batch: peers (1.8), G2, G4, G5 (2026-12-09)

### 8.1 Peers (app task 1.8)
Remove from `peerDependencies`: `sb-cordova-plugin-customtabs`, `jjdltc-cordova-plugin-zip`, `cordova-plugin-android-downloadmanager`, `cordova-plugin-inappbrowser` (section 1: none is used in Capacitor mode). Add `sb-cordova-plugin-sync` (`github:Sphere/capacitor-plugin-sync#fix/ios-crash-fixes`, the app's entry), used with no guard by the network queue until G1. `cordova-plugin-awesome-shared-preferences` stays until the Cordova binding is deleted (task 4).

### 8.2 G2: `content/handlers/export/deletete-temp-dir.ts`
Last step of `exportContent()` (`content-service-impl.ts:359`). Calls `sbutility.rm(destinationFolder + 'tmp/')` on every platform; both callbacks resolve, so an error never stops the export. In Capacitor mode `sbutility` is the native utility plugin, the last unguarded use outside G1.
Change: constructor takes an optional `FileService`; when `getSdkPlatform() === 'capacitor'`, `fileService.removeRecursively(Path.ensureFileUri(tmpDirPath))`, swallowing errors like today. Cordova keeps `sbutility.rm`. Same shape as `delete-content-handler.ts:172`.

### 8.3 G4 and G5: the `downloadManager` global
`DownloadServiceCapacitorImpl`'s constructor writes a shim to `window.downloadManager`; `course-service-impl.ts:311,326`, `certificate-service-impl.ts:123,138`, `content-service-impl.ts:1010,1024` and `telemetry-auto-sync-service-impl.ts:17` call that global. It works only because `postInit()` resolves `downloadService` before those calls; any earlier call throws `downloadManager is not defined`. G4: if the global has no `fetchSpeedLog`, the telemetry auto-sync falls back to `cordova['exec']('DownloadManagerPlugin', ...)`, which does not exist in Capacitor mode.
Change:
1. New `util/download/impl/download-manager.ts`: `getDownloadManager()` returns the Capacitor shim (created once, on first use) in Capacitor mode, else the Cordova global. Move `createDownloadManagerShim()` there.
2. Course, certificate and content services, telemetry auto-sync and `DownloadServiceCapacitorImpl` call `getDownloadManager()` instead of the global. `DownloadServiceCapacitorImpl` still assigns `window.downloadManager` (host app code may read it).
3. Telemetry auto-sync: the `cordova['exec']` fallback runs only in Cordova mode (unchanged there); in Capacitor mode the shim always has `fetchSpeedLog`. A missing speed log (`distributionInKBPS` undefined) now skips the event instead of throwing in `Object.keys`.
Injecting `DownloadService` (the earlier plan) does not fit: its API is the queued download list, not single enqueue/query calls. Cordova behaviour is unchanged.

### 8.4 Not in this batch
G1 (sync queue, needs a Capacitor sync plugin) and task 4 (delete Cordova code) stay open. G3 is the same issue as G6, fixed 2026-12-07.

## 9. G1 analysis: the sync queue (`sbsync`) (2026-12-09)

### 9.1 What the SDK calls
`sbsync` is the JS global of `sb-cordova-plugin-sync` (`github:Sphere/capacitor-plugin-sync#fix/ios-crash-fixes`). It is still a Cordova plugin (`CordovaPlugin` / `CDVPlugin`) running through Capacitor's Cordova compat layer. Four calls, none guarded by platform:

| SDK file | Call | Purpose |
|---|---|---|
| `api/network-queue/impl/network-queue-impl.ts:29` | `sbsync.enqueue(body, entry, shouldSync, ok, err)` | Insert a request (telemetry, course progress, assessment) into `network_queue`; optionally sync now |
| `course/handlers/update-content-state-api-handler.ts:28` | `sbsync.onSyncSucces(cb)` | Course progress synced → update local state |
| `course/handlers/sync-assessment-events-handler.ts:106` | `sbsync.onSyncSucces(cb)` | Assessment events synced |
| `telemetry/impl/telemetry-service-impl.ts:126` | `sbsync.onAuthorizationError(cb)` | 401 on a queued request → app refreshes the session |

`sbsync.sync()` exists in the plugin but the SDK does not call it (sync happens inside `enqueue` when `shouldSync` is true). The app also calls `sbsync` directly (`enqueue.service.ts`, `network-availability-toast.service.ts`).

### 9.2 What the native side does today
- **Android** (`SyncPlugin.java`, about 1,000 lines with helpers): keeps `network_queue` in `GenieServicesSQLite.db`, the same file `@capacitor-community/sqlite` (SQLCipher) manages for the SDK, opened through `org.sunbird.db.SunbirdDBHelper` from `sb-cordova-plugin-db` (`selfInitIfNeeded`, added in the fork, fixes the "enqueue always fails" bug in section 4). This is why `sb-cordova-plugin-db` cannot go before G1.
- **iOS** (`SyncPlugin.swift`, about 1,200 lines): already moved `network_queue` to its own file `sbsync_network_queue.db` because two SQLite engines writing one file corrupted it ("database disk image is malformed"). It copies pending rows from the old file once, read-only. iOS does **not** depend on `sb-cordova-plugin-db`.
- Both: POST each queued request, call the post-sync handlers (telemetry offset, course progress), emit `onSyncSucces`, and on 401 rebuild the auth headers from stored preferences and emit `onAuthorizationError`.

### 9.3 Problems found (record only, not fixed in week 1)
1. **Android shares `GenieServicesSQLite.db` across two SQLite engines** (Android SQLite via `SunbirdDBHelper` and SQLCipher via `@capacitor-community/sqlite`), the same pattern that corrupted the file on iOS. Not seen on Android yet.
2. **401 retry reads the wrong preference store.** The plugin reads tokens from `org.ekstep.genieservices.preference_file` (Android SharedPreferences / iOS UserDefaults suite). In Capacitor mode the SDK writes them through `@capacitor/preferences` (`CapacitorStorage`). Normal requests are fine (the SDK puts the headers into the queued request before `enqueue`), but the header rebuild after a 401 sends `Bearer null`.

### 9.4 Options for G1
| Option | Work | Removes | Risk |
|---|---|---|---|
| **A. Convert the plugin to a Capacitor plugin** (same native logic, `Plugin`/`CAPPlugin` bridge, `notifyListeners` for the two events). Android gets its own queue file like iOS, so `SunbirdDBHelper` goes. Preferences read from `CapacitorStorage`. SDK: `NetworkQueueCapacitorImpl` + Capacitor listeners in the 3 handlers, behind `getSdkPlatform() === 'capacitor'` | Plugin repo (Android + iOS) + SDK + app (2 services). About 3–4 days plus device tests | `sb-cordova-plugin-sync`, `sb-cordova-plugin-db` | Medium. Native port; logic unchanged |
| B. Rewrite the queue in TypeScript (SDK writes `network_queue` through `DbService`, posts through `ApiService`, runs on network change / app resume) | SDK only. About 4–5 days | Same as A | Higher: no background sync while the WebView is paused; changes timing of telemetry and progress sync |

**Recommendation: A** (it matches the plan in section 1: "wrap the same native code as a Capacitor plugin"). It keeps sync timing and retry rules the same and fixes both problems in 9.3. Branch (decided 2026-12-09): `feature/capacitor8-sync-plugin` in `Sphere/capacitor-plugin-sync`, created from `fix/ios-crash-fixes` (5d2e2eb). Schedule: week 2, then remove `sb-cordova-plugin-db`.

## 10. Check after app steps 12 and 13 (2026-12-14): what still depends on the removed plugins

The app removed `cordova-plugin-advanced-http`, `cordova-plugin-file`, `cordova-plugin-file-transfer` and their `@awesome-cordova-plugins` wrappers (app steps 12, 13).

### 10.1 SDK TypeScript: no dependency
- No `cordova.plugin.http`, `cordova.file`, `resolveLocalFileSystemURL`, `requestFileSystem` or `FileTransfer` use in `src` (specs included).
- `src/util/file/index.ts` keeps its own copies of the Cordova file types (`Entry`, `DirectoryEntry`, `FileEntry`, `LocalFileSystem`): plain interfaces, no plugin needed. `FileServiceImpl` uses `@capacitor/filesystem`.
- SDK API calls: `CsModule` uses `HttpClientBrowserAdapter` when `platform` is `'capacitor'` (`sdk.ts:450`). Only Cordova mode uses `HttpClientCordovaAdapter` (`cordova.plugin.http` in `@project-sunbird/client-services`). The app runs `platform: 'capacitor'` (`app.module.ts:394`).

### 10.2 New gap G7: the sync plugin's Android code needs advanced-http (and, through it, cordova-plugin-file)
- `sb-cordova-plugin-sync` Android `network/HttpOperation.java` and `network/ApiServiceImpl.java` import `com.silkimen.http.*` (`HttpRequest`, `HttpBodyDecoder`, `JsonUtils`, `OkConnectionFactory`, `TLSConfiguration`). Those classes ship only inside `cordova-plugin-advanced-http`. The plugin's `plugin.xml` does not declare it, so the week 1 `<dependency>` scan missed it. Same on branch `feature/capacitor8-sync-plugin` (5d2e2eb).
- `cordova-plugin-advanced-http` Android `CordovaHttpDownload.java` imports `org.apache.cordova.file.FileUtils`, so `cordova-plugin-file` is needed too.
- Found when the app's Android build failed after step 12 (23 `javac` errors, `package com.silkimen.http does not exist`).
- iOS is not affected: the iOS sync plugin uses `URLSession`.
- **App action (2026-12-14):** the two native packages are kept in the app's `devDependencies` (Android only; not in iOS `includePlugins`) until G1. The app's own code no longer uses them.
- **G1 action:** the Capacitor sync plugin must replace the `com.silkimen.http` calls with its own HTTP code (`HttpURLConnection` or OkHttp), so both packages can then be uninstalled.

### 10.3 Task 2.6: Capacitor 8 alignment (done 2026-12-14)
Before: devDependency `@capacitor/core` 5.7.8; peers `@capacitor/filesystem` 5.2.2 (exact), `@capacitor/browser` ^5, `@capacitor/device` ^5.0.8, `@capacitor-community/sqlite` ^7.0.3, while the app runs Capacitor 8 (`--legacy-peer-deps` hid it).

After: every Capacitor entry in `devDependencies` and `peerDependencies` uses the app's range: `@capacitor/core` ^8.0.2 (dev) / ^8.0.0 (new peer: the SDK imports it and leaves it to the app), `@capacitor/app` ^8.0.0, `@capacitor/browser` ^8.0.0, `@capacitor/device` ^8.0.0, `@capacitor/filesystem` ^8.1.2, `@capacitor/network` ^8.0.0, `@capacitor/preferences` ^8.0.0, `@capacitor-community/sqlite` ^8.0.0, `@capgo/capacitor-zip` ^8.1.17, `@capgo/inappbrowser` ^8.6.14 (was a peer at ^8.0.0 only; now also a devDependency). Installed: core 8.7.1, browser 8.0.5, device 8.0.3, filesystem 8.1.6, sqlite 8.1.1.

Checks: `tsc --noEmit` 0 errors (TS 4.3.5, `skipLibCheck`); `build:prod` OK, and the bundle loads the same external packages as before (all Capacitor packages stay externals, none bundled); the only code difference from the 9 Dec bundle is the week 1 network-queue change, so the upgrade changes no runtime code; Jest 189 suites / 1177 tests pass (2 skipped). Runtime was already Capacitor 8 on devices, because the bundle uses the app's copies. No publish (last phase).
