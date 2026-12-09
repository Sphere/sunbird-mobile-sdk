# AI Execution Rules

You are acting as a migration engineer implementing this plan.

The migration strategy defined in this document is the source of truth. Do not redesign the architecture unless a blocker is discovered.

## Repository Context

SDK:
OFFICE/SPHERE/capacitor-sphere-version/sunbird-sdk

Host Application:
OFFICE/SPHERE/capacitor-sphere-version/sphere-mobile

Target Branch:
feature/migrate-to-capacitor

## Working Rules

1. Follow phases strictly in order.
2. Never skip a phase.
3. Complete one phase before starting the next.
4. Preserve all existing Cordova implementations.
5. Create parallel Capacitor implementations.
6. Use Inversify bindings to switch implementations.
7. Do not remove Cordova code until Phase 8.

## Before Making Changes

For every phase:

* Locate relevant files.
* Explain findings.
* List impacted files.
* Identify dependencies.
* Verify assumptions against actual code.

Create:

* phase-N-analysis.md and move to AI_DOCS folder

before modifying code.

## During Implementation

For every code change:

* Show files modified.
* Explain why the change is required.
* Generate a unified diff.
* Verify TypeScript compilation.
* Verify dependency injection bindings.
* Verify imports.

## After Implementation

Generate:

* phase-N-summary.md and move to AI_DOCS 

containing:

* Changes completed
* Files modified
* Risks discovered
* Outstanding work
* Validation status

## Validation Requirements

After every phase:

Run:

* npm install
* npm run build:dev


If the repository contains alternative build commands, identify and use them.

## Phase Execution

Phase status (updated 2026-12-07):

| Phase | Scope | Status |
|---|---|---|
| 0 | Platform scaffold (`SdkConfig.platform` `'capacitor'`, switch block in `sdk.ts`) | Done |
| 1 | DeviceInfo (`@capacitor/device`) | Done |
| 2 | SharedPreferences, network, app info | Done |
| 3 | DbService (`@capacitor-community/sqlite`) | Done |
| 4 | InAppBrowser → `@capgo/inappbrowser` | Done |
| 5 | ZipService (`@capgo/capacitor-zip`) | Done |
| 6 | DownloadService (`capacitor-plugin-downloadmanager`) | Done |
| 7 | `sbutility` (sb-cordova-plugin-utility) Capacitor bypass | Done |
| 8 | **Cordova removal** (owner: Pavithra) | **Current phase** |

Phases 0 to 7 were done earlier; their analysis and summary docs are in `AI_DOCS/`. Phase 8 onward is owned by Pavithra.

Current Phase:
Phase 8 – Remove Cordova (target: end of app week 4, Thu 31 Dec 2026)

Read `AI_DOCS/phase-8-analysis.md` first. Tasks:

1. Remove the Cordova peers that Capacitor mode no longer uses: `sb-cordova-plugin-customtabs`, `jjdltc-cordova-plugin-zip`, `cordova-plugin-android-downloadmanager`, `cordova-plugin-inappbrowser`, `cordova-plugin-awesome-shared-preferences`. Declare `sb-cordova-plugin-sync` as a peer until G1 is done. **Done 2026-12-09 (`67643f34`) except `cordova-plugin-awesome-shared-preferences`, which goes with task 4 (its Cordova binding still exists).**
2. Fix gap G2: `content/handlers/export/deletete-temp-dir.ts` calls `sbutility.rm` with no platform guard. Then remove `sb-cordova-plugin-utility`. **G2 done 2026-12-09 (`67643f34`); G4/G5 (`downloadManager` global, `cordova.exec` speed log) done too. The utility peer goes with task 4 (Cordova else-branches still call `sbutility`).**
3. Fix gap G1: Capacitor sync plugin + `NetworkQueueCapacitorImpl` (replaces `sbsync` in `network-queue-impl.ts`). Then remove `sb-cordova-plugin-sync` and `sb-cordova-plugin-db`. **Analysed 2026-12-09 (`phase-8-analysis.md` section 9); app week 2 on branch `feature/capacitor8-sync-plugin` of `Sphere/capacitor-plugin-sync`.**
4. Delete every Cordova implementation, binding and `else` branch, the `'cordova'` platform value, `src/__test__/cordova-mocks.js` and the Cordova `plugins/*.d.ts` (full list in `phase-8-analysis.md` section 5).
5. Validate with `npm install --legacy-peer-deps`, `tsc`, `npm run build:prod` and `npm test`; publish SDK 7.1.0 and pin it in sphere-mobile. Publishing (SDK and plugins) happens only in the last phase; until then test by copying `dist/` into the app's `node_modules/@aastrika_npmjs/sunbird-sdk` (decided 2026-12-09).

Exit check: no `cordova`, `sbutility`, `sbsync`, `JJzip` or `customtabs` left in `src/`, and no Cordova package in `package.json`.

Write `AI_DOCS/phase-8-summary.md` when Phase 8 is complete.

At the end of each phase provide:

READY FOR PHASE X APPROVAL

and wait for approval before proceeding.
