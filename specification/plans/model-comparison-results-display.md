# Model comparison results display

**Status:** draft | **Updated:** 2026-12-01T12:58:33Z
**Authors:** Codex (GPT-6) | **Created:** 2026-11-30T21:48:47Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/model-comparison-results-display.md](history/model-comparison-results-display.md)

## Goal

**Current behaviour:** `/results` selects from groups of runs with identical saved evaluation partitions. It presents a model-oriented sortable table, fold scores, class errors, pairwise confusion differences, practical equivalence, instance agreement and importance. Mixed protocols or different held-out sets go in different groups.

**Target behaviour:** Use the same expandable comparison table for aligned and mixed evaluations. The overview keeps headline metrics visible and reveals additional rows and groups in place. Let learners explore scores and supporting sections with clear conditions for fair comparisons and paired analyses.

**Why:** Learners can explore how evaluation context affects what a difference in scores can mean.

## Scope

**In scope**

- Selection of trained classifier runs on the current project, persisted selection and existing analysis controls.
- Score presentation, progressive disclosure and assessment of comparability per metric or joint analysis, including mixed evaluations.
- Representative HTML for compatible and mixed evaluation contexts and unavailable states.

**Out of scope**

- Shared split/fold configuration, regression and clustering, worker-side calculation of new metrics, and unrelated model-training or route changes.
- Detailed duration metrics, including separate fit and inference times, per-fold timing and inference time per sample. See [FUTURE.md](../FUTURE.md#product).
- The [numbered results display](single-model-results-display.md), Phase 6 internals and Phase 7 tuning.

**Constraints and invariants**

- Use saved run identities and acknowledged project context. Keep training, inference, metric and statistical computations upstream. Use the existing evaluation and analysis workers and contracts unless scope explicitly changes.
- Statistical viability is assessed per operation: individual valid values, row-level comparability and joint-data requirements are independent. Treat unknown provenance conservatively.
- Preserve local processing, keyboard operation and WCAG 2.2 AA, contextual help, route focus and existing persisted comparison settings where they still apply.

## Required reading

- [Metric Tile](../components/metric-tile.md) — require a Help article for every metric shown as a tile.
- [Results presentation](../results-presentation.md) §§ Results sections, Metrics, and Tables and figures — shared display contract. The open choices in this plan govern its route.
- `specification/workflow-steps.md` §4 and `specification/components/results-comparison.md` §§2–9 — routes, contracts and current comparison behaviour.
- `specification/COMPONENTS.md` §§3–10, `specification/charts.md` §§3–7 and `specification/visual-design.md` §§1, 4 and 6 — closed APIs, styles and accessibility.
- `specification/state-and-storage.md` §5 — current project ownership, settings and hydration.

## Codebase context

- **Relevant specifications:** `specification/components/results-comparison.md` covers the current fingerprint grouping, elements and preferences. The supplied `results-specification` package proposes a different selector and comparison rules. Their shared display rules are in [Results presentation](../results-presentation.md).
- **Relevant implementation:** `src/features/results/app-results-view.ts:893–1178` composes the route. `src/features/results/comparison-model.ts:48–93` validates aligned cohorts, and `:103–153` projects pooled metrics. `src/stores/comparison.store.ts:28–137,205–248` handles selection and paired ROPE requests. `src/features/results/app-comparison-controls.ts:64–140` renders selector controls. `src/types/state.ts:362–389` defines existing persisted comparison settings.
- **Table migration:** `app-comparison-table.ts:71–159` currently renders model rows, metric columns and header sort controls. `comparison-model.ts:130–170` supplies the metric values and current sort projection. `comparison-preferences.ts:94–98` validates the persisted sort. Reuse the comparison projections and formatters when revising the table's closed API to group rows by metric and take model columns.
- **Tests and commands:** `tests/comparison-model.test.ts`, `tests/comparison.e2e.ts`, `tests/comparison-controls.e2e.ts`, `tests/comparison-rope.e2e.ts` and existing comparison stories cover alignment, reload, pairing, limits and resource handling. Baseline unit run is recorded in the handoff.
- **Web guidance:** `responsive-table`, `html`, `accessibility` support native row/column headers, an accessible scroll region for wide tables, and labelled native selection controls.
- **Visual reference:** [Aligned comparison](../mockups/04-1_results-comparison-aligned.html) and [mixed-protocol comparison](../mockups/04-2_results-comparison-mixed.html), interactive HTML drafts with sample charts and populated details. `04_compare-results.html` still covers the current layout and states. No new style deviations agreed.
- **Domain skills:** `lit-component-implementer` for T1–T3.
- **Assumptions requiring verification:** Confirm the open preferences below, then finalise the closed table API and preference migration. The existing comparison projection supplies pooled scores and the generalisation and fold-spread values.

## Technical decisions

| Decision              | Chosen approach and rationale                                                                                                                                                                                                                          | Rejected alternative / trade-off                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Q1. Scope             | Keep this plan focused on comparison. The numbered results display, Phase 6 internals and Phase 7 tuning have separate owners.                                                                                                                         | Combining those phases would reopen their scopes and dependencies.                                                                    |
| Q2. Mixed evaluation  | Use the same expandable table for aligned and mixed runs. Show compatible operations only when their input evidence is present. Keep valid individual scores and the context warning in mixed comparisons.                                             | Separate layouts would change how learners find the same metrics.                                                                     |
| Q3. Default and limit | Proposed: fill the first visit by model number up to eight, respect saved selections and deselections, and fill remaining slots with newly trained models. Order table columns by model number.                                                        | Displace a selected run, require manual selection of all new runs, or carry over the previous model-row sorting as column reordering. |
| Q4. Headline          | Keep Evaluation method, Balanced accuracy and Macro-F1 visible. Preserve the existing comparison sources: held-out test-split scores for One-Shot and pooled held-out scores for Cross-Validation. The numbered results headline has its own decision. | A fold mean would change the comparison's existing measure.                                                                           |
| Q6. Highlights        | Proposed: per-row unique-best only when all selected runs are comparable and available, the metric has a direction and the displayed value is unique. Mixed or otherwise incompatible observations receive no best-value mark.                         | Omit highlights in all contexts.                                                                                                      |
| Q7. Existing outputs  | Reveal Accuracy, MCC, ROC-AUC and the Generalisation & Stability row group from the existing comparison projections. Keep the existing standalone analyses. Detailed duration metrics remain future work.                                              | New timing measurements need an upstream contract.                                                                                    |
| Q8. Disclosure state  | Proposed: start collapsed on a fresh visit, keep expansion when selection changes during the visit, and retain the other applicable saved control preferences.                                                                                         | Save the overview's expanded state across reload.                                                                                     |

### Interfaces and behaviour

- Adopt the page-level section markup, metric presentation and preview rules in [Results presentation](../results-presentation.md). Apply its figure, axis, sizing and data-table rules. For each tile, use the [Metric Tile](../components/metric-tile.md) contract and verify its article is available through the Help route.
- Reuse the connected `app-results-view` and its closed route interface, `focusHeading(signal)` and `whenSettled()`. Compose independently disclosed section details in the existing host, using native buttons and conditional mounting. Apply the shared lifecycle and figure alternatives, with the [comparison-table disclosure exception](../results-presentation.md#comparison-tables).
- Continue to use the current comparison state owner. Offer a common selector for eligible saved runs and accept prior selections and the rest of the valid view preferences for the same project/target/epoch. Specify the exact migration of the group fingerprint and model-oriented sort before review. Resolve selection only after resource states permit a stable default. Keep unavailable runs identifiable with individual reasons. Revalidating a saved selection must preserve intentional selection of fewer than two runs.
- Keep visible, stable numbered run identities even when algorithm names match. Table rows are ordered by declared metric and scope, and columns by model number. Give baseline columns explicit names and use a common baseline only where definition, provenance and value agree. Detailed duration metrics are deferred.
- The Overview owns one persistent `app-comparison-table`. Keep its caption, column headers, selected columns and scroll container mounted. The section button adds or removes detail rows and row groups in the table. Use native `tbody` groups and scoped headers. Keep the Evaluation method row visible and use author-defined row order. Omit the button if the current table has no detail rows. The connected view owns disclosure state and sends the table the visible groups. Reuse this table component in other sections whenever they show metrics across models. A section declares whether its table has additional rows.
- The Overview adds Accuracy, MCC and ROC-AUC to the scores when expanded, followed by Generalisation & Stability with the existing paired train–test balanced-accuracy gap, held-out fold standard deviation and interquartile range. Display availability and reasons from the saved evaluation or existing projections. A One-Shot run has no fold spread. Zero is a valid observation.
- Use the existing saved alignment evidence as a conservative starting point. For a row highlight require known compatible dataset/target, class IDs, scope, aggregation, protocol, provenance and any prediction-score or threshold assumptions for the metric. Suppress highlights for incomplete, incompatible, neutral or tied rows; use visible text for an eligible highlight. Do not rank baselines or the whole model. A warning about mixed evaluation stays adjacent to the overview, with specific reasons where a joint analysis is unavailable.
- Check stored row identities, true labels and class axes for instance agreement. Check matched folds and compatible Cross-Validation protocol for the existing paired ROPE worker call. Pairwise prerequisites apply to the active A/B pair even when the broader selection is mixed. Keep the existing algorithm and equivalence-width contract. The inference worker returns practical-equivalence probabilities; observed fold differences and a posterior distribution are distinct outputs.
- Reuse saved class scores, fold scores and held-out permutation importance, including the existing importance skill gate and each run's availability. Preserve existing meaning of the agreement buckets (number of selected models correct on the same row). A fold standard deviation does not provide a confidence interval. Unpaired, legacy and unavailable inputs do not start joint worker work. Cancel or ignore stale work on collapse or context change.

## Specification changes

- [ ] `specification/results-presentation.md` — reconcile shared requirements with accepted decisions and update the status and index when implementation evidence supports it.
- [ ] `specification/charts.md` and `specification/components/metric-tile.md` — record the adopted results chart structure and the Help links for the implemented tiles.
- [ ] `specification/workflow-steps.md` §4 — describe accepted selection/defaults, comparison semantics, order, notices and Analysis Details; status partial → partial.
- [ ] `specification/components/results-comparison.md` §§2–9 — record closed API changes, data projection, controls, highlights, analysis gating and accessibility; status implemented → implemented after code and docs match.
- [ ] `specification/state-and-storage.md` §5 — record comparison preference migration and selection ownership; status draft → draft.
- [ ] `specification/FUTURE.md` — list shared split/fold configurations and any deferred comparison capabilities once scope is decided.
- [ ] `specification/README.md`, `specification/HUMAN.md` and affected visual references — align status and retire stale styling entries only after the new references supersede them.

## Implementation tasks

### T1 — Resolve run selection and operation eligibility

- **Depends on:** None
- **Risk:** needs care — legacy persistence, alignment and mixed evaluation need separate outcomes.
- **Likely files:** `src/features/results/app-results-view.ts`, `src/features/results/app-results-view.stories.ts`, `src/features/results/app-comparison-controls.ts`, `src/features/results/app-comparison-controls.stories.ts`, `src/features/results/comparison-model.ts`, `src/stores/comparison.store.ts`, `src/types/state.ts`, `tests/comparison-model.test.ts`, `tests/comparison.e2e.ts`, `tests/comparison-controls.e2e.ts`
- **Must not touch:** `src/features/models/training/`, `src/features/results/analysis.worker.ts`, `src/types/model-evaluation.ts`, `vendor/`
- **Implementation:** Adopt the chosen selection contract and specify migration of current preferences. Expose operation-specific availability from saved results and call existing actions and storage paths.
- **Acceptance criteria:**
  - [ ] MCR-01. Initial entry, reload, intentional deselection, eight at capacity, new run and project/target replacement follow the agreed selection rules.
  - [ ] MCR-02. Mixed values have clear context, while each joint operation has its own correct eligibility. Unsupported or stale work cannot populate the view.
  - [ ] MCR-03. Missing or older result data is labelled and keeps existing recovery paths; repeated algorithms remain distinguishable.
- **Verification:** `bun test tests/comparison-model.test.ts`, `bun run test:e2e tests/comparison-controls.e2e.ts`, `bun run test:e2e tests/comparison.e2e.ts`.
- **Progress:** [ ] Not started

### T2 — Present the overview and supporting analyses

- **Depends on:** T1
- **Risk:** needs care — table associations, selection, highlights, pair orientation and visibility affect interpretation.
- **Likely files:** `src/features/results/app-results-view.ts`, `src/features/results/app-results-view.stories.ts`, `src/features/results/app-comparison-table.ts`, `src/features/results/app-comparison-table.stories.ts`, `src/features/results/comparison-model.ts`, `src/styles/results.styles.ts`, `tests/comparison.e2e.ts`, `tests/comparison-rope.e2e.ts`, `tests/a11y.e2e.ts`
- **Must not touch:** `src/features/results/analysis.worker.ts`, `src/features/models/training/`, `vendor/`
- **Implementation:** Reuse the comparison table for aligned and mixed Overview and applicable metric tables elsewhere on the route. Apply the declared rows, groups, column headers, baseline references and state labels. Keep plotted data and text alternatives synchronised. Add only task-authorised Lit API changes and co-located stories.
- **Acceptance criteria:**
  - [ ] MCR-04. Every comparison results section has an h2 title and purpose description. The native table names each run and metric, and displays the same units as numbered results. Compatible unique maxima/minima, ties at displayed precision, absent values, neutral rows and baselines follow Q6.
  - [ ] MCR-05. Aligned and mixed Overview each have one table. Show Details adds the specified rows and Generalisation & Stability group while preserving the original table, headers, column identities and local scroll. Hide Details removes the extra rows and returns focus if needed. Other sections dispose their Details resources normally.
  - [ ] MCR-06. Keyboard, RTL, long labels, forced colours and narrow widths preserve readable values and context; every changed block has a story or coverage in its existing owner.
- **Verification:** `bun run test:e2e tests/comparison.e2e.ts`, `bun run test:e2e tests/comparison-rope.e2e.ts`, `bun run test:e2e tests/a11y.e2e.ts`, `bun test tests/style-tokens.test.ts`, `bun run test:stories`.
- **Progress:** [ ] Not started

### T3 — Sync specification and verify the comparison route

- **Depends on:** T2
- **Risk:** routine
- **Likely files:** `specification/results-presentation.md`, `specification/charts.md`, `specification/components/metric-tile.md`, `specification/workflow-steps.md`, `specification/components/results-comparison.md`, `specification/state-and-storage.md`, `specification/FUTURE.md`, `specification/HUMAN.md`, `specification/README.md`, `specification/visual-design.md`, `tests/visual-parity.e2e.ts`
- **Must not touch:** `specification/mockups/mockups.css`, `vendor/`
- **Implementation:** Update the listed specifications and visual references and verify the accepted paths. Add parity coverage following promotion of the corresponding styling reference.
- **Acceptance criteria:**
  - [ ] MCR-07. The indexed specs agree on selection, persisted settings, summary and details, and operation-specific prerequisites.
  - [ ] MCR-08. Verify comparison selection and table navigation in a real screen reader plus keyboard, 200% zoom, narrow local table scroll and forced colours.
- **Verification:** `bun run check`, `bun run lint`, `bun run build`, `bun run plans:check`, `bun run test:e2e:blocking` and `bun run test:e2e:advisory`.
- **Progress:** [ ] Not started

## Verification and definition of done

- [ ] All task acceptance criteria met.
- [ ] Relevant verification commands from `AGENTS.md` pass with no new failures.
- [ ] Type-check, lint and build checks pass; the staged-file hook and landing gate enforce formatting.
- [ ] Accessibility (WCAG 2.2 AA), privacy and report-contract checks completed.
- [ ] Every item under _Specification changes_ is ticked and the specifications match the implemented code.
- [ ] No unintended changes outside the tasks' likely files.

## Risks and open questions

- **Blocking:** Maintainer decisions remain open.
  - Q3. Confirm the default selection, treatment of new runs at the eight-model limit and stable model-number column order. Confirm that the old model-row sort preference can be dropped on migration.
  - Q6. Should fully comparable rows show a unique best value when every selected run has a value and none ties at displayed precision?
  - Q8. Should the table start collapsed on reload, preserve its expansion during model selection in the same visit and keep the other existing control preferences?
- **Non-blocking:** Align the mixed and aligned preview specimens with the single-table contract and review the table and selection controls for reflow, semantics and contrast before independent plan review. The extra layouts in the mixed specimen are styling references. Detailed durations are tracked in FUTURE.md.

## Escalations

None.

## Review fixes

None.
