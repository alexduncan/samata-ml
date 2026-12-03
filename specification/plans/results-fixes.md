# Restore reviewed Results summaries

**Status:** ready-for-review | **Updated:** 2026-12-03T18:52:20Z
**Authors:** Codex (GPT-6) | **Created:** 2026-12-03T18:48:39Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/results-fixes.md](history/results-fixes.md)

## Goal

**Current behaviour:** The connected numbered result renders labelled values in `.result-headline`. Compare Results at `/results` renders Instance Agreement as Summary prose and mounts a `.terms-disclosure.comparison-terms` after the results sections. The earlier plans explicitly carried these interim production behaviours while registered Help was pending. The German Credit and Aligned review stories already showed tiles for Overview and Instance Agreement. The browser tests allowed the interim markup, so preview approval and a passing test suite could coexist with different live presentation.

**Target behaviour:** Numbered Overview and Calibration Summary and Compare Results Instance Agreement Summary use the shared Metric Tile for available headline metrics. Each tile opens its published metric article. Compare Results omits its inline terms disclosure and learners can reach the comparison vocabulary in Help & Guide. Blocking browser assertions establish this contract on the built application.

**Why:** Learners should receive the presentation the maintainer reviewed, with access to definitions and exact values. A future return to the interim markup should fail the deployment checks.

## Scope

**In scope**

- Numbered Overview Balanced accuracy and Macro-F1, numbered Calibration expected calibration error, and Compare Results Instance Agreement Summary.
- Four metric Help articles, the Metrics Help section, and the relocation of Compare Results definitions to that section. Remove the Compare Results inline disclosure in all route states.
- Existing connected stories and deterministic production-route checks for the reviewed markup, real Help links, exact values and unavailable states.

**Out of scope**

- Numbered results terms disclosure removal, broader Help corpus and entry-point work, chart and table redesign, static mockup editing or promotion, and deployment.
- Training, worker protocol, saved evaluation shape, statistics, comparison compatibility and persistence changes.

**Constraints and invariants**

- Use the existing saved observations and shared formatting. Results show evidence and warnings. Help explains terminology and methods. Learners interpret their own results.
- Keep metric units, raw precision, scope, validity checks and named availability reasons. A finite zero is a value.
- Use the existing WCAG 2.2 AA tile and tooltip patterns, real native Help anchors and the shell's modal/history lifecycle. Use `HELP_ROUTES` for contextual hrefs, existing i18n dictionaries for UI text and existing design tokens. Keep production CSP and user data handling unchanged.
- Complete and review the metric articles within this delivery before enabling the live tiles. Update the connected stories and live acceptance checks alongside the product changes. A preview-only difference affecting a reviewed Results decision needs maintainer approval recorded in the plan with a live acceptance check for the approved outcome.

## Required reading

- `specification/COMPONENTS.md` §§2–10 and `specification/components/metric-tile.md` — existing public markup, shared style, browser and Storybook rules.
- `specification/workflow-steps.md` §§3.6 and 4, `specification/results-presentation.md` §§Results sections and Metrics, and `specification/components/model-results.md` / `specification/components/results-comparison.md` — result placement, scope, semantics and unchanged route contracts.
- `specification/help-documentation.md` §§3–6 and 8–12 and `specification/templates/help/metric.md` / `specification/templates/help/section.md` — Help routes, content and independent review.
- `specification/visual-design.md` §1.1 Results references and `specification/testing.md` §§Unit and Component Testing and E2E Testing — how the draft references and blocking checks apply.

## Codebase context

- **Relevant specifications:** `specification/plans/archive/single-model-results-display.md` §Technical decisions and `specification/plans/archive/model-comparison-results-display.md` §Instance Agreement record the former split between preview and live behaviour. `specification/plans/help-corpus-core.md` and `specification/plans/help-entry-points.md` defer general guides and do not own per-metric articles.
- **Relevant implementation:** `src/features/results/app-model-results.ts`:1403–1433, 1491–1512 and 1896–1916 render numbered Overview and Calibration. `src/features/results/app-results-view.ts`:560–590, 1167–1212 and 1400–1401 render the comparison glossary and Agreement. `src/features/results/comparison-tables.ts`:542–568 projects the labelled buckets and their shares. `src/features/results/result-metric-value.ts`:27–53 and 115–136 defines `ExactMetricNumber`, `MetricTooltipContent` and the shared exact-value renderer. `src/styles/metric-tile.styles.ts` owns the styling.
- **Help:** `src/router/help-routes.ts` supplies the route constants. `scripts/help/article-sources.ts` recognises the metric paths and `scripts/build-content.ts` checks that all required paths compile. `content/en/help/index.md` discovers section children, with review fingerprints in `content/help-docs.lock.json`. `src/features/results/result-term-copy.ts` supplies the current shared and comparison terms.
- **Tests and commands:** `tests/model-results.e2e.ts` witnesses distinct pooled and mean scores. `tests/comparison.e2e.ts` witnesses an Instance Agreement zero and currently asserts the interim glossary and Summary prose. `tests/helpers/seed-results.ts` seeds real storage. `tests/content.e2e.ts` provides the built-app `DIST_URL` pattern. The planning baseline `bun run audit:docs --since main` reported no affected articles, stale locks or unreviewed entries. Browser tests are implementation gates.
- **Web guidance:** Existing native list, link, tooltip and content modal contracts. No new browser API.
- **Visual reference:** German Credit previews in `src/features/results/app-single-model-results-preview.stories.ts` and the Aligned preview in `src/features/results/app-compare-results-review.stories.ts`; `specification/mockups/03-7a_results-binary-one-shot.html`, `specification/mockups/03-7b_results-multiclass-cross-validation.html` and `specification/mockups/04-1_results-comparison-aligned.html` supply draft references. Reuse the shared tile's computed styles. Existing draft promotion and parity queue apply.
- **Domain skills:** `lit-architecture-planner` for this plan and `lit-component-implementer` for T2–T3. Help authors and independent reviewers follow the Help standard §12 directly.
- **Assumptions requiring verification:** None.

## Technical decisions

| Decision         | Chosen approach and rationale                                                                                                                                                                                                                                                      | Rejected alternative / trade-off                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Tile composition | Use the existing native list/item style primitive, `metricTileStyles`, outlined Help icon and `renderResultMetric` within the two connected hosts. Match the reviewed hierarchy.                                                                                                   | A new custom element or copy of the CSS would create a second contract.                                               |
| Help ownership   | Publish the Metrics section and four metric articles in this delivery. Put the vocabulary removed from Compare Results under **Comparison terms** in the Metrics section. The core corpus stub continues to own the broader comparison guide and future generated terms directive. | Keeping the inline glossary or waiting for the whole Help corpus would perpetuate the interim production behaviour.   |
| Acceptance       | Use blocking functional Playwright assertions against `DIST_URL` for the marked-up results and modal destinations. Retain the stories for review and existing visual-parity and token checks.                                                                                      | Screenshot approval alone cannot validate connected route content, real article delivery or the forbidden disclosure. |

### Interfaces and behaviour

- **Composition.** `app-model-results` and `app-results-view` remain connected, use their current evaluations and projections, and retain their existing exported APIs, store bindings and actions. Metric Tile remains an HTML style primitive. A Summary has a native `ul.metric-tiles` with direct `li.metric-tile` children. Each tile uses `.metric-tile-value`, `.metric-tile-label` and a separate native `a.metric-tile-help-link`. Adopt the existing style in the two shadow roots. No new public properties, attributes, events, slots, parts or CSS variables. Use a private local template method in the numbered host for its repeated tiles.
- **Numbered.** In Overview, render Balanced accuracy and Macro-F1 in that order from `evaluation.pooled.test`. Keep **Test-split balanced accuracy** and **Test-split Macro-F1** for One-Shot and **Pooled balanced accuracy** and **Pooled Macro-F1** for Cross-Validation. Unavailable Overview metrics use the existing named state in their tile and retain their Help links. Calibration shows one **Expected calibration error (ECE)** tile for finite `views.calibration.ece`, with the existing named reason if the observation is unavailable. Keep the separate numbered result terms disclosure, table values and score provenance.
- **Compare.** In Instance Agreement Summary, render a single tile labelled **Matched rows all selected models classified correctly**. Use the same formatted all-correct share object as the final Count/Share row, so the percentage and its exact tooltip have the same source. Keep a finite zero, the current availability message for absent compatible evidence or denominator, and the Details chart, buckets and controls. Remove the Compare terms disclosure from the connected host and its applicable styles and strings. Retain shared term inventory and abbreviation semantics still used elsewhere. Keep terminology accessible through the existing Help & Guide hub and Metrics section, without adding a replacement block to the Results page.
- **Exact values and Help.** Use the existing compact `.text` and `.exact` from `createResultNumberFormatter` for proportion observations with unit `percent`. A finite value uses the existing structured tooltip name, exact value and units. The visible anchor text remains **Understand Metric** with an accessible name that also names the metric, including **Instance Agreement** for the labelled count-share tile. Use `HELP_ROUTES.balancedAccuracy` for `/help/metrics/balanced-accuracy`, `HELP_ROUTES.macroF1` for `/help/metrics/macro-f1`, `HELP_ROUTES.expectedCalibrationError` for `/help/metrics/expected-calibration-error` and `HELP_ROUTES.instanceAgreement` for `/help/metrics/instance-agreement`. Keep the existing 1.5rem Help icon, hit area, visibility and focus treatment. The existing modal handles unmodified activation, dismissal and focus return. Use localised host copy and the common number formatter, with logical layout in RTL and wrapping for long labels.

## Specification changes

- [ ] `specification/workflow-steps.md` §§3.6 and 4 — name the live headline tiles and keep only the numbered inline terms disclosure; Compare Results definitions are in Help & Guide. Status remains partial.
- [ ] `specification/results-presentation.md` §§Metrics and Adding a result or metric — name the live tile requirement, the same-delivery Help dependency and the acceptance distinction between reviewed previews and built-route evidence. Status remains implemented.
- [ ] `specification/components/metric-tile.md` §§Markup and behaviour and Verification, and `specification/README.md` component rows — state the actual production placement and link contracts, remove the interim prose rule and update Metric Tile status from partial to implemented. Keep the results route component statuses implemented.
- [ ] `specification/components/model-results.md` and `specification/components/results-comparison.md` §§Usage, Visual specification, Acceptance criteria and Open questions — specify the visible Summary markup, unavailable states and live test IDs. Remove the comparison disclosure and pending Help language. Statuses remain implemented.
- [ ] `specification/visual-design.md` §1.1 Results references and `specification/testing.md` §End-to-End (E2E) Testing — update the obsolete preview/live distinction. For reviewed Results decisions state what structural and navigation checks belong in the blocking production-route tests, and record any approved visible difference with its acceptance check. Statuses remain partial.
- [ ] `content/en/help/metrics/index.md` and four articles under `content/en/help/metrics/` — publish the Metrics section, comparison terms and the four metric Help destinations. Verify the decision checklist's Help impact item with `bun run audit:docs --since main` after the actual surface changes. Update any impacted authored article under its review procedure. The Help documentation standard stays partial.
- [ ] `specification/HUMAN.md` §§1 and 6 — close the Results fixes review item and align the physical-touch terminology check with the numbered disclosure and new Results Help links when the articles are reviewed and active. Retain draft promotion, outstanding physical-device verification and broader Help work.
- **Decision checklist:** Help impact is in scope. Use the compiled Help index for discovery and `HELP_ROUTES` for anchors. No new public component, upstream, data or worker contracts are affected. Task boundaries are below. Implementation commit IDs belong in this plan's history upon execution.

## Implementation tasks

### T1 — Publish and independently review Results Help

- **Depends on:** None
- **Risk:** needs care — definitions must match the saved evaluation scopes and registered paths
- **Likely files:** `content/en/help/metrics/index.md`, `content/en/help/metrics/balanced-accuracy.md`, `content/en/help/metrics/macro-f1.md`, `content/en/help/metrics/expected-calibration-error.md`, `content/en/help/metrics/instance-agreement.md`, `content/help-docs.lock.json`, `src/router/help-routes.ts`, `tests/content.e2e.ts`, `tests/content-policy.test.ts`, `tests/build-content.test.ts`, `tests/fixtures/content/valid-en/en/help/metrics/`, `tests/fixtures/content/valid-multi/en/help/metrics/`
- **Must not touch:** `specification/mockups/`, `scripts/help/`, `vendor/`, `bun.lock`
- **Implementation:** Author the Metrics section with `::children` and a comparison terms reference using the 36 currently visible `both` and `comparison` entries in `RESULT_TERM_COPY` as factual input. Refer to the new articles for their four definitions, and preserve the other terms and abbreviation expansions in accessible Markdown. Reserve the existing core corpus plan's dedicated guide and generated directive for that plan. Author the four metric articles from the metric archetype, including concrete teaching examples, caveats, and the distinction between One-Shot and pooled held-out evidence where applicable. Explain what Instance Agreement counts and the need for aligned held-out rows. Register the four hrefs in `HELP_ROUTES`. Add minimal archetype-compliant versions to both valid base locales in the compiler fixtures and update registry, missing-route, hierarchy and fallback tests. Lock articles as the author and have an independent reviewer apply the Help rubric and accept the current hashes. Use `DIST_URL` in the built content suite for RF-HELP-1.
- **Acceptance criteria:**
  - [ ] RF-HELP-1. From Help & Guide in the built app, Metrics lists all four articles, retains the comparison terms and abbreviation expansions, and each metric article opens under its own heading with correct scope, definition and limitations.
  - [ ] Each authored article and the section have current, independently reviewed lock entries.
- **Verification:** `bun run check`, `bun run content:check`, `bun run audit:docs`, `bun run docs:lock --agent '<Agent (model)>' <help-path…>`, `bun run docs:accept --reviewer '<Agent (model)>' <help-path…>` (independent reviewer), `bun run audit:docs --require-reviewed`, `bun run test:e2e tests/content.e2e.ts`.
- **Progress:** [ ] Not started

### T2 — Restore numbered Model Results tiles

- **Depends on:** T1
- **Risk:** needs care — test-split and pooled observation labels, focus and legacy states
- **Likely files:** `src/features/results/app-model-results.ts`, `src/features/results/app-model-results.stories.ts`, `.storybook/fixtures/single-model-results-preview.ts`, `src/features/results/app-single-model-results-preview.stories.ts`, `tests/model-results.e2e.ts`
- **Must not touch:** `specification/mockups/`, `src/features/results/charts/`, `src/features/training/`, `vendor/`
- **Implementation:** Replace the two legacy Summary lists with the tile layout for the applicable observations above. Remove obsolete numbered `.result-headline` styles for the replaced markup. Update the connected and German Credit reviews for the Calibration tile and use the registered hrefs. Use Storybook's own isolated link handling for any fixture-only interactions. Preserve existing variants and cover long and RTL labels with the tile primitive or connected story. Seed the current production route with the existing deterministic fixtures and apply the `DIST_URL` pattern from `tests/content.e2e.ts`. Preserve existing independent coverage of terms, details, chart evidence and legacy/unavailable states.
- **Acceptance criteria:**
  - [ ] RF-MODEL-1. On the built numbered route, Overview contains two direct list-item tiles in the specified order. One-Shot and Cross-Validation present the correct scopes. The Cross-Validation fixture distinguishes the pooled score from the fold mean. A finite Calibration ECE, including zero, is a tile with the exact-value tooltip. A missing Calibration observation renders its named state. The old Summary list markup is absent where tiles apply.
  - [ ] RF-MODEL-2. Each available metric tile exposes its name, exact value and units, the visible **Understand Metric** copy and distinct registered href. Open all three destinations and check the article headings. Verify representative keyboard activation and Escape return to the invoking anchor on the same numbered result. Check the Help icon's 1.5rem square size and that the tile list uses the shared styles. The numbered terms disclosure remains reachable.
- **Verification:** `bun run test:e2e tests/model-results.e2e.ts`, `bun run test:stories`, `bun test tests/style-tokens.test.ts`; inspect keyboard focus, touch, 320px reflow, 200% zoom, RTL, long labels and forced colours in the changed tile contexts.
- **Progress:** [ ] Not started

### T3 — Restore Instance Agreement and remove the inline glossary

- **Depends on:** T1
- **Risk:** needs care — valid zero shares and the replacement Help path
- **Likely files:** `src/features/results/app-results-view.ts`, `src/features/results/comparison-tables.ts`, `src/features/results/app-compare-results-review.stories.ts`, `.storybook/fixtures/compare-results-review.ts`, `tests/comparison.e2e.ts`, `tests/*comparison*.test.ts`
- **Must not touch:** `specification/mockups/`, `src/features/results/charts/`, `src/features/training/`, `vendor/`
- **Implementation:** Keep the existing availability guard and expose the all-correct bucket's formatted observation from its existing projection. Render one styled tile with the registered Help anchor. Delete the comparison glossary rendering, and its route-specific calls, strings and styles when unused. Update the Aligned story assertions to reflect the production placement and preserve the Mixed and unavailable stories. Cover long labels and RTL using the existing tile stories or the changed comparison story. Replace the former positive disclosure assertion with a negative built-route assertion. Retain comparison Details and unrelated state checks.
- **Acceptance criteria:**
  - [ ] RF-COMPARE-1. On the built `/results` route, an aligned, compatible selection presents one direct list-item tile as the Instance Agreement Summary, with the reviewed label and exact precision. The Details all-correct bucket agrees at displayed precision. Cover positive and zero shares with different deterministic evidence. With unavailable evidence, the named status appears and no Agreement tile or fabricated share is present.
  - [ ] RF-COMPARE-2. The real **Understand Metric** link opens the Instance Agreement article and returns focus on close. The exact-value tooltip exposes Instance Agreement, the value and units. `.comparison-terms` is absent from the connected route before and after interaction and after reload, including in an incompatible selection state. The separate numbered disclosure remains covered by RF-MODEL-2. RF-HELP-1 verifies discovery of the relocated comparison definitions.
- **Verification:** `bun run test:e2e tests/comparison.e2e.ts`, `bun run test:stories`, `bun test tests/style-tokens.test.ts`; inspect keyboard focus, touch, narrow and zoomed layouts, RTL, long labels and forced colours.
- **Progress:** [ ] Not started

### T4 — Sync specification and verify the delivery gate

- **Depends on:** T2, T3
- **Risk:** routine
- **Likely files:** `specification/workflow-steps.md`, `specification/results-presentation.md`, `specification/components/metric-tile.md`, `specification/components/model-results.md`, `specification/components/results-comparison.md`, `specification/visual-design.md`, `specification/testing.md`, `specification/README.md`, `specification/HUMAN.md`
- **Must not touch:** `specification/mockups/`, `specification/plans/archive/`, `specification/plans/help-corpus-core.md`, `specification/plans/help-entry-points.md`
- **Implementation:** Complete the specification changes above and update the status index. Record the IDs, browser evidence and test commands in history. Confirm the new functional assertions execute in the blocking CI matrix without an advisory override. Run the existing visual parity and token checks without adding exemptions. Record any pre-existing advisory findings separately from new regressions.
- **Acceptance criteria:**
  - [ ] RF-MODEL-1, RF-MODEL-2, RF-COMPARE-1, RF-COMPARE-2 and RF-HELP-1 run from this checkout against its production build and pass in Chromium, Firefox and WebKit. Reintroducing the former list or paragraph, comparison disclosure, or an unresolvable Help href fails the corresponding assertion.
  - [ ] Live placement, approved preview references and Help expectations agree across the governing specs. The Metric Tile component index shows its implemented status. Numbered and comparison draft promotion remain in the human queue.
- **Verification:** `bun run check`, `bun run lint`, `bun run build`, `bun run content:check`, `bun run audit:docs --since main`, `bun run audit:docs --require-reviewed`, `bun run test:e2e:blocking`, `bun run test:e2e:advisory`, `bun run test:stories`, `bun test tests/style-tokens.test.ts`, `bun run plans:check specification/plans/results-fixes.md`
- **Progress:** [ ] Not started

## Verification and definition of done

- [ ] All task acceptance criteria met and mapped to live assertions where applicable.
- [ ] Relevant verification commands from `AGENTS.md` pass with no new failures.
- [ ] Type-check, lint and build checks pass. The staged-file hook and landing gate enforce formatting.
- [ ] Accessibility, registered Help content, privacy/security and compatibility checks completed where applicable.
- [ ] Every item under _Specification changes_ is ticked and the specifications agree with the implemented code.
- [ ] No unintended changes outside the tasks' likely files.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:** Results draft mockup promotion remains with the maintainer. The implementation uses the approved Storybook references and the shared tile styles, backed by functional acceptance on the real routes.

## Escalations

None.

## Review fixes

None.
