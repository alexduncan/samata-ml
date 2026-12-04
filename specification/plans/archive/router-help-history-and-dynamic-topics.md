# Help modal breadcrumbs, Back trail and in-article anchors

**Status:** archived | **Updated:** 2026-12-04T02:20:05Z
**Authors:** Claude Code (claude-opus-5-5), Codex (GPT-6) | **Created:** 2026-11-20T07:59:44Z
**Verified by:** Codex (GPT-6) | **Verified:** 2026-12-04T01:43:07Z | **Verification:** approved
**Verified hash:** sha256:b5c6905afcf8e17838ad1ab18f0b325d0e31faa87c619187c4e82fb52fd66f71
**Implementation verified by:** Codex (GPT-6) | **Implementation verified:** 2026-12-04T02:20:05Z

**History:** [history/router-help-history-and-dynamic-topics.md](history/router-help-history-and-dynamic-topics.md)

## Goal

**Current behaviour:** The [Help platform](comprehensive-help-documentation.md) resolves registered and dynamic Help topics through the index. Topic changes reuse a native modal and the same reserved history entry. The compiler rejects Help anchors. The router ignores local hashes and drops cross-topic hashes on intercepted links. The dialog supplies heading focus but no topic breadcrumbs or Back trail.

**Target behaviour:** Follow topic breadcrumbs, return through a visit trail within one open Help modal, and navigate to article headings via local or cross-topic links. Browser Back continues to close the overlay. The in-modal trail clears on reload.

**Why:** Learners can follow explanations and resume the previous article or find a linked section while retaining their workflow underneath.

## Scope

**In scope**

- Breadcrumbs from the current locale Help index, in-memory topic Back, dialog-local anchor scroll and focus, and build-time Help anchor validation.
- Draft semantic states and component, browser and content verification.

**Out of scope**

- Browser history entries for each Help topic, persisted Help trail, content authoring, workflow entry points, model descriptions and visual design for draft prose.

**Constraints and invariants**

- Preserve existing native modal dismissal, invoker focus, underlay scroll and wizard state, direct/reloaded overlays, protected departure handling, reserved navigation titles and loading/error distinctions. About, Privacy and workflow navigation retain their contracts.
- Keep the URL pathname canonical and keep Help anchor requests out of persisted resume state and `history.state`. Stay within the active dialog scroller and shadow tree. Use no new package, CSS token, library computation or worker protocol.
- Support browser platforms required by AGENTS.md. Keep the emitted content index version and heading projection unchanged. Preserve current published article bytes and acceptance hashes.

## Required reading

- `specification/COMPONENTS.md` §§3–10 — closed Lit APIs, state, styles, internationalisation, WCAG and CEM.
- `specification/components/content-modal.md` §§3–9 and `specification/app-state-and-navigation.md` §§4.4, 5 and 8 — current ownership, focus and history.
- `specification/help-documentation.md` §§4, 6, 9; `specification/content-and-i18n.md` §Static Content — fragment and locale contracts.
- `specification/visual-design.md` §§1.1, 3 and 6; `specification/mockups/00-2_content-modal.html` — existing draft shell and styling limits.

## Codebase context

- **Relevant specifications:** `specification/components/content-modal.md`, `specification/app-state-and-navigation.md`, `specification/content-and-i18n.md`, `specification/help-documentation.md`, `specification/visual-design.md`.
- **Relevant implementation:** At `15ea0b2`, `src/router/router.ts:738–769` owns reserved push/replace; click at `802–855` ignores local fragment links and passes only `pathname`; bootstrap `949–966` retains a direct hash if the path matches. `src/features/shell/app-content-modal.ts:69–126,134–184` owns indexed article loading, overlay identity and current-request guards. `src/features/shell/app-content-dialog.ts:115–129,169–225` owns scroll reset, focus and cloned content. `src/common/dom/dialog-header.ts:8–29` measures sticky-header clearance for `src/styles/dialog.styles.ts`. The compiler generates unique NFC Unicode heading IDs at `scripts/markdown.ts:121–144,400–480` and projects just H2/H3 to the index at `scripts/build-content.ts:124–131`.
- **Tests and commands:** `tests/build-content.test.ts`, `tests/content-policy.test.ts`, `tests/content-check.test.ts`, `tests/router-and-navigation.test.ts`, `tests/content-dialog.e2e.ts`, `tests/custom-elements-manifest.test.ts`, `tests/style-tokens.test.ts`, `tests/app-shell.e2e.ts` and `tests/a11y.e2e.ts` cover the relevant contracts. Use the existing `tests/helpers/content-fixtures.ts` for fixture articles. `bun run audit:docs --require-reviewed` passed on the base.
- **Web guidance:** `dialog` for native dismissal and invoker focus; `accessibility` for focus into updated content; `scroll-target-on-load` distinguishes scrolling and focus, and identifies the CSS-only feature as limited availability. Use existing native modality and explicit scoped scrolling after the actual fragment has rendered.
- **Visual reference:** Draft-only content using `00-2_content-modal.html` and existing `dialogStyles`/`helpProseStyles`. Preserve mapped shell geometry and existing parity coverage.
- **Domain skills:** `lit-architecture-planner` for design and `lit-component-implementer` for T3–T4.
- **Assumptions requiring verification:** None.

## Technical decisions

| Decision                 | Chosen approach and rationale                                                                                                                            | Rejected alternative or trade-off                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Topic history            | One native reserved overlay with a private trail owned by `app-content-modal`. The router retains its current push, replace and dismiss protocol.        | Per-topic browser entries would alter Back and dismissal.                                                 |
| Anchor lifetime          | Router publishes a document-local request keyed to the canonical path and overlay sequence. Local clicks stay in the presentational dialog.              | History state or URL retention would restore obsolete positions and interfere with resuming the underlay. |
| Build/link compatibility | Validate against all rendered Help heading IDs in the effective locale map. Preserve the existing H2/H3 data in the index.                               | A second slugger or wider serialized index could produce inconsistent headings.                           |
| Focus                    | Normal topic changes and in-modal Back focus the dialog's article title. A valid explicit anchor focuses the target body heading after scoped scrolling. | Browser fragment scrolling cannot reach the correct heading inside the dialog shadow tree.                |

### Interfaces and behaviour

#### Help fragment links

- Permit `#heading` within a Help article and `/help#heading` or `/help/{topic}#heading` across articles. Reuse the canonical Help pathname test from the existing href policy. Decode the fragment exactly once. Permit non-empty heading ID text made of Unicode letters, marks, digits and hyphens, accepting literal or percent-encoded equivalents. Match the decoded ID exactly against the compiler's NFC-generated ID. Reject malformed encoding, empty fragments, encoded or actual slashes, whitespace, query strings, and fragments on About, Privacy or workflow paths. Encoded percent or hash characters cannot pass the resulting ID grammar. Existing permitted external URLs and existing flat-domain local anchors keep their behaviour.
- Share a pure `parseHelpArticleAnchorHref(href: string): { readonly path: HelpPath | null; readonly id: string } | null` helper in `src/common/content/fragment-policy.ts`. `null` path describes a local fragment. Extend the existing shared href policy and sanitiser calls with a scoped Help-anchor option defaulting to off for cross-topic anchors; the Help compiler and Help loader opt in. Keep flat-domain build and runtime policy behaviour. Local Help links pass the same ID grammar even though flat-domain local anchors already have their own policy.
- When compiling Help, check local decoded targets against all rendered H2–H6 IDs from the existing walk, excluding the stripped title. Return collected cross-topic targets alongside the existing compiled fields, separating validation of shape from validation of the destination. After each locale's entries have been compiled and merged with base-locale fallbacks, validate every effective source's cross-links against the effective destination's rendered IDs, including fallback source links to a translated target. Build-local records hold source path, rendered heading IDs and cross-topic links keyed by locale and Help path. Do not write fragments or index files if validation fails. Report the source, link, affected locale and missing topic/heading with `HELP-LINK-1`. Keep generic heading collection and index serialization unchanged.

#### Router

- Keep `ParsedRoute`, `HistoryEntryState` and persisted app state shapes unchanged. Export `HelpAnchorRequest = { readonly path: HelpPath; readonly id: string; readonly sequence: number; readonly overlaySequence: number }` and `$helpAnchorRequest: ReadableAtom<HelpAnchorRequest | null>` from `src/router/router.ts`, backed by a private writable atom. Add optional `anchorId?: string` to `openReserved`; callers without it keep their behaviour. Pass a root-relative Help anchor only when the raw href passes the shared parser; same-origin absolute URLs keep the existing router guards and use their canonical Help pathname and hash only when there is no query. Keep the existing modifier, target, download and origin guards. Existing ignored local hash clicks remain outside the router.
- Create a new request only for a valid decoded fragment on the exact active Help route. Publish it after committing the reserved route and its overlay sequence. Same-topic absolute anchor activation publishes a new request without writing history or fetching the article again. Opening from a workflow still pushes one canonical reserved entry; switching topics still replaces it. Normal topic change, departure, overlay replacement and cleanup invalidate the previous request, but unrelated route republication for the same topic and overlay leaves it intact. Use a monotonically increasing request sequence. A blocked departure guard publishes no request.
- On initial load and accepted `popstate`, capture the active Help hash before canonicalising the URL and replace the current URL with the bare reserved pathname when a Help hash exists, even if the pathname already matched. An invalid or unresolved target opens the article with the usual initial focus and scroll. Never set `location.hash`; forward navigation from a canonical history entry starts without a prior anchor request.

#### Connected and presentational dialog

- Keep `app-content-modal` connected and keep its existing public API. Consume `$route`, `$helpAnchorRequest` and `getReservedOverlaySequence()` through existing store/controller conventions. Only supply anchor requests matching the active Help path and overlay, and keep the request through asynchronous loading. Existing abort, sequence and path guards continue to reject stale fragments.
- Own a private topic visit stack on the current overlay, recording previous Help path and title on actual path transitions. Same-topic anchors and route republication add no visit. In-modal Back selects the most recent prior topic and uses `openReserved` with no fragment; consume the visit only on an observed successful path change to that target. Guard against the normal transition adding the route just left back into the stack. For a rejected or superseded navigation leave the eligible trail intact. Clear the trail on a new overlay, exit from Help, disconnect and reload. A Back action can recover from a current loading, not-found or error state. Use the cached title when available and otherwise the previous rendered title or translated Help fallback.
- Build the ready article's breadcrumb chain from the loaded locale index's `parentPath`, in root-to-current order. Accept only index entries for canonical Help paths and terminate on a repeated, missing or invalid parent. Omit an invalid chain and the root's trivial crumb. Use each index title and pathname, and plain text with `aria-current="page"` for the final crumb. Preserve title and text direction for authored articles. Label the native nav `Help breadcrumbs` and the native button `Back to {title}` via the connected `@nanostores/i18n` dictionary. Locale-independent content/dialog labels remain as they are today.
- Keep `app-content-dialog` presentational. Add exactly two unreflected property-only fields to its existing nine-field contract. `helpNavigation: ContentDialogHelpNavigation | null = null` accepts `{ readonly label: string; readonly breadcrumbs: readonly { readonly href: HelpPath; readonly title: string }[]; readonly backLabel: string | null }`; non-null indicates Help only. `anchorRequest: ContentDialogAnchorRequest | null = null` accepts `{ readonly id: string; readonly sequence: number }`; the parent filters it by route and overlay. Export both named interfaces from the dialog file with TSDoc. Add `app-content-dialog-back: CustomEvent<ContentDialogBackDetail>` with `ContentDialogBackDetail = Record<string, never>`, `bubbles: false` and `composed: false` so only the connected direct owner handles the button action. Keep the existing close event and all other closed API unchanged. No new attributes, public methods, slots, parts or CSS properties. Update the CEM exact count to eleven fields and two events.
- At the start of `.modal-content`, render the Help navigation in normal flow before the loaded prose. Use a native `nav` with ordered breadcrumbs, an optional native `button type="button"` for Back, and a distinct wrapper for the cloned authored fragment if necessary to scope event and ID lookup. Apply the existing Help prose and shared button styles only. Preserve existing wrapper styles and state semantics for non-Help. Allow natural wrapping in RTL and narrow viewports.
- For a local Help fragment link, handle an unmodified primary/keyboard-generated `click` on an anchor in the authored fragment only when Help is ready. Respect `target` and `download` as the router does. Prevent native hash navigation; find the exact decoded ID on a rendered body H2–H6 in the same authored fragment, using direct `id` equality with no selector interpolation. For a router request, apply the same procedure after the matching cloned fragment is ready and rendered; consume each sequence once, including a handled request with a missing target. Preserve existing reset and title focus if no target exists. Use the dialog's own `scrollTop`, current target geometry and `scrollPaddingBlockStart` calculated by the sticky header controller. Then focus the target with `tabindex="-1"` and `preventScroll: true`. Keep the anchor out of the tab order, preserve the surrounding page's scroll and use instant movement without animation. Native Back/Close/Escape and non-Help current focus rules remain unchanged.

## Specification changes

- [x] `specification/help-documentation.md` §6 and `specification/content-and-i18n.md` §Static Content — define the exact anchor grammar, compiled heading validation and effective locale fallback. Keep `HELP-LINK-1` at the build layer.
- [x] `specification/app-state-and-navigation.md` §§5.1–5.6 and `specification/components/content-modal.md` §§3–11 — document native/history separation, Back stack, anchor requests, closed public API, focus, i18n and acceptance evidence. Update the component row in `specification/README.md` if its description needs the new behaviour; preserve statuses.
- [x] `specification/mockups/00-2_content-modal.html` and `specification/HUMAN.md` §6 — add the unstyled Help navigation states to the existing draft and queue styling. Preserve the existing shared visual contract.
- [x] Decision checklist — run `bun run audit:docs --since main` for Help impact. Breadcrumb links come from the Help index, existing fixed links from `HELP_ROUTES`. API changes are limited to the named router and dialog contracts. No upstream or model computation changes.

## Implementation tasks

### T1 — Validate internal Help anchor links

- **Depends on:** None
- **Risk:** needs care — scoped URL allow-list and translated fallback links.
- **Likely files:** `src/common/content/fragment-policy.ts`, `src/common/content/sanitise-fragment.ts`, `src/common/content/content-loader.ts`, `scripts/markdown.ts`, `scripts/build-content.ts`, `tests/build-content.test.ts`, `tests/content-policy.test.ts`, `tests/content-check.test.ts`, `tests/help-facts.test.ts`, `specification/help-documentation.md`, `specification/content-and-i18n.md`
- **Must not touch:** `src/router/`, `src/features/`, `content/en/help/`, `content/help-docs.lock.json`
- **Implementation:** Implement the Help anchor parser, context-scoped policy, build-only metadata and effective-locale target validation. Update existing rejection cases that intentionally change and the content specifications above. Fixture new behaviour without introducing authored article anchors in this task.
- **Acceptance criteria:**
  - [x] HNAV-1. Local and cross-topic links to actual compiled H2–H6 IDs pass in required locale/fallback cases. Cite a Unicode or duplicate-suffix heading fixture. Missing heading, missing destination, malformed percent encoding, query, slash or empty fragments fail with `HELP-LINK-1`. Include a rendered fallback source whose translated destination omits its heading and a successful inherited-target case.
  - [x] HNAV-2. The runtime Help fragment keeps an allowed canonical link; outside the Help context the new cross-topic fragment form is rejected. Existing internal, external and flat-domain local-link cases and all current published locks still pass.
- **Verification:** `bun run check` / `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run lint`
- **Progress:** [x] Completed (2026-12-04T01:48:58Z)

### T2 — Route one-shot Help anchor requests

- **Depends on:** T1
- **Risk:** needs care — reserved entry identity and same-path behaviour.
- **Likely files:** `src/router/router.ts`, `tests/router-and-navigation.test.ts`
- **Must not touch:** `src/features/`, `src/types/routes.ts`, `content/`, `specification/mockups/`
- **Implementation:** Add the router API, scope requests, canonicalise Help hashes and cover the no-write same-topic case. Preserve other reserved and workspace routing behaviour. Keep parent rendering to T3.
- **Acceptance criteria:**
  - [x] HNAV-3. Cross-topic activation creates one request for the correct route and overlay and writes a canonical history URL; same-topic activation creates a new request with unchanged history length/current entry. Plain path, closed overlay and departure guard do not retain a stale request.
  - [x] HNAV-4. Initial and accepted history traversal capture only canonical Help hashes, strip them from the URL and preserve underlay metadata. An unrelated same-overlay route republication cannot erase a pending request. Test modifiers, invalid hash and unchanged About/Privacy/wizard paths.
- **Verification:** `bun test tests/router-and-navigation.test.ts` / `bun run check` / `bun run lint`
- **Progress:** [x] Completed (2026-12-04T01:51:42Z)

### T3 — Render breadcrumbs, topic Back and anchored focus

- **Depends on:** T2
- **Risk:** needs care — Lit ownership, concurrent article loads and sticky focus clearance.
- **Likely files:** `src/features/shell/app-content-modal.ts`, `src/features/shell/app-content-dialog.ts`, `src/features/shell/app-content-dialog.stories.ts`, `src/styles/help-prose.styles.ts`, `tests/custom-elements-manifest.test.ts`, `tests/content-dialog.e2e.ts`, `tests/a11y.e2e.ts`
- **Must not touch:** `src/router/`, `src/stores/`, `content/`, `specification/mockups/`
- **Implementation:** Add connected trail, index breadcrumb projection, Help i18n and dialog API/behaviour as specified. Existing controls, matched mockup shell behaviour and body clone semantics remain. Add stories for navigation populated and empty, loading/error Back, anchor ready, long labels and RTL. Existing close and standalone stories remain valid; no slots. Rely on CEM for props/events and document direct-consumer usage with safe fragments.
- **Acceptance criteria:**
  - [x] HNAV-5. A nested ready article shows the true ancestry with native links and a non-link current crumb. Hub, invalid chain and non-Help omit breadcrumbs. Back follows visited order even after backward then forward topic choices, reuses the overlay/history entry, puts focus on the new article title and clears on reload/close. Browser Back closes the overlay and focus returns to the invoker.
  - [x] HNAV-6. Local and cross-topic anchor clicks and a direct URL target a visible heading below the sticky header in its dialog, leave the underlay scroll untouched and preserve canonical history. A repeated same-topic request does not re-fetch nor reapply after unrelated updates. A superseded or failed fragment never moves focus to the wrong heading; a missing target uses the ordinary state and heading focus. Verify narrow/RTL and zoom/reflow, keyboard and supported browsers.
  - [x] HNAV-7. CEM publishes eleven fields and two events. New and retained states pass stated story, token, presence/absence semantics and scoped axe checks. Browser regressions preserve current reserved route and history behaviours.
- **Verification:** `bun test tests/custom-elements-manifest.test.ts` / `bun test tests/style-tokens.test.ts` / `bun run test:stories src/features/shell/app-content-dialog.stories.ts` / `bun run test:e2e tests/content-dialog.e2e.ts` / `bun run check` / `bun run lint`
- **Progress:** [x] Completed (2026-12-04T02:00:25Z)

### T4 — Sync specifications and verify the Help overlay

- **Depends on:** T3
- **Risk:** routine
- **Likely files:** `specification/app-state-and-navigation.md`, `specification/components/content-modal.md`, `specification/mockups/00-2_content-modal.html`, `specification/HUMAN.md`, `specification/README.md`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `content/`, `specification/mockups/mockups.css`
- **Implementation:** Finish remaining specification changes. Add structural states to existing `status="draft"` mockup with draft metadata and §1.1 state comments. Queue human styling in HUMAN.md. Verify the approved behaviour and original envelope against the checkout's build and test servers.
- **Acceptance criteria:**
  - [x] HNAV-8. Living specs reflect the implemented route, two added properties/event, modal, scope and focus contracts. Draft accurately shows Back/breadcrumb states and the human queue retains styling work. Baseline scope and all fourteen accepted articles stay current.
  - [x] HNAV-9. Fresh production build and report cover affected content, browser, storybook, axe and token tests with no new failures. Document any existing advisory findings according to AGENTS.md.
- **Verification:** `bun run plans:check specification/plans/router-help-history-and-dynamic-topics.md` / `bun run build` / `bun run content:check` / `bun run audit:docs --since main` / `bun run audit:docs --require-reviewed` / `bun run test:e2e tests/content-dialog.e2e.ts tests/app-shell.e2e.ts tests/a11y.e2e.ts` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T02:09:54Z)

## Verification and definition of done

- [x] HNAV-1 through HNAV-9 and the existing content/navigation acceptance cases pass.
- [x] `bun run check`, `bun run lint`, `bun run build`, `bun run content:check`, strict Help audit, changed Storybook checks and applicable browser tests pass with no new failures.
- [x] `bun test tests/style-tokens.test.ts` passes. Report observed advisory parity and WCAG evidence under the current beta severity where applicable. Record manual checks still left for a maintainer in HUMAN.md.
- [x] Every specification change is synced, the draft remains draft, and there are no unrelated changes or modified accepted Help locks.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:** Draft Help navigation awaits human styling. Invalid externally supplied anchors fall back to ordinary article behaviour. New authored anchor links are exposed only after this plan lands.

## Escalations

None.

## Review fixes

None.
