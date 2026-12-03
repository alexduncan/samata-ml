# Progressive Web App Installation and Offline Support

**Status:** draft | **Updated:** 2026-12-03T13:34:00Z
**Authors:** Google Antigravity (Gemini 4 Neon High) | **Created:** 2026-12-03T13:34:00Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/pwa-install-and-offline.md](history/pwa-install-and-offline.md)

## Goal

**Current behaviour:** `samata-ml` is a client-side static application built into `dist/` with hashed `/bundles/` assets, a pinned `/web-ml/{version}-{graph-digest}/` runtime, compiled `/content/` fragments, and 8 bundled + 3 direct-remote `/datasets/` entries (`scripts/build-assets.ts`). However, `public/` contains no Web Application Manifest, favicons, app icons, or Service Worker (`index.html#L1-L13`), `scripts/static-server.ts` has no `.webmanifest` MIME mapping, `navigator.storage.persist()` is never requested, and the reload banner in `src/app.ts` only reacts to worker-failure probes of `/release.json` (`src/common/release/stale-release.ts`). This leaves [Known gap 6](../README.md#known-gaps) and the service-worker portion of `TODO-45` open.

**Target behaviour:** After a single online visit over HTTPS, users can install `samata-ml` directly from supporting browsers via a valid Web Application Manifest (`/manifest.webmanifest` and icons under `/icons/`) and use the entire application offline via an offline-first Service Worker (`/sw.js`). All app shell assets, workers, the `web-ml` WASM runtime, compiled Help/content pages, dataset descriptors/datasheets, and all 8 bundled sample CSVs are precached atomically per build so learners can load bundled samples or upload local CSVs and train/compare models offline while preserving `crossOriginIsolated === true`. When a newer release installs in the background, the existing reload banner prompts the user only when no training run or protected save is active, and clicking **Reload** activates the waiting Service Worker cleanly. Remote-only datasets (`csvOrigin: 'remote'`) surface a clear offline notice in their datasheet and error state, and Help & Guide documents installation and offline limits.

**Why:** Fulfils [VISION.md §1 (Zero-Install)](../VISION.md) and [§12 (Digital-divide responsiveness)](../VISION.md), closes [ARCHITECTURE.md](../ARCHITECTURE.md) Service Worker requirements ([Known gap 6](../README.md#known-gaps)) and the caching/update strategy half of [TODO-45](../TODO.md), and lets students and educators run `samata-ml` locally without internet access or OS packaging overhead.

## Scope

**In scope**

- Web Application Manifest (`public/manifest.webmanifest`), `<link rel="manifest">`, `<meta name="theme-color">`, and placeholder SVG + PNG app icons under `public/icons/` derived from `css/root.css` palette tokens.
- `.webmanifest` MIME type (`application/manifest+json; charset=utf-8`) in `scripts/static-server.ts`.
- Production-only offline-first Service Worker (`src/sw.ts` + pure helpers in `src/common/pwa/sw-logic.ts`), compiled by `scripts/build-assets.ts` into `dist/sw.js` with a build-generated atomic precache manifest covering the app shell, `/bundles/*`, `/web-ml/{version}-{graph-digest}/*`, `/assets/*`, `/icons/*`, `/manifest.webmanifest`, `/content/**`, and `/datasets/**` (including all 8 bundled `data.csv` files).
- Preservation of `COOP`/`COEP`/`CORP` and CSP headers on cached and synthetic responses so `crossOriginIsolated` stays `true` offline.
- Client-side PWA lifecycle controller (`src/common/pwa/pwa-controller.ts`) and online status store (`src/common/pwa/online-status.ts`): production-only SW registration, best-effort `navigator.storage.persist()`, visibility-triggered update checks, waiting-SW reload banner coordination deferred during active training or protected saves, and `SKIP_WAITING` + `controllerchange` hand-off.
- Offline-aware notice on remote sample datasheets (`src/features/data/app-datasheet-dialog.ts`) and offline remote-dataset load error copy (`src/features/data/app-data-view.ts`).
- Plain-English **Installing and using samatā.ml offline** section in `content/en/pages/help.md`.
- Unit tests (`bun:test`) and Playwright E2E tests (`tests/pwa-offline.e2e.ts`) on `DIST_URL`, plus specification sync and queueing final icon artwork in `specification/HUMAN.md`.

**Out of scope**

- Custom in-app install button (`beforeinstallprompt` chrome), persistent online/offline status badge in the sidebar, or dedicated install modal (browser-native install + Help prose only; preserves sidebar visual parity).
- Standalone native desktop wrappers (Electron/Tauri) or compiled local-server executables.
- Caching or redistributing the 3 direct-remote datasets (COMPAS Recidivism, Palmer Penguins, Credit Card Default); COMPAS carries `NOASSERTION` and must remain browser-direct remote.
- Dynamic `import()` route code-splitting or broader memory/bundle performance budgets (remaining part of `TODO-45`).
- Any changes to `../web-ml` or `vendor/web-ml/`.

**Constraints and invariants**

- **Cross-origin isolation offline:** `window.crossOriginIsolated` MUST remain `true` when loaded from the Service Worker cache while offline. Every cached same-origin response retains its origin `COOP`/`COEP`/`CORP` headers; any synthetic error response emitted by `src/sw.ts` MUST explicitly attach `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`, and `Cross-Origin-Resource-Policy: same-origin`.
- **No CSP relaxation:** `public/_headers` already allows `worker-src 'self'`, `manifest-src 'self'`, `script-src 'self' 'wasm-unsafe-eval'`, and `img-src 'self' data: blob:`. Do not loosen CSP directives or inline scripts/styles.
- **No dev-server interference:** `dev` builds (`buildDevBundle` / `APP_URL`) MUST NOT emit or register `/sw.js` (`PWA_ENABLED === false`), preserving `/__hmr` live reload and existing dev E2E tests.
- **Bypass control and external endpoints:** `src/sw.ts` MUST bypass (never intercept or cache) `/release.json`, `/__checkout`, `/__hmr`, non-GET requests, and all cross-origin requests (preserving Umami telemetry gating and direct-remote CSV CORS / SHA-256 verification).
- **No regression on public SVG artwork tests:** Place icon SVGs under `public/icons/`, never `public/assets/`, so the 9-file classifier artwork assertions in `tests/public-svg-build.test.ts` and `tests/public-svg-assets.e2e.ts` remain unchanged.
- **No `release.json` schema break:** Preserve the exact `{ version, build, workers: { storage, training, analysis } }` payload asserted by `tests/build-cache-invalidation.test.ts` (`REL-CACHE-1`).
- **Baseline Widely Available & WCAG 2.2 AA:** Compile `src/sw.ts` as a classic Service Worker (`format: 'iife'`) for universal browser support; feature-detect `navigator.serviceWorker` and `navigator.storage?.persist`; keep all UI copy in British English via `@nanostores/i18n` with zero literal colours in CSS.
- **Visual parity untouched:** Reuse existing `.notification.notification-alert` (update banner and load error) and `.notification.notification-info` (datasheet remote notice) without changing sidebar layout or tokens.

## Required reading

- `specification/ARCHITECTURE.md` §Delivery and Caching — caching headers, isolation headers, SPA fallback, and Service Worker target contract.
- `specification/sample-datasets.md` §5–§6 — bundled vs direct-remote dataset output paths, versioned query strings, and licensing boundary.
- `specification/COMPONENTS.md` §1, §4, §6–§8 — Baseline Widely Available rule, Lit conventions, closed token vocabulary, and i18n rules.
- `specification/content-and-i18n.md` §Static Content — Markdown validation rules for `content/en/pages/help.md`.
- `specification/testing.md` §End-to-End (E2E) Testing — `DIST_URL`/`APP_URL` server rules, `/__checkout` guard, and three-browser E2E rules.

## Codebase context

Facts verified by `codebase-scout`, so downstream agents need not re-sweep the tree.

- **Relevant specifications:** `specification/ARCHITECTURE.md` (Delivery and Caching, Service Worker target), `specification/README.md` (Known gap 6), `specification/TODO.md` (`TODO-45`), `specification/sample-datasets.md` (§5–§6), `specification/testing.md`.
- **Relevant implementation:**
  - `index.html#L1-L13` — HTML template (no manifest, theme-color, or icon links yet).
  - `public/_headers#L1-L17` — baseline headers (`manifest-src 'self'`, `worker-src 'self'`, COOP/COEP/CORP).
  - `scripts/build-assets.ts#L163-L373` — `runBuild` emits `web-ml/`, `public/`, `content/`, `datasets/`, 3 workers, `BUILD_ID`, `app.js`/`style.css` bundles, `release.json`, `_headers`, `robots.txt`, and `index.html`.
  - `scripts/build-public-assets.ts#L31-L54` — `copyOptimisedPublicFiles` validates `<svg xmlns="http://www.w3.org/2000/svg">` and runs SVGO on lowercase `.svg` files; copies non-SVG files byte-for-byte.
  - `scripts/build-constants.ts#L4-L59` and `src/types/env.d.ts#L1-L34` — build-time `define` constants (`DEBUG`, `APP_VERSION`, `BUILD_ID`, worker URLs, index versions).
  - `scripts/release-headers.ts#L69-L191` — injects `Cache-Control: public, max-age=0, must-revalidate` on `/*` and `immutable` on `/bundles/*` and `/web-ml/*`; enforces 2000-char line and 100-rule Cloudflare limits.
  - `scripts/static-server.ts#L17-L83` — `contentTypeFromPath` (missing `.webmanifest`) and `serveStaticFile` with SPA fallback on extension-less 404s.
  - `scripts/server.ts#L347-L400` — handles `/__checkout` and `/__hmr` before `serveStaticFile`.
  - `src/common/release/stale-release.ts#L1-L77` — `$staleAssetDetected`, `checkForNewerRelease`, `installStaleReleaseDetection`.
  - `src/app.ts#L82-L86,L331-L338,L632-L712` — renders reload banner on `$staleAssetDetected`, bootstraps shell and listeners.
  - `src/stores/training.store.ts#L14-L35,L136-L138` — `$trainingSession` (`TrainingSessionStatus`, terminal statuses `'complete' | 'cancelled' | 'failed'`).
  - `src/features/models/training/training-service.ts#L157-L172` — `$publicationPending`.
  - `src/features/data/sample-datasets.ts#L9-L130` & `src/features/data/ingestion/fetch-source.ts#L104-L169` — fetches `/datasets/*` with `?v=...` query params and direct-remote CSVs with SHA-256 verification.
  - `src/features/data/app-datasheet-dialog.ts#L10-L17,L133-L153,L233-L250` — renders `remoteSourceUrl` notice inside `.notification.notification-info`.
  - `src/features/data/app-data-view.ts#L52-L59,L648-L651,L766-L788,L871-L893` — passes `remoteSourceUrl` and renders selection load errors from `INGESTION_ERROR_MESSAGES` (`src/features/data/ingestion/errors.ts#L4-L59`).
  - `content/en/pages/help.md#L1-L37` — Help & Guide page compiled into `/content/en/pages/help.html`.
- **Tests and commands:**
  - `tests/build-cache-invalidation.test.ts#L133-L302` (`REL-CACHE-1`, `REL-CACHE-3`) — `bun test tests/build-cache-invalidation.test.ts`
  - `tests/public-svg-build.test.ts#L9-L59` (`SVG-BUILD-1`) & `tests/public-svg-assets.e2e.ts` — checks exact 9 SVGs in `assets/`
  - `tests/csp-and-console.e2e.ts`, `tests/training-runtime.e2e.ts`, `tests/app-shell.e2e.ts` (`REL-STALE-1..3`) — `bun run test:e2e:blocking`
  - Verification commands from `AGENTS.md`: `bun run check`, `bun test <path>`, `bun run lint`, `bun run content:check`, `bun run build`, `bun run deploy:dry-run`, `bun run test:stories`, `bun run test:e2e <file>`, `bun run test:e2e:blocking`, `bun test tests/style-tokens.test.ts`, `bun run plans:check`.
  - _(Baseline commands could not be executed in the planning session because the workspace PreToolUse shell hook failed with `Module not found "./.agents/scripts/whitelist-check.ts"`; implementer runs baseline checks before T1.)_
- **Web guidance:** None — `modern-web-guidance` CLI could not run during planning due to the broken workspace shell hook (`whitelist-check.ts`); every API used (Web App Manifest, classic Service Worker, Cache Storage, `navigator.storage.persist()`, `navigator.onLine`) is Baseline Widely Available and feature-detected.
- **Visual reference:** None — reuses existing `.notification.notification-alert` (reload banner / error alert) and `.notification.notification-info` (remote datasheet notice) unchanged; no new shell chrome or mockups required.
- **Domain skills:** `lit-component-implementer` for `T4` (minor Lit property/i18n updates in `app-datasheet-dialog.ts` and `app-data-view.ts`).
- **Assumptions requiring verification:** Self-signed localhost HTTPS certificate behaviour for Service Worker registration in Playwright Firefox and WebKit (`DIST_URL` uses `ignoreHTTPSErrors: true`); verify during T5 whether all three Playwright engines register `/sw.js` on `DIST_URL` or whether Firefox/WebKit require a specific Playwright context flag or Chromium-scoped SW test alongside cross-browser manifest checks.

## Technical decisions

| Decision                                                               | Chosen approach and rationale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Rejected alternative / trade-off                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1 — Precache scope (user decision A1, 2026-12-03)                     | Precache all same-origin production runtime assets on Service Worker `install`, including all 8 bundled sample CSVs (~10 MB total), dataset descriptors/datasheets, compiled `/content/**`, `/web-ml/{version}-{graph-digest}/*`, `/bundles/*`, `/assets/*`, `/icons/*`, `/manifest.webmanifest`, and `/index.html`. Guarantees every bundled sample works offline immediately after a single visit.                                                                                                                                                                                                   | On-demand CSV caching — rejected by user because learners installing the app before going offline would be unable to open any sample dataset they had not previously clicked online.                                                                                                                 |
| D2 — Atomic per-build cache & query-ignoring lookup                    | Name the Service Worker cache `samata-ml-<12-hex-precache-digest>` (derived from `BUILD_ID` + sorted precache URLs/content hashes) and embed `SW_CACHE_NAME` and `SW_PRECACHE_URLS` directly into `dist/sw.js` via `Bun.build` `define`. Match precached same-origin GET requests with `ignoreSearch: true` so runtime `?v=<hash>` requests for `/content/*` and `/datasets/*` hit their build-matched cached files offline. Delete all other `samata-ml-*` caches on `activate`.                                                                                                                      | Runtime manifest JSON fetch (`sw-precache.json`) or modifying `release.json` — rejected because modifying `release.json` breaks `REL-CACHE-1`, and embedding the list inside `sw.js` guarantees a byte-different `/sw.js` on every asset change so browser SW update checks always trigger reliably. |
| D3 — Classic Service Worker format                                     | Bundle `src/sw.ts` with `Bun.build({ target: 'browser', format: 'iife', splitting: false, minify: true })` to `dist/sw.js` in production only (`PWA_ENABLED: true`).                                                                                                                                                                                                                                                                                                                                                                                                                                   | ES module Service Worker (`{ type: 'module' }`) — rejected because module Service Workers have narrower historical support than classic workers (`COMPONENTS.md §1` Baseline Widely Available).                                                                                                      |
| D4 — Navigation fallback & redirect safety                             | Precache `/index.html` directly (never `/`, avoiding redirect responses) and serve cached `/index.html` for any same-origin `request.mode === 'navigate'` request whose pathname has no file extension (matching `static-server.ts` SPA fallback rules) and is not a bypass path (`/__checkout`, `/__hmr`).                                                                                                                                                                                                                                                                                            | Network-first navigation with cache fallback — rejected because [ARCHITECTURE.md](../ARCHITECTURE.md) specifies offline-first instant loads and serving the build-matched cached shell prevents HTML/bundle skew while a waiting SW is pending.                                                      |
| D5 — Update activation & training guard (user decision A2, 2026-12-03) | Keep newly installed Service Workers in the `waiting` state (never call `skipWaiting()` automatically in `install`). Surface the existing `.notification.notification-alert` reload banner in `src/app.ts` when `$swUpdateWaiting` is true **and** no critical work is active (no non-terminal `$trainingSession`, no `$publicationPending`, and no in-progress dataset load). Clicking **Reload** posts `{ type: 'SKIP_WAITING' }` to the waiting worker and reloads once on `controllerchange` (with a 2000 ms fallback). Cold launch after closing all tabs activates the waiting SW automatically. | Silent next-launch-only activation (users might stay on an old version indefinitely if they keep the PWA open) or automatic reload when idle (risks interrupting reading or form edits).                                                                                                             |
| D6 — Install & offline UI surface (user decision A3, 2026-12-03)       | Rely on browser-native install affordances (Chrome/Edge install icon, Safari Add to Dock / Add to Home Screen), add plain-English installation and offline guidance in `content/en/pages/help.md`, and add an offline sentence to the existing remote-dataset notice in `app-datasheet-dialog.ts` plus an offline-specific alert when loading a remote dataset offline in `app-data-view.ts`.                                                                                                                                                                                                          | Custom sidebar install button (`beforeinstallprompt`) or persistent offline status pill — rejected to avoid Chromium-only UI chrome, new draft mockups, and sidebar visual-parity churn.                                                                                                             |
| D7 — Placeholder PWA icons (user decision A4, 2026-12-03)              | Commit clean geometric/monogram placeholder icons under `public/icons/` (`icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`) using `css/root.css` palette hex values (`--stone-900` `#332923`, `--stone-50` `#fcfbfa`, `--amber-500` `#f59e0b`). Queue final human brand artwork replacement in `specification/HUMAN.md`.                                                                                                                                                                                                                                     | Waiting on human-designed icons before implementation — rejected because browsers require valid `192×192` and `512×512` PNG icons for PWA installability verification.                                                                                                                               |
| D8 — Remote datasets & storage persistence                             | Never intercept cross-origin requests in `src/sw.ts` so remote datasets (COMPAS, Palmer Penguins, Credit Card Default) keep their CORS / `credentials: 'omit'` / `referrerPolicy: 'no-referrer'` / SHA-256 verification and licensing boundaries. Call `navigator.storage?.persist?.()` best-effort once on app bootstrap to reduce browser eviction of IndexedDB projects and caches.                                                                                                                                                                                                                 | Caching third-party remote CSVs in the Service Worker — rejected due to COEP/CORP/CORS complexity, SHA-256 verification ownership in `fetch-source.ts`, and `NOASSERTION` licensing on COMPAS.                                                                                                       |

### Interfaces and behaviour

#### 1. Web Application Manifest (`public/manifest.webmanifest`)

```json
{
	"id": "/",
	"name": "samatā.ml",
	"short_name": "samatā.ml",
	"description": "Train and compare machine learning models locally in your browser for education.",
	"start_url": "/",
	"scope": "/",
	"display": "standalone",
	"background_color": "#fcfbfa",
	"theme_color": "#f3f2ef",
	"icons": [
		{ "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
		{ "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
		{
			"src": "/icons/icon-maskable-512.png",
			"sizes": "512x512",
			"type": "image/png",
			"purpose": "maskable"
		},
		{ "src": "/icons/icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any" }
	]
}
```

#### 2. Build constants and Service Worker build contract

- `scripts/build-constants.ts` (`BuildConstants`) and `src/types/env.d.ts`: add `PWA_ENABLED: boolean` (`false` in `TEST_BUILD_CONSTANTS` and `development` builds; `true` in `production` builds).
- `scripts/build-pwa.ts`:
  - `export async function collectPrecacheManifest(outDir: string, buildId: string): Promise<{ cacheName: string; urls: string[] }>`
  - Walks `outDir` recursively after `index.html` is transformed, collecting root-absolute POSIX paths starting with `/`, excluding:
    - `/_headers`, `/robots.txt`, `/release.json`, `/sw.js`, `/runtime.worker.js`
    - any `*.map` file
  - Sorts URLs lexicographically, hashes `buildId` + each file's path and SHA-256 bytes into a 12-hex digest, and returns `cacheName: 'samata-ml-' + digest` and `urls`.
  - `export async function buildServiceWorker(outDir: string, manifest: { cacheName: string; urls: string[] }): Promise<string>` — compiles `src/sw.ts` into `{outDir}/sw.js` with `format: 'iife'`, `target: 'browser'`, `splitting: false`, `minify: true`, defining `SW_CACHE_NAME` and `SW_PRECACHE_URLS`.

#### 3. Service Worker routing rules (`src/common/pwa/sw-logic.ts` & `src/sw.ts`)

- Constants:
  - `export const SW_CACHE_PREFIX = 'samata-ml-';`
  - `export const SW_SKIP_WAITING_MESSAGE = { type: 'SKIP_WAITING' } as const;`
  - `export const ISOLATION_RESPONSE_HEADERS: Readonly<Record<string, string>>` (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`, `Cross-Origin-Resource-Policy: same-origin`).
- `export function shouldBypassRequest(url: URL, method: string, selfOrigin: string): boolean`
  - Returns `true` when `method !== 'GET'`, `url.origin !== selfOrigin`, or `url.pathname` is `/release.json`, `/__checkout`, `/__hmr`, or `/sw.js`.
- `export function isSpaNavigationPath(pathname: string): boolean`
  - Returns `true` when the final path segment contains no `.` (matching `static-server.ts` extension-less SPA fallback) and is not a bypass path.
- Lifecycle behaviour in `src/sw.ts`:
  - `install`: opens `SW_CACHE_NAME` and fetches each URL in `SW_PRECACHE_URLS` with `new Request(url, { cache: 'reload' })` (avoiding stale HTTP-cache poisoning during install), verifies `response.ok && !response.redirected`, and calls `cache.put(url, response)`. Does **not** call `self.skipWaiting()`.
  - `activate`: deletes all cache keys starting with `SW_CACHE_PREFIX` except `SW_CACHE_NAME`. Does **not** call `self.clients.claim()` when replacing an older controller (wait: calling `clients.claim()` on first install when no controller existed is optional; keeping activation clean avoids mid-session controller swaps).
  - `message`: on `{ type: 'SKIP_WAITING' }`, calls `self.skipWaiting()`.
  - `fetch`:
    1. If `shouldBypassRequest(url, request.method, self.location.origin)`, return without calling `event.respondWith`.
    2. If `request.mode === 'navigate'` and `isSpaNavigationPath(url.pathname)`: respond from `caches.open(SW_CACHE_NAME)` matching `'/index.html'` (falling back to network fetch if missing, then isolated `503` plain-text response if offline).
    3. Otherwise (same-origin static asset/data/worker/WASM GET): match in `SW_CACHE_NAME` using `{ ignoreSearch: true }` (fallback to `fetch(request)`; on network failure while offline, return `new Response('Offline', { status: 503, headers: ISOLATION_RESPONSE_HEADERS })`).

#### 4. Client PWA controller and online status (`src/common/pwa/`)

- `src/common/pwa/online-status.ts`:
  - `export const $isOnline: ReadableAtom<boolean>` (initialised from `typeof navigator !== 'undefined' ? navigator.onLine : true`).
  - `export function initOnlineStatus(target?: Window): () => void` — listens to `'online'` / `'offline'` events, updates `$isOnline`, returns cleanup function.
  - `export function resetOnlineStatusForTests(online = true): void`
- `src/common/pwa/pwa-controller.ts`:
  - `export const $swUpdateWaiting: ReadableAtom<boolean>`
  - `export function isTrainingSessionActive(sessions: ReadonlyMap<string, TrainingSession>): boolean` — `true` if any session has status not in `['complete', 'cancelled', 'failed']`.
  - `export function hasActiveCriticalWork(state?: { sessions?: ReadonlyMap<string, TrainingSession>; publicationPending?: PublicationPending | null; datasetLoading?: boolean }): boolean` — returns `true` when any training session is active, `$publicationPending` is non-null, or `$datasetLoad` is actively loading/ingesting.
  - `export function initPwa(options?: PwaInitOptions): () => void` — when `PWA_ENABLED` is `true` and `serviceWorker` is available:
    - Requests `storage.persist()` best-effort (never rejects/logs noise).
    - Registers `/sw.js` (`{ scope: '/', updateViaCache: 'none' }`), tracks `registration.waiting` and `updatefound` → `installed` (only when `controller` already exists, so initial install never triggers an update banner).
    - Checks `registration.update()` on `visibilitychange` (`visible`), ignoring offline rejections.
  - `export function applyPendingUpdate(options?: { reload?: () => void; timeoutMs?: number }): void` — if a waiting worker exists, listens once for `controllerchange` to invoke `reload()`, posts `SW_SKIP_WAITING_MESSAGE` to the waiting worker, and sets a 2000 ms fallback timer guarded so `reload()` executes at most once; if no waiting worker exists, calls `reload()` immediately.
  - `export function resetPwaControllerForTests(): void`

#### 5. Shell banner & remote dataset offline UX

- `src/app.ts`:
  - Show the existing release reload banner when `$staleAssetDetected.get() || ($swUpdateWaiting.get() && !hasActiveCriticalWork())`.
  - Subscribe to `$swUpdateWaiting`, `$trainingSession`, and `$datasetLoad` (alongside existing `$staleAssetDetected` and `$publicationPending`) so a deferred update banner appears automatically once training/saving/loading completes.
  - Wire the banner's **Reload** button `@click` to `() => applyPendingUpdate()`.
- `src/features/data/app-datasheet-dialog.ts` & `src/features/data/app-data-view.ts`:
  - Add optional `@property({ type: Boolean }) accessor offline = false;` on `<app-datasheet-dialog>` and `remoteOfflineNote?: string` on `DatasheetDialogLabels` (default: `'You appear to be offline, so this dataset cannot be downloaded until you reconnect.'`). Render it inside the existing `.notification.notification-info` remote notice when `this.offline` is `true`.
  - In `app-data-view.ts`, bind `.offline=${!this.onlineStore.value}` on `<app-datasheet-dialog>`. When a `csvOrigin === 'remote'` sample load fails with `NETWORK_ERROR` and `!$isOnline.get()`, display the i18n offline message: `'You are offline. This sample dataset requires an internet connection to download. You can still use the bundled sample datasets or upload a local CSV file.'`

## Specification changes

- [ ] `specification/ARCHITECTURE.md` §Delivery and Caching — document `/manifest.webmanifest`, `/icons/*`, `.webmanifest` MIME type, production-only `/sw.js` atomic precaching (including the 8 bundled sample CSVs), bypass rules, COOP/COEP preservation offline, and training-deferred waiting-SW updates; update `**Status:**` header to remove service-worker caching from the remaining target list (leaving dynamic imports and broader per-model options).
- [ ] `specification/README.md` §Known gaps — replace Known gap 6 text with `_Resolved._` while keeping its number.
- [ ] `specification/TODO.md` §5 (`TODO-45`) — narrow `TODO-45` to record that service-worker caching and update policy are resolved, leaving only the broader commodity-laptop memory/bundle performance budget open.
- [ ] `specification/sample-datasets.md` §6 — state that the 8 bundled same-origin sample datasets are precached by the production Service Worker for immediate offline use, while the 3 browser-direct remote datasets require an internet connection when loaded fresh and display an offline notice when offline.
- [ ] `specification/content-and-i18n.md` §Static Content — note that `content/en/pages/help.md` includes installation and offline usage guidance.
- [ ] `specification/testing.md` §End-to-End (E2E) Testing — document `tests/pwa-offline.e2e.ts` covering manifest, Service Worker activation, offline reload with `crossOriginIsolated`, offline bundled training, offline remote-dataset notice, and deferred update activation on `DIST_URL`.
- [ ] `specification/HUMAN.md` §7 & §8 — remove the resolved `Remaining Known gap 6` bullet, narrow the `TODO-45` bullet, and add an action item under §6 or §8 to replace the placeholder PWA icons in `public/icons/` with final brand artwork.

## Implementation tasks

### T1 — Add Web Application Manifest, placeholder icons, and `.webmanifest` MIME support

- **Depends on:** None
- **Risk:** routine
- **Likely files:** `public/manifest.webmanifest`, `public/icons/icon.svg`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-maskable-512.png`, `public/icons/apple-touch-icon.png`, `index.html`, `scripts/static-server.ts`, `tests/build-cache-invalidation.test.ts`
- **Must not touch:** `public/assets/`, `public/_headers`, `vendor/web-ml/`, `specification/mockups/` — `public/assets/` is asserted to contain exactly the 9 classifier SVGs; `public/_headers` already includes `manifest-src 'self'`.
- **Implementation:**
  - Create `public/manifest.webmanifest` matching §Interfaces and behaviour #1.
  - Create clean geometric/monogram placeholder icon `public/icons/icon.svg` (`xmlns="http://www.w3.org/2000/svg"`, valid XML without DTD, using `--stone-900` `#332923`, `--stone-50` `#fcfbfa`, and `--amber-500` `#f59e0b` from `css/root.css`), and rasterise/commit crisp PNG variants `public/icons/icon-192.png` (192×192), `public/icons/icon-512.png` (512×512), `public/icons/icon-maskable-512.png` (512×512 with ≥10% safe-zone padding), and `public/icons/apple-touch-icon.png` (180×180).
  - Update `index.html` `<head>` to include `<link rel="manifest" href="/manifest.webmanifest" />`, `<meta name="theme-color" content="#f3f2ef" />`, `<link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />`, and `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />`.
  - Update `contentTypeFromPath` in `scripts/static-server.ts` to map `.webmanifest` to `'application/manifest+json; charset=utf-8'`.
  - Extend `tests/build-cache-invalidation.test.ts` to assert `/manifest.webmanifest` and `/icons/icon.svg` / `/icons/icon-192.png` are emitted into `dist/`, receive `public, max-age=0, must-revalidate` + COOP/COEP/CORP from `_headers`, and `contentTypeFromPath('/manifest.webmanifest')` returns `'application/manifest+json; charset=utf-8'`.
- **Acceptance criteria:**
  - [ ] `public/manifest.webmanifest` parses as valid JSON with `id`, `name`, `short_name`, `start_url`, `scope`, `display: "standalone"`, `background_color`, `theme_color`, and `icons` (192, 512, maskable 512, SVG).
  - [ ] All five icon files exist in `public/icons/` with exact pixel dimensions for each PNG and valid SVG markup optimised cleanly by `copyOptimisedPublicFiles`.
  - [ ] `index.html` links `/manifest.webmanifest`, `/icons/icon.svg`, `/icons/apple-touch-icon.png`, and declares `<meta name="theme-color">`.
  - [ ] `contentTypeFromPath('manifest.webmanifest')` returns `'application/manifest+json; charset=utf-8'`, and `tests/public-svg-build.test.ts` still passes untouched.
- **Verification:** `bun test tests/build-cache-invalidation.test.ts`, `bun test tests/public-svg-build.test.ts`, `bun run build`, `bun run check`, `bun run lint`
- **Progress:** [ ] Not started

### T2 — Implement Service Worker logic and production precache build pipeline

- **Depends on:** T1
- **Risk:** needs care — atomic precache discovery, `?v=` query matching, COOP/COEP preservation, and ensuring dev builds never register a Service Worker
- **Likely files:** `src/types/env.d.ts`, `scripts/build-constants.ts`, `scripts/build-pwa.ts`, `scripts/build-assets.ts`, `src/common/pwa/sw-logic.ts`, `src/sw.ts`, `tests/sw-logic.test.ts`, `tests/pwa-build.test.ts`, `tests/build-cache-invalidation.test.ts`
- **Must not touch:** `src/features/`, `public/_headers`, `vendor/web-ml/`, `specification/mockups/` — keep `release.json` payload keys unchanged and avoid loosening CSP/isolation headers.
- **Implementation:**
  - Add `PWA_ENABLED: boolean` to `src/types/env.d.ts` and `scripts/build-constants.ts` (`false` in `TEST_BUILD_CONSTANTS` and dev builds; `true` in production builds).
  - Create `src/common/pwa/sw-logic.ts` (framework-free, exported with TSDoc) implementing `SW_CACHE_PREFIX`, `SW_SKIP_WAITING_MESSAGE`, `ISOLATION_RESPONSE_HEADERS`, `shouldBypassRequest`, `isSpaNavigationPath`, `createOfflineErrorResponse`, and pure fetch/activate handler helpers testable without a real ServiceWorkerGlobalScope.
  - Create `src/sw.ts` wiring `install` (precaching `SW_PRECACHE_URLS` into `SW_CACHE_NAME` via `cache: 'reload'`, rejecting non-ok or redirected responses, no automatic `skipWaiting()`), `activate` (deleting obsolete `samata-ml-*` caches), `message` (`SKIP_WAITING` → `self.skipWaiting()`), and `fetch` (bypassing control/cross-origin/non-GET requests, serving cached `/index.html` for extension-less navigations, and matching cached same-origin GETs with `{ ignoreSearch: true }` before falling back to network or isolated 503).
  - Create `scripts/build-pwa.ts` (`collectPrecacheManifest` and `buildServiceWorker`) and invoke it at the end of production `runBuild` in `scripts/build-assets.ts` (after `transformIndexHtml`, never in dev mode). Confirm all 8 bundled `datasets/*/data.csv` files, descriptors, datasheets, `/content/**`, `/web-ml/**`, `/bundles/**`, `/assets/**`, `/icons/**`, `/manifest.webmanifest`, and `/index.html` are included, and `_headers`, `robots.txt`, `release.json`, `sw.js`, `*.map`, and `runtime.worker.js` are excluded.
  - Extend `tests/build-cache-invalidation.test.ts` (`REL-CACHE-3`) to verify `/sw.js` resolves `Cache-Control: public, max-age=0, must-revalidate` + COOP/COEP/CORP.
  - Add `tests/sw-logic.test.ts` and `tests/pwa-build.test.ts` covering positive, negative, and boundary cases (including query-string matching, redirect rejection, bypass paths, isolated 503 headers, cache eviction on activate, deterministic precache digest, and dev-mode exclusion).
- **Acceptance criteria:**
  - [ ] Production build emits `dist/sw.js` (classic IIFE bundle) embedding `SW_CACHE_NAME` and every required precache URL including all 8 bundled `data.csv` files; `dev` build emits no `sw.js`.
  - [ ] `release.json` schema and `REL-CACHE-1` assertions remain unchanged and passing.
  - [ ] `shouldBypassRequest` bypasses `/release.json`, `/__checkout`, `/__hmr`, `/sw.js`, non-GET requests, and cross-origin URLs (GitHub, Hugging Face, Umami).
  - [ ] Precached files match versioned `?v=<hash>` requests via `ignoreSearch: true`, extension-less navigation routes resolve `/index.html`, and synthetic offline error responses include `COOP`/`COEP`/`CORP` headers.
- **Verification:** `bun test tests/sw-logic.test.ts`, `bun test tests/pwa-build.test.ts`, `bun test tests/build-cache-invalidation.test.ts`, `bun run build`, `bun run check`, `bun run lint`
- **Progress:** [ ] Not started

### T3 — Implement PWA controller, persistent storage request, and training-safe update coordination

- **Depends on:** T2
- **Risk:** needs care — update banner timing must never interrupt active training, protected saves, or dataset ingestion, and must avoid double-reloads or console noise in unsupported browsers
- **Likely files:** `src/common/pwa/online-status.ts`, `src/common/pwa/pwa-controller.ts`, `src/app.ts`, `tests/pwa-controller.test.ts`
- **Must not touch:** `src/features/shell/app-sidebar.ts`, `src/common/release/stale-release.ts`, `src/stores/persister.ts`, `specification/mockups/` — preserve existing `/release.json` stale detection and sidebar parity untouched.
- **Implementation:**
  - Create `src/common/pwa/online-status.ts` exposing `$isOnline`, `initOnlineStatus`, and `resetOnlineStatusForTests`.
  - Create `src/common/pwa/pwa-controller.ts` exposing `$swUpdateWaiting`, `isTrainingSessionActive`, `hasActiveCriticalWork`, `initPwa`, `applyPendingUpdate`, and `resetPwaControllerForTests` per §Interfaces and behaviour #4.
  - Ensure `initPwa()` is a clean no-op when `!PWA_ENABLED` or `'serviceWorker' in navigator === false`, swallows registration/update/storage-persist rejections silently (no unhandled rejections or console errors in restricted contexts), sets `$swUpdateWaiting` only when an existing controller is being replaced (`registration.waiting` or `updatefound` → `installed` with `navigator.serviceWorker.controller`), and triggers `registration.update()` on `visibilitychange` (`visible`).
  - Update `src/app.ts` (`bootstrapApp` and `renderAppShell`) to initialise `initOnlineStatus()` and `initPwa()`, subscribe to `$swUpdateWaiting`, `$trainingSession`, and `$datasetLoad`, render the existing release reload banner when `$staleAssetDetected.get() || ($swUpdateWaiting.get() && !hasActiveCriticalWork())`, and call `applyPendingUpdate()` from the banner's **Reload** button.
  - Add `tests/pwa-controller.test.ts` covering: initial install does not set `$swUpdateWaiting`; waiting SW sets `$swUpdateWaiting`; `hasActiveCriticalWork` defers banner during `'running'`, `'saving'`, `'cancelling'`, `'publication-pending'`, `'stopped-pending'`, `$publicationPending`, or dataset loading and releases it on `'complete'`/`'cancelled'`/`'failed'`; `applyPendingUpdate` posts `SKIP_WAITING` and reloads once on `controllerchange` or fallback timeout; unsupported/rejected `serviceWorker` and `storage.persist` fail silently.
- **Acceptance criteria:**
  - [ ] Production bootstrap registers `/sw.js` (`updateViaCache: 'none'`) and calls `navigator.storage?.persist?.()` best-effort; dev bootstrap (`PWA_ENABLED === false`) does not register a Service Worker.
  - [ ] Waiting SW update does not display the reload banner while training, protected publication, or dataset loading is active, and displays the existing banner automatically as soon as work becomes idle.
  - [ ] Clicking **Reload** posts `SKIP_WAITING` to the waiting SW and reloads cleanly once, while existing `/release.json` (`$staleAssetDetected`) reload behaviour continues working identically.
  - [ ] Missing or rejected `serviceWorker` / `storage.persist` APIs produce zero unhandled rejections or console errors.
- **Verification:** `bun test tests/pwa-controller.test.ts`, `bun test tests/stale-release.test.ts`, `bun run check`, `bun run lint`
- **Progress:** [ ] Not started

### T4 — Add offline-aware remote dataset notice and Help & Guide installation/offline docs

- **Depends on:** T3
- **Risk:** routine
- **Likely files:** `src/features/data/app-datasheet-dialog.ts`, `src/features/data/app-data-view.ts`, `content/en/pages/help.md`, `tests/app-data-view.test.ts`
- **Must not touch:** `src/features/shell/app-sidebar.ts`, `css/root.css`, `specification/mockups/` — apply `lit-component-implementer` rules; reuse existing `.notification` styles and tokens only; no literal colours or string literals outside i18n/labels.
- **Implementation:**
  - Follow `lit-component-implementer` conventions (`COMPONENTS.md` §4, §8):
    - In `src/features/data/app-datasheet-dialog.ts`, add optional `@property({ type: Boolean }) accessor offline = false;` and optional `remoteOfflineNote?: string` on `DatasheetDialogLabels` (defaulting to `'You appear to be offline, so this dataset cannot be downloaded until you reconnect.'`). When `remoteSourceUrl` is valid and `this.offline` is `true`, render the offline note inside the existing `<div class="notification notification-info" role="note">` block (no new CSS or layout primitives).
    - In `src/features/data/app-data-view.ts`, subscribe to `$isOnline` via `StoreController`, pass `.offline=${!this.onlineController.value}` and the i18n `remoteOfflineNote` label to `<app-datasheet-dialog>`, and when a `csvOrigin === 'remote'` sample load fails with `NETWORK_ERROR` while `!this.onlineController.value`, render an i18n offline-specific alert message in the existing `.notification.notification-alert` region explaining that remote samples require an internet connection while bundled datasets and local CSV uploads work offline.
  - Update `content/en/pages/help.md` with a new `## Installing and using samatā.ml offline` section in British English explaining browser installation (Chrome/Edge address bar, Safari Share → Add to Dock / Add to Home Screen, Firefox offline use in a browser tab), what works offline (all 8 bundled sample datasets, local CSV uploads, model training, results comparison, and Help pages), what requires an internet connection (the 3 external datasets when loaded fresh), local browser storage, and deferred updates during training. Validate against `content-and-i18n.md` Markdown rules.
- **Acceptance criteria:**
  - [ ] Remote sample datasheet shows the offline download note inside `.notification.notification-info` when offline and omits it when online; bundled sample datasheets are unaffected.
  - [ ] Loading a remote sample while offline displays the offline-specific alert in `.notification.notification-alert` without crashing or altering bundled/upload error behaviour.
  - [ ] `content/en/pages/help.md` compiles cleanly under `bun run content:check` with valid headings and British English prose.
  - [ ] Token guard (`tests/style-tokens.test.ts`) and Storybook stories (`bun run test:stories`) pass with zero new findings.
- **Verification:** `bun run content:check`, `bun test tests/style-tokens.test.ts`, `bun run test:stories`, `bun run check`, `bun run lint`
- **Progress:** [ ] Not started

### T5 — Add Playwright E2E coverage for PWA manifest, offline workflow, and update deferral

- **Depends on:** T4
- **Risk:** needs care — real Service Worker lifecycle, offline context emulation, and `crossOriginIsolated` verification across `DIST_URL`
- **Likely files:** `tests/pwa-offline.e2e.ts`
- **Must not touch:** `playwright.config.ts`, `scripts/ports.ts`, `tests/global-setup.ts`, `tests/visual-parity.e2e.ts` — derive all URLs from `scripts/ports.ts` (`DIST_URL`, `APP_URL`) per `tests/test-server-urls.test.ts`.
- **Implementation:**
  - Create `tests/pwa-offline.e2e.ts` using `DIST_URL` and `APP_URL` from `scripts/ports.ts` with tests named by acceptance ID:
    - `PWA-AC-1`: Verify `<link rel="manifest">` on `DIST_URL`, fetch `/manifest.webmanifest` (`200`, `application/manifest+json`), assert required fields, and verify every icon URL returns `200` with expected `Content-Type` and isolation headers.
    - `PWA-AC-2`: Verify `/sw.js` registers and activates on `DIST_URL` with zero console errors or `securitypolicyviolation` events, and verify `APP_URL` (dev mode) has zero registered Service Workers.
    - `PWA-AC-3`: After waiting for `navigator.serviceWorker.ready` and controller takeover on `DIST_URL`, switch `context.setOffline(true)`, reload `/data`, navigate/reload `/target`, `/models`, and `/help`, assert the Help offline section renders and `window.crossOriginIsolated === true` while offline.
    - `PWA-AC-4`: While offline (never having opened Iris while online), load the bundled Iris dataset from `/data`, set target `class`, train a Logistic Regression classifier via the real WASM worker, and confirm trained results render offline.
    - `PWA-AC-5`: While offline, open the Palmer Penguins datasheet and confirm the offline remote-download note is visible; click **Load Dataset** and confirm the offline remote-dataset alert renders cleanly.
    - `PWA-AC-6`: Exercise update deferral and reload activation by verifying a waiting Service Worker does not show the reload banner while training is active, displays the banner once idle, and activates + reloads on clicking **Reload**.
  - Check all three Playwright browsers on `DIST_URL`. If Firefox or WebKit blocks Service Worker registration specifically because of the local self-signed HTTPS certificate (`ignoreHTTPSErrors: true`), document the exact observed engine behaviour in the history log, keep manifest/icon/offline-notice checks running in all three browsers, and scope SW-offline execution to the engines supporting self-signed localhost SW registration (escalating if Chromium fails).
- **Acceptance criteria:**
  - [ ] `PWA-AC-1` through `PWA-AC-6` pass in `bun run test:e2e tests/pwa-offline.e2e.ts`.
  - [ ] `bun test tests/test-server-urls.test.ts` passes (no hard-coded localhost ports).
  - [ ] Existing blocking E2E suites (`tests/csp-and-console.e2e.ts`, `tests/training-runtime.e2e.ts`, `tests/app-shell.e2e.ts`, and full `bun run test:e2e:blocking`) pass with zero regressions.
- **Verification:** `bun run test:e2e tests/pwa-offline.e2e.ts`, `bun test tests/test-server-urls.test.ts`, `bun run test:e2e:blocking`
- **Progress:** [ ] Not started

### T6 — Sync specifications, human queue, and run final release verification

- **Depends on:** T5
- **Risk:** routine
- **Likely files:** `specification/ARCHITECTURE.md`, `specification/README.md`, `specification/TODO.md`, `specification/sample-datasets.md`, `specification/content-and-i18n.md`, `specification/testing.md`, `specification/HUMAN.md`
- **Must not touch:** `src/`, `css/`, `public/`, `scripts/`, `tests/` — documentation and verification only.
- **Implementation:**
  - Update each document listed under `## Specification changes` in present tense with no history prose, keeping status lines aligned with `specification/README.md`.
  - In `specification/HUMAN.md`, remove the resolved `Remaining Known gap 6` bullet, narrow `TODO-45`, and add a non-blocking item to replace the placeholder PWA icons in `public/icons/` with final brand artwork.
  - Run full verification commands including `bun run deploy:dry-run` and `bun run plans:check`.
- **Acceptance criteria:**
  - [ ] Every item under `## Specification changes` is completed and ticked.
  - [ ] `specification/README.md` status table matches every modified spec's `**Status:**` header (`bun run plans:check` passes).
  - [ ] Production build and Cloudflare Workers dry-run bundle validate cleanly with zero errors.
- **Verification:** `bun run check`, `bun run lint`, `bun run content:check`, `bun run build`, `bun run deploy:dry-run`, `bun run test:stories`, `bun run test:e2e:blocking`, `bun run plans:check`
- **Progress:** [ ] Not started

## Verification and definition of done

- [ ] All task acceptance criteria met.
- [ ] Relevant verification commands from `AGENTS.md` pass with no new failures (`bun run check`, `bun run lint`, `bun run content:check`, `bun run build`, `bun run deploy:dry-run`, `bun run test:stories`, `bun run test:e2e:blocking`, `bun test tests/style-tokens.test.ts`).
- [ ] Type-check, lint, and build checks pass; the staged-file hook and landing gate enforce formatting.
- [ ] Accessibility (WCAG 2.2 AA), privacy/security (`COOP`/`COEP`/`CORP`, CSP, zero unintended telemetry/remote caching), and contract-compatibility checks completed.
- [ ] Every item under _Specification changes_ is ticked, and specifications match the implemented code.
- [ ] No unintended changes outside the tasks' likely files.

## Risks and open questions

- **Blocking:** None.
- **Non-blocking:**
  - **Initial install bandwidth (~10 MB for 8 bundled CSVs):** Precaching all 8 bundled CSVs on install (Decision D1) trades ~10 MB of one-time download for guaranteed immediate offline access to every bundled sample. Mitigation: assets are precached once per build digest and reused across visits; if real-world mobile/low-bandwidth feedback flags install weight, a follow-up plan can split larger CSVs into an optional offline download cache. Owner: maintainer.
  - **Self-signed localhost HTTPS Service Worker registration in Firefox/WebKit Playwright:** Local `DIST_URL` uses a self-signed certificate with Playwright `ignoreHTTPSErrors: true`. Chromium supports Service Workers under this flag; Firefox/WebKit may reject SW registration on self-signed certificates even though production Cloudflare HTTPS certificates are CA-signed. Mitigation: verify all three engines in T5 and record any local-cert engine limitation without weakening production behaviour; confirm live Safari/Firefox install and offline behaviour on `beta.samata.ml` post-deploy. Owner: implementer (T5) / maintainer (beta smoke check).
  - **Placeholder PWA icons:** Generated geometric/monogram icons in `public/icons/` satisfy installability and branding tokens until replaced by human-designed artwork queued in `specification/HUMAN.md` (Decision D7). Owner: human.
  - **Safari cache eviction after prolonged inactivity:** WebKit may evict Script-Writable Storage (Cache Storage and IndexedDB) if an installed web app is unused for extended periods. Mitigation: best-effort `navigator.storage.persist()` (T3) and plain-English storage note in Help & Guide (T4). Owner: accepted platform limit.

## Escalations

None.

## Review fixes

None.
