# Restore strict inherited visual parity

**Status:** archived | **Updated:** 2026-12-04T09:26:41Z
**Authors:** Codex (GPT-6.2-sol), Codex (GPT-6) | **Created:** 2026-11-27T10:17:48Z
**Verified by:** Codex (GPT-6) | **Verified:** 2026-12-04T08:38:07Z | **Verification:** approved
**Verified hash:** sha256:874431163e7fd3dd61e4addd6488ea1627aa5c039e06d5bccc2286a116b79245
**Implementation verified by:** Codex (GPT-6) | **Implementation verified:** 2026-12-04T09:26:41Z

**History:** [history/repair-inherited-e2e-failures.md](history/repair-inherited-e2e-failures.md)

## Goal

**Current behaviour:** The strict Chromium advisory run at `a120c540aca9c6908872619635c4354068ad63c4` reported 101 passes and 13 failures, with zero skipped, flaky or unrun cases. All failures were visual comparisons of the sidebar, Welcome modal, and native target or feature tables. The current advisory accessibility cases and `PARITY-main` passed.

**Target behaviour:** Run the complete Chromium advisory suite in strict mode with every case passing, before final PWA integration. The app and corrected references match at the existing tolerance, and the same suite still detects deliberate geometry drift.

**Why:** Clear reproducible inherited visual failures before attributing strict verification results to the PWA work.

## Scope

**In scope**

- Seven sidebar parity failures including the original `SIDE-AC-11` mutation guard. The maintainer confirmed the live plain-link spacing is intentional and authorised correcting the reference spacing.
- Three Welcome comparisons against the implemented first-load reference. The maintainer authorised updating its Welcome body to the real non-beta content and hierarchy. Compare that full body and exercise the real dialog’s operation, growth and scrolling.
- Set Target and Select Features header-cell paint, and the Select Features native table's width.
- Scoped supporting browser and Storybook verification, strict Chromium advisory verification and specification synchronisation.

**Out of scope**

- [Virtual-table D28](virtual-table-improvements.md#t5--sticky-page-headers-on-every-route) has landed. Global main spacing, page-header layout and the optional shared 60rem page-body cap are separate from the local feature table repair.
- [Beta test robustness](beta-test-robustness-and-advisory-checks.md) has landed. CI tiers, known-failure policy and runner scheduling remain in effect. Historical Firefox accessibility crashes stay in the history and in their existing human follow-up. This Chromium advisory repair makes no Firefox crash diagnosis or scheduling change.
- [PWA implementation and blocking coverage](../pwa-install-and-offline.md) retain their separate scope. No service worker, functional fixture repair owned by that plan, or deployment changes belong here.
- The Linux `SIDE-AC-10` baseline task remains its existing [human follow-up](../../HUMAN.md#1-workflow-and-plan-review). Existing approved visual/a11y deviations and the exact separately tracked feature findings stay in force.
- Production copy, model and worker contracts, dependency versions, new interactions, result table styling and every other approved mockup are outside scope.

**Constraints and invariants**

- Keep every mapped property and existing tolerance, including 1 CSS px geometry, default screenshot colour threshold, zero changed pixels and the 4px negative probe. Keep the approved axe checks and scans, CSP checks, and functional assertions. No filters, expected failures, exemptions or retry-based passes in the final advisory run.
- Use approved mockups under `?clean=1`. The maintainer authorised only the plain-link spacing correction in `specification/mockups/css/steps.css` and the Welcome body update in `00_first-load.html`. Keep its header, lead, action, dialog and shared styles intact. Scope any newly needed reference CSS to the Welcome body in that same mockup file. Use existing tokens, logical properties, and existing layout APIs. Leave the app's documents, routes, named native semantics, state ownership and accessibility contracts intact.
- Run Playwright against this checkout's own verified servers and pinned browser build. Leave `SAMATA_SKIP_KNOWN_FAILURES` unset and run with `SAMATA_ADVISORY_CHECKS=error`.

## Required reading

- [Component conventions](../../COMPONENTS.md) §§3–10, [Sidebar](../../components/sidebar.md) §§3–9, [Welcome](../../components/welcome-modal.md) §§3–9 and [Shared dialog](../../components/dialog.md) §§5–9.
- [Set Target](../../workflow-steps.md#2-set-target) and [Select Features](../../workflow-steps.md#2-select-features). [Page header](../../components/page-header.md) §5 for the boundary on the global page-body cap.
- [Visual design](../../visual-design.md) §§1, 3, 5 and 6 and [Testing](../../testing.md) §End-to-End (E2E) Testing.

## Codebase context

- **Sidebar:** `src/features/shell/app-sidebar.ts:250–253` uses the approved plain-link geometry at 1440×900. The extra 24px in the reference correlates with the three full-size `.step-label` overflow declarations in `specification/mockups/css/steps.css:36–42`. A browser replay applying those reference declarations to the live app reproduced all affected row changes. The maintainer reviewed this treatment and confirmed the existing app spacing. `tests/visual-parity/map.ts:343–357` points `PARITY-step-links` to first load while `tests/visual-parity/fixtures.ts:140–153` loads `01-1_select-data.html` for the Empty state. `SIDE-AC-11` already uses that state and fails before mutation.
- **Welcome:** `src/features/shell/app-welcome-modal.ts:60–89` supplies owner-local lead/body styles. `src/styles/dialog.styles.ts:94–99` applies `.modal-content p` and wins over the plain `.lead` selector. The real body (`app-welcome-modal.ts:206–249`) contains a heading, list and multiple paragraphs. The implemented `specification/mockups/00_first-load.html:185–197` has one body paragraph. `tests/visual-parity/fixtures.ts:4–19` normalises text leaves and leaves their hierarchy intact. The approved Welcome mockup is authorised to adopt the real non-beta body. `specification/visual-design.md` §6 and `specification/HUMAN.md` record the original reference issue.
- **Native tables:** `src/features/target/app-target-view.ts:531–556` owns `.table-scroll-container` and the target table caption. The logical-end Action cell contains the existing target-selection button. The feature table’s existing checkboxes occupy the logical-start column and Notes occupy the logical-end column. `src/styles/table.styles.ts:12–15,28–31` paints stone-200 on `thead` and stone-100 on every `th`. `specification/mockups/css/table.css:14–16,44–46` leaves the header cells transparent over the stone-200 group. `src/features/models/app-model-builder-view.ts:557–562,1678–1689` owns `#features-form > fieldset > .features-table-container`, the Select Features overflow wrapper. The approved step in `specification/mockups/03-3_train-models-2-select-features.html:126,158–163` uses the 60rem `.page-body` cap (`specification/mockups/css/page.css:59–62`). `src/styles/train-model.styles.ts:8–13` applies the intentional 65rem wizard cap (`MODELS-UI-08`).
- **Failure inventory:** `PARITY-sidebar-steps` and `SIDE-AC-11` differ by 96px. First, adjacent, last and label checks differ by 24px, 24px, 72px and 24px. `PARITY-step-links` differs by 24px. `PARITY-modal-dialog` is 619.375px versus 450px. `PARITY-welcome-lead` reports 36px versus `normal`. `PARITY-welcome-body` reports 12px versus 16px block-end margin. `PARITY-target-table-th` and `PARITY-models-features-table-th` report stone-100 versus transparent. `PARITY-models-features-table` is 942px versus 926px. App values are listed first.
- **Tests:** `tests/visual-parity.e2e.ts` keeps `PARITY-contract` and each site's existing property assertions. Darwin `SIDE-AC-10` passed before repair. The existing screenshots capture the spacing the maintainer confirmed. In a scoped app-only diagnostic applying the erroneous reference declarations, all four Empty rows changed from 48px to 72px. In the Models fixture only Compare Results changed from 48px to 72px. The Models row stayed 163px. Keep accessibility coverage in `tests/a11y.e2e.ts`, `tests/sidebar-acceptance.e2e.ts`, `tests/welcome-acceptance.e2e.ts` and `tests/telemetry-acceptance.e2e.ts`.
- **Visual reference:** `01-1_select-data.html`, `00_first-load.html`, `02-1_set-target.html` and `03-3_train-models-2-select-features.html` plus the existing populated sidebar fixture. Existing semantic deviations apply, including SEM-04/07/12. The sticky header and consent behaviour stay governed by the existing dialog and Welcome specs.
- **Web guidance:** `responsive-table` for the native table, caption and associated headers. Verify horizontal keyboard access using the actual controls and plain overflow wrappers. `typography` and `responsive-design` for content-driven height, scalable text and existing viewport bounds.
- **Domain skills:** `lit-component-implementer` for T3 and T4. Use `modern-web-guidance` before UI changes.
- **Assumptions requiring verification:** Collect fresh before-and-after geometry and screenshots in this plan's worktree. Every existing screenshot baseline remains byte-for-byte identical. A failure during any final run still needs a named disposition.

## Technical decisions

| Decision                               | Chosen approach and rationale                                                                                                                                                                                         | Rejected alternative / trade-off                                                                                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sidebar geometry and fixture selection | Give the reference plain links no reserved block space for their absent value. Preserve the existing named grid areas and label truncation. Point the step-links entry at the Empty page the fixture actually serves. | A fixture URL correction alone leaves the joined-row negative probe failing. Changes to live spacing and stored screenshots are outside the approved correction. |
| Welcome sizing                         | Match the lead and paragraph CSS locally and adopt the app’s actual non-beta body in the authorised Welcome reference. Compare the full content and keep the real native-dialog interaction checks.                   | Fixed dialog height risks clipping. Repeated text across unequal structures cannot establish a height contract.                                                  |
| Native table location                  | Keep background corrections in Target and Select Features only. Restore the reference cap to the Select Features table’s existing overflow wrapper.                                                                   | A global change would affect result tables or other wizard panes.                                                                                                |
| Evidence and ownership                 | Compare an unchanged checkout with the repaired candidate. Reuse existing assertions and separate this plan's Chromium advisory gate from PWA-specific integration checks.                                            | Applying skip filters would lose coverage and make the result incomparable.                                                                                      |

### Interfaces and behaviour

- `AppSidebar` is the existing connected `app-sidebar`. `projectRecoveryPending: boolean` defaults to `false` and is a property only. The existing read-only `$sidebarState` projection and `createSidebarCueTracker()` supply summaries and transient guidance. Keep the closed API, translations, native links, status and current semantics, reserved cue slot, joined borders, inset focus and 50rem stacking rule.
- `AppWelcomeModal` is the existing connected `app-welcome-modal` with a tag-only API and no properties, attributes, events, slots, methods, CSS parts or custom properties. Existing onboarding and route stores and `$betaDeployment` retain their responsibilities. The native dialog keeps its visible heading name, initial action focus, Escape/backdrop policy by deployment state, sticky header and content scrolling. Its existing strings and structured copy remain identical. `dialogStyles` remains a tier-one CSS primitive with its existing classes and single export.
- `app-target-view` and `app-model-builder-view` are existing connected views. Target exposes `focusHeading(signal: AbortSignal): Promise<void>` and `whenSettled(): Promise<void>` and is mounted with its tag only. Both retain heading focus and settlement. The builder keeps property `modelNum` and `model-num` and the existing step, data/store, focus, form and message contracts. The native tables take their accessible names from their existing captions. Keep column and row header associations and existing focusable controls. Their existing overflow wrappers are plain `div` elements and do not supply a role, accessible name or explicit `tabindex`. T4 changes only private styling. No classes exposed to consumers, attributes, slots, parts, events, properties or helpers are added to any component.

## Specification changes

- [x] `specification/components/sidebar.md` §§5 and 8 describes the approved 3rem plain-link height at the reference viewport, the Empty reference mapping and the existing strict negative probe. Status stays `implemented`.
- [x] `specification/components/welcome-modal.md` §§5 and 8 and `specification/visual-design.md` §6 describe the full non-beta body in the first-load height comparison and the separate deployment-dependent consent checks. The visual design also records the corrected plain-link reference geometry. Status stays `implemented` and `partial` respectively.
- [x] `specification/workflow-steps.md` records the native Target and Select Features header-group paint and the local Select Features table width/scroll contract. Status stays `partial`.
- [x] `specification/testing.md` records the full non-beta Welcome comparison and keeps copy-mutation normalisation in its dedicated geometry probe. Status stays `partial`.
- [x] `specification/mockups/css/steps.css` describes the existing approved sidebar spacing by reserving zero height for the absent value row in plain links.
- [x] `specification/mockups/00_first-load.html` mirrors the current non-beta body inside the existing native Welcome dialog. Status stays `implemented`.
- [x] `specification/HUMAN.md` closes the confirmed visual cases and Welcome reference decision only after passing evidence. Retain the Linux screenshot, historical Firefox crash and global page-body decisions as distinct follow-ups. `specification/README.md` statuses and Known gap 13 stay accurate.
- [x] Help impact: N/A — the repairs introduce no user-visible controls, labels, steps or model options. Help links: N/A — the repairs introduce no links or link changes.

## Implementation tasks

### T1 — Pin the strict advisory baseline

- **Depends on:** None
- **Risk:** routine
- **Likely files:** `specification/plans/history/repair-inherited-e2e-failures.md`
- **Must not touch:** `src/`, `css/`, `tests/`, `specification/mockups/`, `.github/`
- **Implementation:** Run the strict dedicated Chromium command on the synced unmodified plan baseline. Create the ignored directory with `mkdir -p out/advisory` before the run. Retain the report at `out/advisory/before.json`, outside Playwright's cleaned test output directory, and log the exact revision, host, pinned browser, three checkout server ports, command and observed pass/fail/skip/unrun counts. Compare the failures against the 13 signatures above. A new reviewable product failure requires its own owner or scope decision. Record browser-launch, server and harness failures separately.
- **Acceptance criteria:**
  - [x] ADV-BASE-1 — The by-case disposition records the 13 inherited visual failures and the passing Chromium accessibility cases, with any baseline differences accounted for by evidence.
- **Verification:** `SAMATA_ADVISORY_CHECKS=error PLAYWRIGHT_JSON_OUTPUT_FILE=out/advisory/before.json bun run test:e2e:advisory --workers 1 --retries 0 --reporter line,json`.
- **Progress:** [x] Completed (2026-12-04T08:44:01Z)

### T2 — Correct the sidebar reference spacing

- **Depends on:** T1
- **Risk:** needs care — the correction must leave compact summaries and model rows intact while preserving all paired checks.
- **Likely files:** `specification/mockups/css/steps.css`, `tests/visual-parity/map.ts`, `tests/visual-parity.e2e.ts`
- **Must not touch:** `src/`, `css/`, `specification/mockups/*.html`, `specification/mockups/mockups.css`, `tests/visual-parity.e2e.ts-snapshots/`, `tests/known-failures.ts`, `tests/a11y.e2e.ts`
- **Implementation:** In the authorised reference sheet `specification/mockups/css/steps.css`, add `&:has(> .step-label) { grid-template-rows: auto 0; }` inside `.step-link`. The direct full-size label identifies both the plain anchor and the current-step div. It leaves no reserved space for their absent value. Keep the existing named grid areas, label ellipsis and 3rem line height. Keep `.step-label-small`, `.step-link-small`, `.step-value`, nested model links, joined borders, focus, cue and other styles intact. Align the step-links map with `01-1_select-data.html?clean=1` and assert the correct final reference URL. Capture paired reference/app boxes and screenshots for Empty and Models. The reference link boxes measure 48px (3rem) in the four Empty rows and populated Compare Results at 1440×900. The enclosing bordered rows are 50px before adjacent border overlap. The 163px populated Models row and the summary rows retain their existing layouts. Use the current Empty, DatasetLoaded, TargetSet, Models, LongLabel and RTL stories and keyboard/reflow checks. Keep every live app CSS declaration, stored screenshot, screenshot criterion and platform rule.
- **Acceptance criteria:**
  - [x] `PARITY-sidebar-steps`, `PARITY-sidebar-step-first`, `PARITY-sidebar-step-adjacent`, `PARITY-sidebar-step-last`, `PARITY-sidebar-step-label` and `PARITY-step-links` all pass at the existing tolerance in the same fixture state.
  - [x] `SIDE-AC-11` passes before mutation, fails the intended geometry assertion after setting the temporary 4px gap and passes after restoration. `SIDE-AC-10` passes against the same stored Darwin screenshots at zero changed pixels.
  - [x] `SIDE-AC-3/7/9` retain keyboard focus, 320px and long-label RTL reflow, and forced-colours focus.
- **Verification:** `bun run test:e2e tests/visual-parity.e2e.ts --project chromium --workers 1 --grep 'PARITY-sidebar|PARITY-step-links$|SIDE-AC-1[01]:'`, `bun run test:e2e tests/sidebar-acceptance.e2e.ts`, `bun run test:stories`, `bun test tests/style-tokens.test.ts`.
- **Progress:** [x] Completed (2026-12-04T08:52:10Z)

### T3 — Align the Welcome reference with the full body

- **Depends on:** T1
- **Risk:** needs care — retain real long body, beta consent, native focus and contained scroll.
- **Likely files:** `src/features/shell/app-welcome-modal.ts`, `src/features/shell/app-welcome-modal.stories.ts`, `specification/mockups/00_first-load.html`, `tests/visual-parity/fixtures.ts`, `tests/visual-parity/map.ts`, `tests/visual-parity.e2e.ts`, `tests/welcome-acceptance.e2e.ts`
- **Must not touch:** `src/styles/dialog.styles.ts`, `src/common/dom/`, `src/stores/`, `content/`, `specification/mockups/css/`, `specification/mockups/mockups.css`, `specification/mockups/00-1_beta-welcome.html`, `tests/telemetry-acceptance.e2e.ts`, `tests/a11y.e2e.ts`
- **Implementation:** Scope the lead rule to `.modal-content > .lead` so it receives the reference `normal` line height and retains its approved margins. Apply the specified 2rem line height and 1rem end margin to the Welcome body paragraphs in the owner. In the authorised `00_first-load.html` only, replace the single body paragraph with the existing non-beta English Welcome body in its rendered order and semantic hierarchy. Include the heading, list, paragraphs, inline emphasis and links. Preserve the existing reference dialog, header, lead, action and implemented status. Keep beta analytics and `/privacy` consent in the separate beta mockup and the unchanged live conditional. Apply only body-local styles in the same mockup file under `#initial > .body` where existing global mockup defaults differ from the live body. Mirror the live heading, list and final-paragraph margins so analogous prose wraps and sizes alike. Leave the existing lead, dialog, header and action styles and shared mockup styles intact. Map the reference `dialog.modal > .body > p` and live `.body > p` as before for the first body paragraph. Compare the three affected mapped cases with both full, matching English bodies and the existing lead and dialog selectors. Keep matched prose in the height comparison so wrapping contributes to the measured box. Move repeated-copy normalisation to the existing `PARITY-welcome-copy` probe only. Point its reference selector at the new body wrapper and preserve the nested-link growth, restoration and width mutation assertions. Add a focused full-content assertion in the existing Welcome browser coverage for the native bounds, scrollability when constrained, and keyboard reachability of Get Started. Keep the existing Open, BetaNotice, RTL and LongNotice stories and full beta interaction/consent checks.
- **Acceptance criteria:**
  - [x] `PARITY-modal-dialog`, `PARITY-welcome-lead` and `PARITY-welcome-body` pass with all existing properties and tolerances. The non-beta dialog uses full equivalent content with real line wrapping, and the original nested-copy probe still compares dimensions.
  - [x] `WEL-AC-3` keeps strict scoped axe, naming, and real full-body coverage. In a narrow/short viewport the real heading/list/body and Get Started remain present, the dialog remains within its viewport bounds, and the action is reachable by keyboard. The full body can grow and scroll within the native dialog.
  - [x] Existing Welcome dismissal, reserved-route restoration and beta disclosure/acceptance tests pass unchanged in each configured engine. The body remains readable, initial focus stays on its action and telemetry waits for the existing consent action.
- **Verification:** `bun run test:e2e tests/visual-parity.e2e.ts --project chromium --workers 1 --grep 'PARITY-modal-dialog|PARITY-welcome'`, `bun run test:e2e tests/welcome-acceptance.e2e.ts`, `bun run test:e2e tests/telemetry-acceptance.e2e.ts`, `bun run test:stories`, `bun test tests/style-tokens.test.ts`.
- **Progress:** [x] Completed (2026-12-04T08:55:29Z)

### T4 — Align native table paint and local feature width

- **Depends on:** T1
- **Risk:** needs care — two feature owners share native table styles and must keep useful scrolling under zoom.
- **Likely files:** `src/features/target/app-target-view.ts`, `src/features/target/app-target-view.stories.ts`, `src/features/models/app-model-builder-view.ts`, `src/features/models/app-model-builder-view.stories.ts`, `tests/visual-parity.e2e.ts`, `tests/target-selection.e2e.ts`
- **Must not touch:** `src/styles/table.styles.ts`, `src/styles/train-model.styles.ts`, `src/styles/results.styles.ts`, `src/app.ts`, `css/base.css`, `specification/mockups/`, `tests/a11y.e2e.ts`
- **Implementation:** In Set Target and Select Features, leave `thead` at its existing stone-200 fill and make the corresponding `thead th` transparent via existing private, feature-owned styles. Scope the change to these tables and retain row-header styles. Apply a local maximum inline size of `calc(60rem - 2rem - 2px)` to the Select Features table's existing overflow wrapper, based on the 60rem approved containing box, 2rem horizontal inner padding and 2px total borders. Preserve full available width below the cap and the existing plain overflow wrapper. Use the existing Target IdentifierAdvice, LongLabel and RTL stories and extend the builder’s SelectFeaturesHelp story for narrow RTL and long labels. Extend the native-header case in `tests/target-selection.e2e.ts` for the scoped heading fill and the real Iris Target action’s keyboard reach. Reuse the app-only Iris to Select Features setup from `tests/visual-parity.e2e.ts:233–263` in a focused keyboard case outside the Chromium-only describe, so the case can run in all three engines. Keep the existing Select Features role, focus and axe checks in `tests/a11y.e2e.ts`. For each browser assertion, use the actual table caption and header semantics. At 320 CSS px in RTL, establish local horizontal overflow and record the target element’s position outside the wrapper’s visible horizontal bounds. For Target, move keyboard focus to the existing enabled `Set as Target: class` button and assert focus and horizontal containment within the scrolled wrapper. For Select Features, Tab to the existing enabled `Include petal width` checkbox, send native `ArrowLeft` presses and poll actual wrapper movement without assuming a fixed increment or `scrollLeft` sign. Assert the Notes cell at the logical end intersects the visible horizontal bounds. Use the existing Tab and WebKit Alt+Tab convention from `tests/sticky-page-header.e2e.ts`. Keep the native table and existing keyboard path in each view.
- **Acceptance criteria:**
  - [x] `PARITY-target-table-th`, `PARITY-models-features-table` and `PARITY-models-features-table-th` pass at the existing tolerance. At 1440×900 the feature table matches the 926px reference; group paint comes through the transparent column headers in both views.
  - [x] ADV-TABLE-1 — At 320 CSS px in RTL, keyboard focus reveals the off-screen Target action and native horizontal scrolling from the focused Select Features checkbox reveals its off-screen Notes column. Both assertions verify real horizontal bounds and use the existing controls and captions. The long-label stories retain readable controls, and the page has no new horizontal overflow. The local cap leaves other steps and result tables untouched.
- **Verification:** `bun run test:e2e tests/visual-parity.e2e.ts --project chromium --workers 1 --grep 'PARITY-target-table|PARITY-models-features-table|PARITY-main$'`, `bun run test:e2e tests/visual-parity.e2e.ts --grep ADV-TABLE-1`, `bun run test:e2e tests/target-selection.e2e.ts`, `bun run test:e2e tests/a11y.e2e.ts --grep A11Y-E2E-14`, `bun run test:stories`, `bun test tests/style-tokens.test.ts`.
- **Progress:** [x] Completed (2026-12-04T09:12:36Z)

### T5 — Verify strict Chromium advisory and synchronise specifications

- **Depends on:** T2, T3, T4
- **Risk:** routine
- **Likely files:** `specification/components/sidebar.md`, `specification/components/welcome-modal.md`, `specification/visual-design.md`, `specification/testing.md`, `specification/workflow-steps.md`, `specification/HUMAN.md`
- **Must not touch:** `src/`, `css/`, `tests/`, `specification/mockups/`, `.github/`, `specification/plans/archive/`, `specification/plans/pwa-install-and-offline.md`
- **Implementation:** Run the whole dedicated suite in strict mode without known-failure filters. Ensure `out/advisory/` still exists and write the final JSON to `out/advisory/after.json`. Verify both retained reports can be read and record their respective revisions and results in the history. Check the changed visual surfaces side by side and record actual keyboard, 200% zoom, narrow RTL and forced-colours observations. Apply the Specification changes, including closing the owned human queue items with evidence and listing unrelated follow-ups distinctly. Recheck all current mapped surfaces, complete all existing scans and report any failure with its named owner before downstream integration.
- **Acceptance criteria:**
  - [x] ADV-FINAL-1 — The unfiltered Chromium advisory command exits successfully with every selected case passed. The baseline 13 visual cases and all existing WCAG cases execute and pass without retry. Each added check also passes.
  - [x] ADV-FINAL-2 — Baseline and final evidence are distinct and pinned. The specification index, owned scope and remaining original follow-ups agree with the verified product.
- **Verification:** `SAMATA_ADVISORY_CHECKS=error PLAYWRIGHT_JSON_OUTPUT_FILE=out/advisory/after.json bun run test:e2e:advisory --workers 1 --retries 0 --reporter line,json`, `bun run check`, `bun run lint`, `bun run build`, `bun run plans:check specification/plans/repair-inherited-e2e-failures.md`.
- **Progress:** [x] Completed (2026-12-04T09:18:59Z)

## Verification and definition of done

- [x] All task acceptance criteria pass. Record exact task commits and commands in the history.
- [x] The full strict Chromium advisory run passes without filters or retries. Preserve baseline and final as separate pinned reports.
- [x] Typecheck, unit, lint, build and token checks pass. The staged hook and landing gate verify formatting.
- [x] Three-browser affected component checks, Storybook and actual accessibility observations are recorded separately.
- [x] Specification changes are ticked and aligned. No unrelated paths change.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:** The unchanged 23 existing scoped feature contrast findings stay tracked under Known gap 13 and their separately owned coverage. Extend or suppress none. Linux snapshot work and historical Firefox crash investigation keep their follow-ups. The maintainer authorised the reference-only sidebar correction and the specific Welcome body update. Preserve the existing app spacing, screenshot files, native overflow policy and all mapped assertions.

## Escalations

- [x] **E1 (T4):** At 320 CSS px in RTL, the Select Features wizard grid takes its intrinsic minimum from the native table. Both the approved cap alone and a private fieldset minimum reset leave zero local overflow. The wrapper and scroll width measured 413px and the document widened to 479px. ADV-TABLE-1 requires local overflow and an off-screen Notes column reachable by keyboard. Two substantive product attempts failed the same condition. **Decision needed:** Should a fresh implementation phase apply the browser-proven inline-size containment on the existing private Select Features overflow wrapper and replay T4 and T5? **Evidence:** Strict focused ADV-TABLE-1 Playwright runs (--workers 2 --reporter line,json) each passed the Target case in all three engines and failed the Select Features local-overflow assertion in all three. Logs out/advisory/tables-keyboard.json and tables-keyboard-after.json. Default bun run test:stories --maxWorkers=2 passed 1242 and failed only the three narrow Select Features Help variants on the same condition. bun run check passed typecheck and 947 units. bun test tests/style-tokens.test.ts passed 12. A read-only Playwright page injection of contain: inline-size on the existing wrapper with original fieldset minimum restored passed 3/3 in Chromium 159.0.8154.6, Firefox 159.0 and WebKit 27.2. At 320px the document shrank from 479px to 320px, the wrapper clipped 413px content to 222px, native ArrowLeft revealed Notes while focus stayed on Include petal width, and app and reference widths matched at 926px at 1440x900. The diagnostic used no production edit and is retained at out/advisory/table-containment-playwright.json. The five source/test edits are preserved in out/advisory/t4-in-progress.patch and have not landed. Resolved 2026-12-04T09:04:08Z: The coordinating planner confirmed that the measured `contain: inline-size` belongs on the existing private Select Features overflow wrapper. Keep the original fieldset minimum and local desktop cap. The three-engine diagnostic above supports the implementation choice within the approved keyboard and local-overflow behaviour. Replay T4 and T5 against the application.

## Review fixes

None.
