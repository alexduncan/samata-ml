# Progressive Web App Installation and Offline Support

**Status:** ready-for-review | **Updated:** 2026-12-04T06:58:57Z
**Authors:** Google Antigravity (Gemini 4 Neon High), Codex (GPT-6) | **Created:** 2026-12-03T13:34:00Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/pwa-install-and-offline.md](history/pwa-install-and-offline.md)

## Goal

**Current behaviour:** The production build delivers an isolated static app, hashed bundles and workers, a versioned web-ml runtime, eight bundled sample CSVs and three browser-direct samples. There is no manifest or Service Worker. Worker failures can trigger a stale-build Reload banner.

**Target behaviour:** After a single visit that completes the offline download, users can launch or reload samatā.ml offline in a supporting browser. The app can open each bundled sample, ingest a local upload, train and inspect or compare results, and read Help offline. Browser-native installation remains optional. A fully downloaded release can be applied by clicking Reload once the current tab is idle and other app windows are closed. Remote samples explain that a fresh download needs a connection.

**Why:** Allow teaching and learning with unreliable connectivity while preserving browser-local work and the isolated training runtime. Close [Known gap 6](../README.md#known-gaps) and the Service Worker part of TODO-45.

## Scope

**In scope**

- Production manifest, placeholder icons, and origin-scoped Service Worker with a verified release cache.
- Launch/reload, waiting-release hand-off, existing stale-release recovery, best-effort persistent storage, offline remote-dataset copy, and Help.
- Local production-routing and browser tests and the specification updates below.

**Out of scope**

- Custom install controls or permanent network indicators, native wrappers, partial/on-demand bundled CSV downloads, analytics changes, redistributing browser-direct CSVs, model computation or web-ml changes, and broader performance work.

**Constraints and invariants**

- Preserve the exact existing release.json schema, CSP, COOP/COEP/CORP, credential-free remote fetch and verified CSV ingestion. All workers, WASM and local data must work with cross-origin isolation offline. Cache Storage contains only published build bytes. Runtime cache repair is limited to entries already integrity-pinned in the active release manifest. User files, IndexedDB rows, telemetry, browser-direct samples and arbitrary network fallbacks are never cached.
- Only a production-built app registers /sw.js. Preserve dev live reload and current non-PWA stale-release behaviour. Preserve existing IndexedDB schema, worker protocols and model defaults.
- Ship independent British English labels through existing i18n boundaries. Maintain WCAG 2.2 AA and existing focus paths, token styles and layout. Reuse the existing notification and dialog structures.

## Required reading

- [ARCHITECTURE.md](../ARCHITECTURE.md) §Delivery and Caching and §Routing.
- [sample-datasets.md](../sample-datasets.md) §§5–6 and [preview-dataset.md](../preview-dataset.md) §View-Switch & State Rules.
- [COMPONENTS.md](../COMPONENTS.md) §§3–10, [visual-design.md](../visual-design.md) §§1 and 5–6 and [workflow-steps.md](../workflow-steps.md) §1.
- [testing.md](../testing.md) §End-to-End (E2E) Testing and [help-documentation.md](../help-documentation.md) §§3, 9 and 11–12.

## Codebase context

- **Relevant specifications:** Architecture already requires offline-first delivery. The dataset catalogue separates bundled CSVs from browser-direct sources and versions the delivered artifacts. The training orchestrator and storage specs already govern transaction ownership.
- **Relevant implementation:** `scripts/build-assets.ts` emits the application and worker bundles, delivery headers, release.json, content and dataset indexes, and shell. `scripts/static-server.ts` serves the production output locally. `wrangler.jsonc` serves it as Workers Static Assets. `src/common/content/content-loader.ts` and `src/features/data/sample-datasets.ts` request versioned content and descriptors. `src/app.ts` owns the shell banner and boot. `src/stores/dataset.store.ts` owns the transient load and reset flow. `src/stores/persister.ts` runs protected state publication and ordinary snapshot persistence. `src/features/models/training/training-service.ts` owns training and publication recovery. `src/features/data/app-datasheet-dialog.ts` presents the native dialog for `app-data-view`. `content/en/help/index.md` is the published Help hub.
- **Tests and commands:** With the CI frozen dependency install, baseline `bun run check` and `bun run build` passed. `bun run audit:docs --since main` passed with existing editorial warnings and zero stale/unreviewed locks. `tests/journeys/iris-classification.e2e.ts` exercises the existing Iris/class/Logistic Regression workflow. `tests/model-results.e2e.ts` has production network-fault cases. `tests/fixtures/training/browser.ts` can pause the dedicated worker for deterministic update tests. No new upstream ML contract is needed.
- **Web guidance:** `deprioritize-background-fetches` supports low-priority precaching as progressive enhancement. Use bounded background downloads and begin registration after the shell can render. The [Service Worker activation algorithm](https://w3c.github.io/ServiceWorker/#activation-algorithm), [Web Locks API](https://w3c.github.io/web-locks/), [Fetch Standard](https://fetch.spec.whatwg.org/#concept-request-integrity-metadata) and [pinned Wrangler asset handler](https://github.com/cloudflare/workers-sdk/blob/wrangler@4.166.0/packages/workers-shared/asset-worker/src/handler.ts) supply the remaining platform contracts.
- **Visual reference:** Keep the existing shell notification and the DATA-UI-10 datasheet/selection surfaces. The remote-sample notice has a draft at `specification/mockups/01-1_remote-sample-notice.html`; add a semantic Offline state there using existing styles. Retain `01-2_dataset-card.html` as the implemented layout reference. Document deviations in the visual register and exercise realised states in Playwright.
- **Domain skills:** `lit-component-implementer` for T3 and T4. Follow Help authoring and independent acceptance for T4 and closure.
- **Assumptions requiring verification:** Installed-browser UX outside Playwright and production storage retention depend on the platform. Verify the browser lifecycle on a trusted loopback origin, and verify real asset routing with pinned Wrangler in local mode.

## Technical decisions

| Decision              | Chosen approach and rationale                                                                                                                                                                                                               | Rejected alternative / trade-off                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| D1 · Offline download | Precache the shell, all eight bundled CSVs, compiled content and descriptors, the pinned runtime and all production workers. Preserve the user’s 3 December 2026 choice to make every bundled sample available on the first offline launch. | On-demand CSV caching leaves unvisited samples unavailable offline.                                |
| D2 · Release identity | Build an integrity-pinned precache in an independent cache per production revision. Use exact request keys for versioned assets.                                                                                                            | A cache name derived from build bytes alone cannot identify the bytes returned by a later deploy.  |
| D3 · Delivery         | Set `assets.html_handling` to `none` in Wrangler. Keep the SPA navigation fallback. Fetch the canonical /index.html and exact compiled fragment paths without redirects. Use a classic worker.                                              | Following canonicalisation redirects would make the installed result depend on deployment routing. |
| D4 · Lifecycle        | First install becomes active normally. It does not claim an already open initial document. A subsequent launch or reload is the first controlled navigation and works offline once installation has finished.                               | Claiming pre-existing tabs can switch the delivery path underneath an old shell.                   |
| D5 · Update           | Preserve explicit Reload after download, with an exclusive origin-wide app-window lock and local work guard. Other live app windows prevent manual activation. Closing all app windows permits normal activation.                           | Activating from an idle tab while another is training can swap controllers and evict its assets.   |
| D6 · UI               | Browser-native installation, existing banner and data notifications, and Help instructions.                                                                                                                                                 | No custom install affordance or persistent connectivity indicator.                                 |
| D7 · Artwork          | Use placeholder artwork in public/icons with existing palette values. Queue final human artwork. Preserve the user’s 3 December 2026 choices for browser-native installation and placeholder artwork.                                       | Final artwork is a separate human dependency.                                                      |
| D8 · Persistence      | Request persistent browser storage once per production document where supported and consume denial or failure. The request makes no guarantee about storage eviction.                                                                       | An app-specific storage prompt adds UI without browser guarantees.                                 |

### Interfaces and behaviour

1. **Manifest and asset delivery.** Give the manifest id, start_url and scope `/`, name and short_name `samatā.ml`, display `standalone`, theme colour `#f3f2ef`, background colour `#fcfbfa`, and the education-focused description from the goal. Link the manifest, theme colour, SVG favicon and Apple touch icon in the shell. Supply 192px and 512px square PNG icons, a separate maskable 512px PNG with essential artwork inside the central 80% diameter, a monochrome-safe geometric SVG and a 180px Apple touch PNG. Use `--stone-900`, `--stone-50` and `--amber-500` source values for the artwork. Serve .webmanifest as application/manifest+json. Keep release.json, sw.js and shell revalidatable. Preserve MIME types and required policies for production and local serving.
2. **Build.** Add `PWA_ENABLED` to build defines, false in development/tests and true in production. After final asset outputs, make a release token from sorted output paths and byte hashes, the effective generated headers, and the compiled classic worker template bytes before injecting release data. Exclude release.json and deployment/control metadata from precache. Insert the release token into a production-only `meta[name=samata-pwa-release]` before computing final shell integrity. Embed the token, sorted entries `{ path, integrity, aliases }` and the shell’s exact app JS and stylesheet paths in /sw.js. Use the exact version query values already emitted by the content and dataset build, using the existing content and dataset index-version inputs. Content fragments/Help SVGs and dataset descriptors, CSVs and datasheets use their own existing output versions. Keep canonical unqueried keys too: the storage worker loads a dataset descriptor directly before fetching its versioned CSV. Other static assets have their exact unqueried key. Keep the same-origin physical file once per cache and map its approved aliases to that key. Production output includes bundles, isolated runtime, content, datasets, assets, icons, manifest and shell. Exclude /release.json, /sw.js, /_headers, /robots.txt, /runtime.worker.js, deploy control files and source maps.
3. **Worker.** Keep installation alive with the event lifetime, at most four concurrent GETs with reload cache mode, same-origin mode and redirect error mode, and SHA-256 integrity on each fetch. Reject failed/redirected/incomplete bytes and missing required isolation/CSP on HTML and worker responses. Preserve served response headers. A failed install removes only its incomplete cache and leaves the active release intact. Never modify a different generation during installation. A repeated installation of the same identity may reuse a complete cache only after checking its recorded completion and each expected cache entry.
   - Cache only successfully installed generations. On activation, atomically store the current and previous active generation identifiers in a separate origin Cache Storage metadata entry. Keep the completed predecessor during the new worker’s tenure. Prune other generations only after the current/predecessor record succeeds. If the record is unavailable, skip pruning and allow the same exact hashed-bundle fallback across completed Samata generations. Keep Cache Storage metadata outside the request routing table. Use the event lifetime to finish activation work. Never call clients.claim.
   - Serve the cached app shell for same-origin GET navigations on extensionless pathnames under the same extension rule as the static server. Check that the shell and its exact static app JS and CSS entries are present or repaired before serving the document. For a missed request for a hashed /bundles entry, consult the retained predecessor by exact pathname with an empty query, provided the generation is complete. These immutable bytes allow an A document served just before B activates to run its boot guard. Never use predecessor HTML, release metadata, dataset or Help entries. Other known assets match the active manifest’s exact key including expected queries.
   - For a missing active manifest entry, make one bounded, integrity-checked fetch for that release’s physical URL. If it passes the install-time byte and policy checks, cache that one verified entry under its physical key and return the response. A different release’s successful HTML response is a miss. If the shell or one of its entry assets cannot be repaired, return a plain-text 503 with isolation headers and a restrictive CSP, tell users to reconnect and close/reopen the app, and attempt one registration.update for that navigation if reachable. The event’s update attempt is best effort, independent of returning the response. After B installs and all controlled tabs close, the normal lifecycle can serve B. Other irreparable known asset misses get the same isolated status without substituting another release. Offline full-cache loss cannot be repaired before reconnecting.
   - Pass non-GET, cross-origin, Range requests and /release.json, /__checkout, /__hmr and /sw.js to the browser. Unknown same-origin URLs go to the network. A rejected fetch can yield a plain-text isolated 503. Keep robot, telemetry and CORS policy unchanged. No general URL rewriting, arbitrary search elision or caching of unpinned fallbacks.
4. **Activation and concurrency.** Put the coordination in a framework-free page module. A production document with Service Worker and Web Locks support takes a shared origin-wide `samata-ml-pwa-window` Web Lock before app hydration, dispatching protected work or rendering interactive shell. Hold it for the document lifetime and never release merely because a live tab is hidden. Close or discard releases the browser-owned lock. Resume of a cached document must revalidate the lock and controller release before enabling interaction. Control exchange uses exact `{type: 'GET_RELEASE'}` with MessagePort returning the token, and `{type: 'SKIP_WAITING', release: string}` to the exact waiting worker, accepted only from a same-origin app WindowClient and matching token. Return an explicit defer result over MessagePort if an existing app window besides the requesting client is present, including an uncontrolled opening page. Any opening page that races that enumeration is fenced by the shared lock. Before admitting work on boot, compare a present controller token to the document meta token. In the race where an older navigation entered during activation, wait until activation settles, then navigate to the same workflow URL before enabling it. Bound automatic recovery to one navigation for a mismatched document/controller token pair per tab. Before admitting work, check the new document token again; a repeated mismatch or an unrecoverable controller query shows a recovery notice with a native Reload action and keeps the workflow inert. An uncontrolled first page may start normally.
   - Production boot registers with scope `/` and `updateViaCache: 'none'`, observes the initial waiting/installing states and subsequent updates, and refreshes on visibility/online return where applicable. Registration failure leaves the online app functional. Storage persistence denial and update-check failures do not produce unhandled rejections.
   - Derive local critical work from a non-terminal training session (including saving/stopping), unresolved publication, active dataset validation/ingestion, active dataset or project reset, and in-flight protected state transactions from prepare through acknowledged publication. Track outer training, dataset and reset work before their first async boundary and guarded persistence from before acquiring `withTrainingStateLock` through acknowledgement, with a transient reactive count released in finally. Include existing draft/delete/target mutations that await a lock before entering that funnel. Keep these guards out of persisted schemas. Data and training APIs keep their existing results and errors.
   - Close protected-work admission explicitly. A shared, framework-free gate in `src/common/pwa/` owns the count and a synchronous try-to-close-if-idle action. Guard entry into protected work, including visibility/focus/storage-triggered startup replay and project reset recovery, and asynchronous stopped-run recovery, before any mutation or worker dispatch. A closed gate defers such calls before entry until the current page can safely resume. Work that was already admitted keeps its count through nested saves; closure therefore cannot strand an admitted save. First boot waits for lease and release validation before registering any productive listener.
   - With a waiting worker and local work idle, reuse the existing Reload announcement. In a click handler recheck local work and the exact waiting worker, fence visible controls for the hand-off and release the caller’s shared lock. Request exclusive ownership with `ifAvailable: true`. Under exclusive ownership, first reconcile and durably await queued and in-flight ordinary snapshot writes through the existing persister. An unsuccessful write keeps the existing storage notice and aborts activation. In the same turn after the awaited drain and final detached/waiting checks, close admission only if all critical work is still idle, then send the message. Competing tabs or work during the drain defer the update. Reacquire the shared lock before restoring interaction and reopening admission on any unsuccessful hand-off. Announce that other app tabs should be closed when they hold the lock. A new tab arriving after exclusive acquisition waits at bootstrap. Never force-reload another tab.
   - After sending, track the exact candidate by reference and release token through installed, activating and activated. Normal activation clears `registration.waiting` while the candidate is activating. Hold the fence, admission gate and exclusive lock until the expected controller is in the activated state. Reload once, keeping the exclusive lock until the old document exits. Recover without navigating only on explicit worker defer, a failed post, or a terminal redundant/superseded candidate that cannot control the page. A late activation may update status text without a speculative reload. Without coordination support, omit forced activation and explain that closing all app windows then reopening applies the download. For an uncontrolled/non-PWA stale build retain ordinary Reload with the local admission and drain guard. A controlled stale-only notification offers an update check and recovery copy, with no navigation into the same cached shell until a replacement is ready. Test failed/no-update and retry paths.
5. **Remote dataset UI.** The Tier 2 `app-datasheet-dialog` remains presentational. Add unreflected Boolean property `offline` default false and optional string `remoteOfflineNote` in `DatasheetDialogLabels`, with default “You appear to be offline. Reconnect to download this dataset.” No additional slots, events, exposed methods, parts or tokens. The connected Tier 3 `app-data-view` and `app-model-results` pass the existing localised labels plus the optional pretranslated string and an online-store value to their respective dialogs. Each connected element keeps its existing closed public API. Render the note only when the ready native dialog has a valid remote source, within its existing informational area. A remote attempt sets a transient failed-attempt discriminator `'remote-sample' | 'bundled-sample' | 'upload'` in the same store record as its error, cleared on new/cancelled/successful operations. For that remote attempt's `NETWORK_ERROR` while the browser reports offline, use the current alert and selection heading focus with “You are offline. Reconnect to download this sample. You can still load a bundled sample or upload a CSV file.” Online connection failures and other source/error combinations keep their existing behaviour. Use no new link or control in the notice. Native Escape returns focus to the invoker. Announce the initial update notice politely without moving focus. The action retains its accessible name and focus when a blocked update becomes available again.

## Specification changes

- [ ] `specification/ARCHITECTURE.md` §Delivery and Caching — record the production routing, cache integrity, update coordination, isolation and format. Keep partial status and its other outstanding targets.
- [ ] `specification/README.md`, `specification/TODO.md`, `specification/HUMAN.md` — resolve Known gap 6, narrow TODO-45 and queue replacement artwork and review of the Offline draft.
- [ ] `specification/sample-datasets.md` §§5–6, `specification/preview-dataset.md` §View-Switch & State Rules and `specification/visual-design.md` register and draft `specification/mockups/01-1_remote-sample-notice.html` — record shipped sample availability, closed component API changes, localised notices, existing focus rules and verified visual deviations.
- [ ] `specification/testing.md` §End-to-End — list PWA fixtures and fault-injection boundaries.
- [ ] Help impact — `content/en/help/index.md` and its lock entry. The baseline `bun run audit:docs --since main` reports existing warnings only. Add the installation section after the required initial hub H2. There is no new internal Help link; the existing hub route is supplied by HELP_ROUTES. Use `docs:lock` when writing and `docs:accept` in the independent closure.

## Implementation tasks

### T1 — Ship the manifest, icons and compatible production routing

- **Depends on:** None
- **Risk:** routine
- **Likely files:** `index.html`, `public/manifest.webmanifest`, `public/icons/`, `scripts/static-server.ts`, `wrangler.jsonc`, `tests/build-cache-invalidation.test.ts`
- **Must not touch:** `public/assets/`, `public/_headers`, `vendor/web-ml/`, `specification/mockups/`
- **Implementation:** Implement interface §1 and D3. Preserve the current SPA routes with Cloudflare asset canonicalisation disabled. Assert the exact new links, manifest fields, icon dimensions and local MIME type. Keep a real Wrangler-serving check in T5.
- **Acceptance criteria:**
  - [ ] PWA-MANIFEST-1 — The production output includes the declared valid files and pixel dimensions and lends itself to native standalone install.
  - [ ] PWA-MANIFEST-2 — The local production server maps manifest MIME correctly, existing SVG asset counts and exact release.json shape remain, and the Wrangler configuration keeps SPA fallback.
- **Verification:** `bun test tests/build-cache-invalidation.test.ts`, `bun test tests/public-svg-build.test.ts`, `bun run check`, `bun run lint`, `bun run deploy:dry-run`
- **Progress:** [ ] Not started

### T2 — Build and activate an integrity-pinned production cache

- **Depends on:** T1
- **Risk:** needs care — release overlap, file identity, isolation and exact request keys
- **Likely files:** `scripts/build-assets.ts`, `scripts/build-pwa.ts`, `scripts/build-constants.ts`, `src/types/env.d.ts`, `src/common/pwa/`, `src/sw.ts`, `tests/sw-logic.test.ts`, `tests/pwa-build.test.ts`, `tests/build-cache-invalidation.test.ts`
- **Must not touch:** `src/features/`, `public/_headers`, `vendor/web-ml/`
- **Implementation:** Implement interface §§2–3 and worker message shapes in §4. Use the existing build's output directory and content/dataset version inputs. Unit-test deterministic ordering, policy/byte rejection, worker-only revisions, exact query aliases, generation completion/cleanup, route/method/bypass behaviour and verified same-release cache repair, successor rejection and predecessor boot-bundle fallback. Keep dev clean when a previous build exists.
- **Acceptance criteria:**
  - [ ] PWA-CACHE-1 — The production SW embeds all required assets, including eight bundled CSVs, workers and exact versioned content; reloads and hashed queries resolve without losing isolation. A development build emits no worker.
  - [ ] PWA-CACHE-2 — A successful response from a different release, redirect, missing isolation header or rejected download fails installation and preserves the prior usable cache.
  - [ ] PWA-CACHE-3 — Exact approved keys hit; unrelated query, cross-origin, non-GET, range and control cases reach the browser or network unchanged. Active-cache misses repair only integrity-matching bytes. Offline and unrecoverable misses return the isolated error; an online successor can install while the active shell is unavailable.
- **Verification:** `bun test tests/sw-logic.test.ts`, `bun test tests/pwa-build.test.ts`, `bun test tests/build-cache-invalidation.test.ts`, `bun run build`, `bun run check`, `bun run lint`
- **Progress:** [ ] Not started

### T3 — Apply waiting releases without interrupting training or saves

- **Depends on:** T2
- **Risk:** needs care — activation across windows, stale recovery and operation admission
- **Likely files:** `src/common/pwa/`, `src/app.ts`, `src/stores/dataset.store.ts`, `src/stores/persister.ts`, `src/features/models/training/training-service.ts`, `tests/pwa-controller.test.ts`, `tests/app-shell.e2e.ts`, `tests/training-service.test.ts`, `tests/dataset-resources.test.ts`
- **Must not touch:** `src/common/release/stale-release.ts`, `src/features/shell/app-sidebar.ts`, `vendor/web-ml/`, `specification/mockups/`
- **Implementation:** Implement interface §4 and transient network store initialization for T4. Integrate with bootstrap and the existing banner. Exercise the origin-wide lease, check-at-click, activation and failed/redundant/late outcomes with controllable fakes. This is a light-DOM shell template, with no new Lit element or public component API. Apply existing shell labels and notification markup.
- **Acceptance criteria:**
  - [ ] PWA-UPDATE-1 — Initial install never prompts; subsequent ready versions respect active work and supported/unsupported coordination state. Rejected or unavailable browser APIs leave online operation usable.
  - [ ] PWA-UPDATE-2 — Another tab or protected operation blocks forced activation, acquisition or drain failures restore interaction, background mutations wait behind closed admission and a late acknowledgement reloads at most once after activation. Starting a new tab during hand-off cannot use an old document with a new controller.
  - [ ] PWA-UPDATE-3 — A controlled stale-only shell offers recovery without same-version reload; the legacy no-worker Reload works when safe. Banner and action are perceivable and operable without stealing focus.
- **Verification:** `bun test tests/pwa-controller.test.ts`, `bun test tests/stale-release.test.ts`, `bun run test:e2e tests/app-shell.e2e.ts`, `bun run check`, `bun run lint`
- **Progress:** [ ] Not started

### T4 — Show offline dataset guidance and document installation

- **Depends on:** T3
- **Risk:** routine
- **Likely files:** `src/features/data/app-datasheet-dialog.ts`, `src/features/data/app-datasheet-dialog.stories.ts`, `src/features/data/app-data-view.ts`, `src/features/data/app-data-view.stories.ts`, `src/stores/dataset.store.ts`, `src/features/results/app-model-results.ts`, `src/features/results/app-model-results.stories.ts`, `tests/dataset-resources.test.ts`, `tests/data-selection.e2e.ts`, `tests/model-results.e2e.ts`, `specification/mockups/01-1_remote-sample-notice.html`, `content/en/help/index.md`, `content/help-docs.lock.json`, `specification/preview-dataset.md`
- **Must not touch:** `css/root.css`, `src/features/shell/app-sidebar.ts`, `specification/mockups/01-2_dataset-card.html`, `specification/mockups/mockups.css`
- **Implementation:** Implement interface §5 and the semantic draft state, using the existing draft meta and the visual-design state comment convention. Extend the co-located stories using actual tiles/notifications and native dialog on the verified component boundaries, with online and offline remote states, bundled state, long label, RTL, and Docs usage guidance. Use existing tooling/fixture patterns without live network or storage. Describe browser-native installation, the completed first download followed by reopen/reload, remote-only samples, local storage, and the single-window update condition in the Help hub. Lock the article as its writer. Keep the independent docs review for closure.
- **Acceptance criteria:**
  - [ ] PWA-DATA-1 — Ready offline remote datasheets launched from Data or Results show the note, with omission in online and bundled cases. Native Escape and invoker focus work; the notice and alert reflow with long labels and RTL.
  - [ ] PWA-DATA-2 — New remote network failures while offline announce the existing alert and restore heading focus. Online, bundled and upload failures keep their existing messages. A later load clears the failed-attempt discriminator.
  - [ ] PWA-HELP-1 — The real Help hub compiles with installation guidance and a current lock.
- **Verification:** `bun test tests/dataset-resources.test.ts`, `bun test tests/style-tokens.test.ts`, `bun run test:e2e tests/data-selection.e2e.ts`, `bun run test:e2e tests/model-results.e2e.ts`, `bun run test:stories`, `bun run content:check`, `bun run audit:docs --since main`, `bun run docs:lock --agent '<actual writer>' content/en/help/index.md`, `bun run check`, `bun run lint`
- **Progress:** [ ] Not started

### T5 — Verify delivery, offline training and two-release update in browsers

- **Depends on:** T4
- **Risk:** needs care — trusted loopback origins, shared harness isolation and actual browser controllers
- **Likely files:** `tests/pwa-offline.e2e.ts`, `tests/fixtures/pwa/`, `tests/model-results.e2e.ts`, `tests/a11y.e2e.ts`, `tests/visual-parity.e2e.ts`
- **Must not touch:** `scripts/ports.ts`, `playwright.config.ts`, `tests/global-setup.ts`, `vendor/web-ml/`
- **Implementation:** Use `DIST_URL` and `APP_URL` for ordinary production/dev assertions. For lifecycle, serve separate, real A/B production outputs on a test-owned ephemeral HTTP loopback origin with equivalent headers, exact file serving and SPA fallback; switch the output root at an explicit fixture action. Never rewrite shared dist or route Service Worker update-script requests through Playwright. Build the two releases with a Bun fixture using the existing buildProductionBundle test version override and per-test output directories. Use the existing controlled training fixture to hold attempted updates at a known busy state, and the real training worker for offline Iris. Add an old-document startup case by serving A’s real shell once at a test-owned .html URL after B controls the origin, then serving B’s shell there on retry. Exercise the retained hashed bundle and boot-time token guard. Simulate an active cache lost online separately, leave B’s files at the origin and use the explicit close/reopen recovery. Use the built Palmer Penguins descriptor for the remote case; disable network access in the browser so the allowlisted cross-origin HTTPS CSV fails with NETWORK_ERROR. A separate local Wrangler test uses the locked CLI and generated dist with the actual configuration, an isolated loopback port and teardown. Check direct HTML/manifest responses and browser navigation fallback, then drive first install to activation against Wrangler. Use test fixture paths and per-process cleanup without altering global settings. If the default self-signed dist host rejects SW registration, use the same test-owned trustworthy HTTP origin with the built app for lifecycle coverage. Keep the three browser-native journey runs and only run the duplicate Wrangler serving smoke in Chromium. Scope `serviceWorkers: 'block'` to existing production fault-injection groups relying on Playwright route interception. Prove real SW use independently by an offline reload on the PWA origin.
- **Acceptance criteria:**
  - [ ] PWA-E2E-1 — Production serves manifest, declared icons, headers and SPA routes. Wrangler returns exact emitted HTML and its policies without redirect and the worker finishes installing. Dev has no active or registered SW.
  - [ ] PWA-E2E-2 — On a fresh browser context wait for the activated registration without waiting for initial control, go offline, then refresh into a controlled page; /data, /target, /models and /help render, including the Help section. Iris can be loaded for the first time and trained using the real isolated worker. Open the numbered result; demonstrate comparison offline with two saved results using existing comparison fixtures, and demonstrate a local CSV upload to a usable preview in a fresh offline context.
  - [ ] PWA-E2E-3 — Two genuine releases are distinguishable by token; a locally busy tab suppresses its Reload and another app window prevents activation. Close the other window after work finishes and apply with one explicit Reload. The expected new shell is served, and a deliberately failed subsequent install keeps that release usable. The stale A shell starts from its retained bundle and the boot guard reaches B before any app work. A lost active cache with an online successor follows the defined recovery. The offline Palmer Penguins note and real cross-origin load rejection use the right copy after closing the datasheet.
  - [ ] PWA-E2E-4 — The targeted existing fault-injection cases still execute their injected network path; visual parity and accessibility checks cover the altered notifications without waiving existing assertions.
- **Verification:** `bun run test:e2e tests/pwa-offline.e2e.ts`, `bun run test:e2e tests/model-results.e2e.ts`, `bun run test:e2e:advisory`, `bun test tests/test-server-urls.test.ts`, `bun run test:e2e:blocking`, `bun run check`
- **Progress:** [ ] Not started

### T6 — Synchronise specifications and verify the release

- **Depends on:** T5
- **Risk:** routine
- **Likely files:** `specification/ARCHITECTURE.md`, `specification/README.md`, `specification/TODO.md`, `specification/HUMAN.md`, `specification/sample-datasets.md`, `specification/preview-dataset.md`, `specification/visual-design.md`, `specification/testing.md`
- **Must not touch:** `src/`, `css/`, `public/`, `scripts/`, `tests/`
- **Implementation:** Synchronise the specification changes in present tense. Record the icon replacement, status alignment and actual execution observations, including any existing advisory findings and the fresh Help review outstanding for closure.
- **Acceptance criteria:**
  - [ ] PWA-SPEC-1 — Specifications and their index agree with shipped behaviour; remaining TODO-45 and icon work are accurately scoped.
  - [ ] PWA-RELEASE-1 — App and production verification pass. Dedicated parity/accessibility output identifies any pre-existing advisory findings separately.
- **Verification:** `bun run check`, `bun run lint`, `bun run content:check`, `bun run build`, `bun run deploy:dry-run`, `bun run test:stories`, `bun run test:e2e:blocking`, `bun run test:e2e:advisory`, `bun run plans:check specification/plans/pwa-install-and-offline.md`
- **Progress:** [ ] Not started

## Verification and definition of done

- [ ] Task acceptance criteria satisfied and recorded through the plan task gate.
- [ ] Repository checks, new PWA E2E and dedicated advisory suites run, with existing advisory findings identified.
- [ ] Positive and negative browser checks preserve isolation, required headers, readiness, local data and old/failed releases.
- [ ] Keyboard and focus, announcement semantics, narrow/long RTL layout and actual visual states verified and recorded alongside axe/token/parity evidence.
- [ ] Specification updates and latest Help lock are current. In closure, independently review the changed Help article and run `bun run docs:accept --reviewer '<actual reviewer>' content/en/help/index.md` before verifying the new lock. Review acceptance is a closure action rather than a prerequisite for the writer to finish implementation.
- [ ] No changes outside task boundaries.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:** First installation and each changed release download all offline assets. Storage availability and native install affordances depend on the browser. Users can continue online when SW, coordination or persistence is unavailable. Human icon replacement remains queued. Maintainer owns native install smoke on deployed browser/OS combinations.

## Escalations

None.

## Review fixes

None.
