# Model comparison results display

**Status:** draft | **Updated:** 2026-12-01T16:47:30Z
**Authors:** Codex (GPT-6) | **Created:** 2026-11-30T21:48:47Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/model-comparison-results-display.md](history/model-comparison-results-display.md)

## Goal

**Current behaviour:** `/results` selects from groups of runs with identical saved evaluation partitions. It presents a model-oriented sortable table, fold scores, class errors, pairwise confusion differences, practical equivalence, instance agreement and importance. Mixed protocols or different held-out sets go in different groups.

**Target behaviour:** Use the same expandable comparison table for aligned and mixed evaluations. The overview keeps headline metrics visible and reveals additional rows and groups in place. Keep the full set of current scores, counts, timings, charts and controls available through Details. Give each operation its own eligibility and explanation.

**Why:** Learners can explore how evaluation context affects what a difference in scores can mean.

## Scope

**In scope**

- Selection of trained classifier runs on the current project, persisted selection and existing analysis controls.
- Score presentation, progressive disclosure and assessment of comparability per metric or joint analysis, including mixed evaluations.
- Representative HTML for compatible and mixed evaluation contexts and unavailable states.

**Out of scope**

- Shared split/fold configuration, regression and clustering, worker-side calculation of new metrics, and unrelated model-training or route changes.
- New duration instrumentation, including split-out fit and inference times, additional timing observations and inference time per sample. See [FUTURE.md](../FUTURE.md#product).
- The [numbered results display](single-model-results-display.md), Phase 6 internals and Phase 7 tuning.

**Constraints and invariants**

- Use saved run identities and acknowledged project context. Keep training, inference, metric and statistical computations upstream. Use the existing evaluation and analysis workers and contracts unless scope explicitly changes.
- Statistical viability is assessed per operation: individual valid values, row-level comparability and joint-data requirements are independent. Treat unknown provenance conservatively.
- Preserve local processing, keyboard operation and WCAG 2.2 AA, contextual help, route focus and existing persisted comparison settings where they still apply. The maintainer deferred correction of the existing mockup text contrast findings until after V1. Record and report them under the repository’s advisory verification policy.

## Required reading

- [Metric Tile](../components/metric-tile.md) — require a Help article for every metric shown as a tile.
- [Results presentation](../results-presentation.md) §§ Results sections, Metrics, and Tables and figures — shared display contract. The open choices in this plan govern its route.
- `specification/workflow-steps.md` §4 and `specification/components/results-comparison.md` §§2–9 — routes, contracts and current comparison behaviour.
- `specification/COMPONENTS.md` §§3–10, `specification/charts.md` §§3–7 and `specification/visual-design.md` §§1, 4 and 6 — closed APIs, styles and accessibility.
- `specification/state-and-storage.md` §5 — current project ownership, settings and hydration.

## Codebase context

- **Relevant specifications:** `specification/components/results-comparison.md` covers the current fingerprint grouping, elements and preferences. The supplied `results-specification` package proposes a different selector and comparison rules. Their shared display rules are in [Results presentation](../results-presentation.md).
- **Relevant implementation:** `src/features/results/app-results-view.ts:893–1178` composes the route. `src/features/results/comparison-model.ts:48–93` validates aligned cohorts, and `:103–153` projects pooled metrics. `src/stores/comparison.store.ts:28–137,205–248` handles selection and paired ROPE requests. `src/features/results/app-comparison-controls.ts:64–140` renders selector controls. `src/types/state.ts:362–389` defines existing persisted comparison settings.
- **Table migration:** `app-comparison-table.ts:71–159` currently renders model rows, metric columns and header sort controls. `comparison-model.ts:130–170` supplies the metric values and the current sort projection. `comparison-preferences.ts:94–98` validates the persisted sort. Reuse the comparison projections and formatters when revising the table's closed API to group rows by metric and take model columns.
- **Tests and commands:** `tests/comparison-model.test.ts`, `tests/comparison.e2e.ts`, `tests/comparison-controls.e2e.ts`, `tests/comparison-rope.e2e.ts` and existing comparison stories cover alignment, reload, pairing, limits and resource handling. Baseline unit run is recorded in the handoff.
- **Web guidance:** `responsive-table`, `html`, `accessibility` support native row/column headers, an accessible scroll region for wide tables, and labelled native selection controls.
- **Visual review:** Run `bun run storybook` and open **Results → Compare Results review**. Review Aligned, Mixed Protocols and Comparison States in the [review stories](../../src/features/results/app-compare-results-review.stories.ts). They compose the production sidebar and shared styles with the [aligned](../mockups/04-1_results-comparison-aligned.html), [mixed](../mockups/04-2_results-comparison-mixed.html) and [states](../mockups/04-3_results-comparison-states.html) design fixtures. Use Storybook for design feedback and interaction checks. The existing **Results → Compare results** stories cover the current application. Promotion and parity of implemented references continue to follow [Visual design](../visual-design.md). The existing text contrast findings are tracked in the human queue for after V1.
- **Domain skills:** `lit-component-implementer` for T1–T3.
- **Data evidence:** `src/types/model-evaluation.ts:5–32,74` defines the persisted MCC and ROC-AUC availability and ranking source. `evaluation-mapper.ts:56–72,231–265,289–294` maps the upstream report and partitions. `comparison-model.ts:130–155,174–207` supplies the scores, gap, spread and baselines. Reuse these existing projections and `fold-statistics.ts:13–40` without changing the saved evaluation or worker contracts. The scout verified the public declarations and prose in the pinned `vendor/web-ml/web-ml-0.3.0.tgz` (`training/classifier-evaluation.d.ts`, `metrics/types.d.ts`, `metrics/model-comparison.d.ts` and `specification/public-api/metrics.md`).

## Technical decisions

| Decision              | Chosen approach and rationale                                                                                                                                                                                                                                                        | Rejected alternative / trade-off                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Q1. Scope             | Keep this plan focused on comparison. The numbered results display, Phase 6 internals and Phase 7 tuning have separate owners.                                                                                                                                                       | Combining those phases would reopen their scopes and dependencies.                                                                    |
| Q2. Mixed evaluation  | Use the same expandable table for aligned and mixed runs. Show compatible operations only when their input evidence is present. Keep valid individual scores and the context warning in mixed comparisons.                                                                           | Separate layouts would change how learners find the same metrics.                                                                     |
| Q3. Default and limit | Select the first eight eligible models by model number. Preserve saved choices, auto-select newly eligible model numbers when space is available, and order model columns by number. Retire the model-row sort.                                                                      | Displace a selected run, require manual selection of all new runs, or carry over the previous model-row sorting as column reordering. |
| Q4. Headline          | Keep Evaluation method, Balanced accuracy and Macro-F1 visible. Preserve the existing comparison sources: held-out test-split scores for One-Shot and pooled held-out scores for Cross-Validation. The numbered results headline has its own decision.                               | A fold mean would change the comparison's existing measure.                                                                           |
| Q6. Highlights        | Always show the Best-value marks legend with the Overview table. Mark only a unique best value in a complete, fully comparable row with a preference direction. Leave ties at displayed precision, mixed or incompatible rows, and incomplete rows unmarked.                         | Omit highlights in all contexts.                                                                                                      |
| Q7. Existing outputs  | Preserve every existing result. Add Accuracy, MCC, ROC-AUC, average precision, Probability Quality, Classification Counts, and Generalisation & Stability in Overview Details. Retain saved timing in Fold Scores Details. Keep the existing standalone analyses and their evidence. | New timing measurements need an upstream contract.                                                                                    |
| Q8. Disclosure state  | Start collapsed on route entry and reload. Keep expansion when selection changes during the mounted visit and retain applicable saved control preferences.                                                                                                                           | Save the overview's expanded state across reload.                                                                                     |

### Interfaces and behaviour

- Adopt the page-level section markup, metric presentation and preview rules in [Results presentation](../results-presentation.md). Apply its figure, axis, sizing and data-table rules. For each tile, use the [Metric Tile](../components/metric-tile.md) contract and verify its article is available through the Help route.
- Keep comparison UI messages in the `app-results-view.ts` dictionary with the existing application localisation and shared term definitions. Reuse the connected `app-results-view` and its closed route interface, `focusHeading(signal)` and `whenSettled()`. Compose independently disclosed section details in the existing host, using native buttons and conditional mounting. Apply the shared lifecycle and figure alternatives, with the [comparison-table disclosure exception](../results-presentation.md#comparison-tables).
- Keep visible, stable numbered run identities even when algorithm names match. Table rows are ordered by declared metric and scope, and columns by model number. Give baseline columns explicit names and use a common baseline only where definition, provenance and value agree. Use the existing saved duration observations and defer new measurements.
- The Overview owns one persistent `app-comparison-table`. Keep its caption, column headers, selected columns and scroll container mounted. The section button adds or removes detail rows and row groups in the table. Use native `tbody` groups and scoped headers. Keep the Evaluation method row visible and use author-defined row order. Omit the button if the current table has no detail rows. The connected view owns disclosure state and sends the table the visible groups. Reuse this table component in other sections whenever they show metrics across models. A section declares whether its table has additional rows.
- Overview Details adds the complete score set and supporting groups listed below. Generalisation & Stability uses the existing paired train–test balanced-accuracy gap, held-out fold standard deviation and interquartile range. Display availability and reasons from the saved evaluation or existing projections. One-Shot contributes its signed training minus test gap and has no fold spread. Cross-Validation uses the existing mean paired gap and the sample standard deviation and interquartile range of held-out fold balanced accuracies. Zero is a valid observation.
- Use the existing saved alignment evidence as a conservative starting point. For a row highlight require at least two selected models with known compatible dataset/target, class IDs, scope, aggregation, protocol and aligned saved partitions. ROC-AUC also requires compatible known score provenance. For the headline and additional classification and ranking scores, higher is preferred. Probability Quality and Classification Counts remain descriptive in the draft. Evaluation method, gap, spread and duration are descriptive. Compare unrounded values, then suppress the mark if another model displays the same winning value at the shared display precision. Use visible “Best” text in the cell with the style, and keep the legend visible even when no cells qualify. Exclude baselines from ranking. A warning about mixed evaluation stays adjacent to the overview. A section whose analysis is unavailable shows a visible alert notification with the operation-specific reason and keeps Show Details disabled. Leave controls for choosing another eligible pair available.
- Check stored row identities, true labels and class axes for instance agreement. Check matched folds and compatible Cross-Validation protocol for the existing paired ROPE worker call. Pairwise prerequisites apply to the active A/B pair even when the broader selection is mixed. Keep the existing algorithm and equivalence-width contract. The inference worker returns practical-equivalence probabilities; observed fold differences and a posterior distribution are distinct outputs.
- Reuse saved class scores, fold scores and held-out permutation importance, including the existing importance skill gate and each run's availability. Preserve existing meaning of the agreement buckets (number of selected models correct on the same row). A fold standard deviation does not provide a confidence interval. Unpaired, legacy and unavailable inputs do not start joint worker work. Cancel or ignore stale work on collapse or context change.

#### Selection and migration

- Keep `ComparisonOwner {datasetId, target, epoch}` and the existing owner-guarded `setComparisonUi`, persisted v1 record and merge rules. Replace `fingerprint` and `sort` in the canonical `ComparisonUi` with `seenModelNums: number[] | null`, where `null` means initial selection is pending. Keep `selected`, ordered `pairA/pairB`, `ropeWidth`, `classFilter` and the importance preferences. Keep selected numbers unique, increasing and capped at eight. The seen list is unique and increasing with no eight-item cap.
- Keep the comparison candidate list in increasing model-number order. Candidate models must be trained classifiers in the current owner context. Enable selection for a saved evaluation that is usable for individual comparison. Keep legacy, missing and error states visible with the current reason and recovery action. Wait for the current candidate resources to resolve to ready or a terminal state before initialisation or adding a batch of new numbers. Async results from obsolete owners must have no effect.
- For an owned legacy record with a valid saved group fingerprint or a non-empty saved selection, keep the exact saved selection after existing number validation, including zero and one. Seed the seen list from all trained classifier numbers in the owner context at migration, including loading and unavailable results, to preserve older deselections. Keep the legacy group and sort fields readable during migration and omit them on the next preference write. An unowned record, or an untouched legacy record with null group and no saved selection, initialises from the first eight eligible numbers. Leave initialisation pending when there are no eligible numbers. Preserve valid non-selection preferences independently.
- For a subsequent eligible model number absent from the seen list, add it if there is room, in increasing order for simultaneous arrivals. Record all numbers in that batch as seen, including those that arrive at capacity. A deliberate deselection leaves the slot open for a later new model. A replacement training attempt at the same model number inherits its saved selection or deselection. The run identity still guards results and asynchronous diagnostics against stale work. Model deletion prunes that number and any invalid pair; project/target replacement or epoch advance clears the complete owned choice.
- Reconcile in the store and invoke initialisation/reconciliation from a connected lifecycle or subscription after resource state settles. Perform it idempotently and preserve an intentionally empty selection, including across reload. Use `selectComparisonModels(owner, selected)` for the user action. Keep selected preferences during load or retry; exclude unavailable runs from current analyses. Keep a valid saved ordered pair. When a saved pair is absent or invalid, use the first two currently usable selected model numbers; with fewer than two, show the existing selection guidance.

#### Closed Lit interfaces

- **Connected `app-results-view`** (`app-results-view.ts`): keep its two public methods and default properties contract. Privately own the Overview expanded flag. Clear it on owner change or route remount. Resolve all labels, formatters, row groups and availability from the store projections. Preserve chart, pair and recovery APIs. Disable or explain each unavailable operation at its section; use existing alignment and worker gates.
- **Presentational `app-comparison-controls`** (`app-comparison-controls.ts`): remove `groups`, `fingerprint` and `app-comparison-group-change`. Keep property-only `models` and `selected` (defaults `[]`) and `labels` (empty-string defaults). Export `ComparisonControlModelOption extends ModelOptionView` for `models`, with optional `unavailableReason?: string`. Keep the shared `ModelOptionView` for the pair picker. The selector disables an option carrying an unavailable reason and shows the reason as text. `ComparisonControlsLabels` retains `models` and `limit` and drops `group`. Keep the bubbling, composed `app-comparison-selection-change` event with `{ selected: number[] }` for owner updates in the host. Use the numbered checkbox cards in a named fieldset. Keep eligible checkboxes operable at the limit. A selection over eight stays visible locally. Show a `.notification.notification-error` while the count exceeds eight, associate it with the fieldset and announce it once on entry to the invalid state. Leave the last valid selection and its analyses in place. Publish a selection change only when the count returns to eight or fewer and clear the message then. Reset a transient invalid choice on owner change or route remount. Keep focus on the checkbox just changed.
- **Presentational `app-comparison-table`** (`app-comparison-table.ts`): replace the old rows, columns, baselines, sort and labels props and retire `app-comparison-sort-change`. The only props are property-only `columns: readonly ComparisonTableColumn[] = []`, `groups: readonly ComparisonTableGroup[] = []`, and `caption: string = ''`. It owns no strings, sorting, disclosure or store bindings. All props are unreflected. No slots, CSS parts, custom CSS properties, public methods or table events.
  - Export `ComparisonTableColumn { id: string; label: string; featureCountLabel?: string; swatch?: { num: number; color: ModelColor } }`. Use stable `model:<num>` and `baseline:<kind>` keys. Model headers include a numbered swatch, resolved name and localised feature count when available. Baselines follow the model columns. Leave the leading header cell visually blank and give it an accessible Measure label. Cap the measure column at 20 rem and each model or baseline column at 15 rem, with wrapping and local scrolling. Centre unavailable notes at 0.75 rem.
  - Export `ComparisonTableGroup { id: string; heading: string | null; rows: readonly ComparisonMetricRow[] }` and `ComparisonMetricRow { id: string; label: string; cells: Readonly<Record<string, ComparisonMetricCell>> }`. Export `ComparisonMetricCell { text: string; kind: 'text' | 'number' | 'unavailable'; mark?: string }`. The host supplies one cell per declared column, translated unavailability in `text`, and the translated mark only when eligible. Keep raw values in the projection. Render numeric text and the visible mark together.
  - Use stable group/row/column keys to patch the table as selection and details change. Render each group as one `tbody`, with a scoped group heading when named. A caption labels the scroll region, native headers associate cell values, and the focusable scroll region has visible focus. The host button controls the mounted table element via its stable component ID and names the section. Detail-only rows are passed to the same groups prop when expanded, along with the additional named group. These drafts are styling references pending promotion, so reuse shared table, control and notification styling under visual-design §1.1. Only the recorded existing contrast findings carry into the post-V1 follow-up.

#### Overview table projection

- Use the existing pooled test accuracy, balanced accuracy, macro-F1, MCC and ROC-AUC projection. Keep the current comparison and numbered-result formatting consistent. Store gaps and spreads as proportions in the projection and present them in percentage points, with the shared signed format for the gap. Use the existing unavailable reasons.
- Keep the most-frequent and stratified baseline projections in the table when every selected model has aligned provenance and the corresponding saved baseline reports agree. Label them separately after the model columns. Put available baseline observations in matching rows and use named reasons for other cells. Keep the baseline mismatch explanation. The majority-class reference predicts the most common training class for every row. The random-by-class-share reference draws classes according to their training proportions. Reuse stored matching held-out reference reports. Preserve the existing baseline policy for classification and probability scores.
- The Overview Summary keeps only the Evaluation method, Balanced accuracy and Macro-F1 rows, the Best-value marks legend and relevant context notice. The collapsed table keeps its native caption visually hidden and retains all applicable column headings. The caption also names the scroll region. Its Details reveals these rows in the same table:

| Heading                    | Additional rows and rules                                                                                                                                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classification Performance | Accuracy and MCC under the same heading as the headline scores. Use the existing pooled held-out definitions.                                                                                                                            |
| Ranking Performance        | ROC-AUC and average precision. Keep saved ranking-score availability and reasons independent of probability availability.                                                                                                                |
| Probability Quality        | Log loss, Brier score and expected calibration error (ECE). Use a separate `tbody` with `.cell-subheading` on its row-group header. Keep finite zero and named unavailable states. Interpret ECE with the stored calibration convention. |
| Classification Counts      | Held-out errors, and false positives and false negatives for binary outcomes. Preserve the saved positive-class mapping.                                                                                                                 |
| Generalisation & Stability | Signed train–test balanced-accuracy gap and held-out fold standard deviation and interquartile range. Use percentage points.                                                                                                             |

- Keep saved timing together in Fold Scores Details under **Durations**. Show the existing aggregate duration per model with its saved definition, fit time for One-Shot and fit and scoring time across folds for Cross-Validation. Keep observed per-fold durations in the fold data alternative. A One-Shot model still shows its fit time when no fold series applies. These values are descriptive across protocols.

- Use the shared table for direct model-column metric tables in the comparison Fold Scores, Class Errors and Feature Importance Details. Preserve the charts' own semantic alternatives for existing consumers outside the comparison route, and reuse the same projected data for chart and table.
  - Add the property-only, unreflected boolean `comparisonTable = false` to the shared `app-fold-strip`. The comparison view sets it to true to render the shared table in place of its existing data disclosure. The comparison-only `app-class-error-bars` and `app-importance-comparison` render the shared table directly in place of their chart data disclosures. Keep their existing public methods, properties and events. Extend the supplied label contracts with `tableRowHeading: string` (empty-string default), populated by the host as Fold, Actual class or Feature and statistic, respectively. Reuse each chart's existing table caption or visible data label for the shared table.
  - Fold Scores uses fold number rows and existing summary rows, with models sorted by number and the current baseline where available. Rows retain held-out fold balanced accuracy, mean and sample SD, existing saved per-fold durations and available references. Keep the existing model-as-series dots, mean ± sample SD and labelled baseline marks. Models without folds have an unavailable reason.
  - Class Errors uses class rows in saved class order. Label groups with the existing error-rate and error-count labels and preserve the per-class support in the translated row label where available. Keep the existing per-class error-rate bars and error counts. Preserve each label, support and reason when a class cannot be interpreted. For mixed scopes, label the held-out basis per run and keep valid individual results.
  - Feature Importance keeps the signed dot plot, zero line, negative band, connectors, whiskers and existing feature ordering, availability, ranks, optional shares, mean drops, variation or shuffle noise, hurt status and notes. Group by feature with its metrics as rows; use each model's aligned cell in `ImportanceComparisonView.rows`. Use existing formatters and note logic. The table keeps all features when the plot is truncated. For mixed protocols, build a separate importance view per protocol from the selected eligible models using the same display controls. Render that protocol’s result and existing availability states separately within Feature Importance to preserve the meaning of its labels, quality gate and variation. A mixed set stays descriptive and uses no between-protocol disagreement indicator.
- **Pairwise Comparison:** Keep named Model A and Model B native selects and Swap in the Summary, in a `fieldset` with the legend **Models to compare**. Use the shared `.results-control-group` styling for this fieldset and Feature importance display, with stacked labels, responsive fields, and native controls. Keep labels above selects, distinct A/B identities, tab order, stable focus and the polite committed-order announcement. Details keeps the signed A minus B confusion matrix, its largest off-diagonal difference takeaway, the existing large-class filter and the applicable availability reason. The preview places descriptive balanced-accuracy and Macro-F1 differences above the matrix when their comparison context supports them.
- **Practical Equivalence:** Keep the existing equivalence-width input, three-part probability bar, frequency framing and loading, failure, retry and unavailable states in Details. Use the existing probability contract, units and rounding. Preserve the independent A/B analysis eligibility when other selected runs are mixed.
- **Instance Agreement:** Keep the correctness-count histogram and count/share table in Details and the hard-case takeaway about rows no selected model got right in the Summary. Use the declared set of aligned runs.
- The existing signed matrix, instance-agreement buckets and single-run fold data retain their semantic table layouts. The single-table disclosure exception applies only to Overview.

The white–teal–blue magnitude palette is for the [single-model confusion matrix](single-model-results-display.md#confusion-matrix). Pairwise confusion differences keep the signed diverging scale around zero. Any future comparison of individual heatmaps uses the single-model orientation, supported contexts and scale rules.

Contextual metric definitions and chart interpretation belong to [Comprehensive Help Documentation](comprehensive-help-documentation.md) and its corpus. The preview glossary is removed. Preserve access to current definitions until replacement Help entries are published and linked.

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
- **Likely files:** `src/features/results/app-results-view.ts`, `src/features/results/app-results-view.stories.ts`, `src/features/results/app-comparison-controls.ts`, `src/features/results/app-comparison-controls.stories.ts`, `src/features/results/comparison-model.ts`, `src/stores/comparison.store.ts`, `src/stores/comparison-preferences.ts`, `src/stores/app.store.ts`, `src/stores/persister.ts`, `src/types/state.ts`, `tests/state-and-storage.test.ts`, `tests/comparison-model.test.ts`, `tests/comparison.e2e.ts`, `tests/comparison-controls.e2e.ts`
- **Must not touch:** `src/features/models/training/`, `src/features/results/analysis.worker.ts`, `src/types/model-evaluation.ts`, `vendor/`
- **Implementation:** Implement the owned selection contract and legacy preference migration above. Expose operation-specific availability from saved results and call existing actions and storage paths.
- **Acceptance criteria:**
  - [ ] MCR-01. Initial entry, legacy empty and partial selections, reload, intentional deselection, new runs below and at capacity, a same-model retrain, deletion and owner replacement follow the agreed selection rules.
  - [ ] MCR-02. Mixed values have clear context, while each joint operation has its own correct eligibility. Unsupported or stale work cannot populate the view.
  - [ ] MCR-03. Missing or older result data is labelled and keeps existing recovery paths; repeated algorithms remain distinguishable.
- **Verification:** `bun test tests/comparison-model.test.ts`, `bun test tests/state-and-storage.test.ts`, `bun run test:stories`, `bun run test:e2e tests/comparison-controls.e2e.ts`, `bun run test:e2e tests/comparison.e2e.ts`.
- **Progress:** [ ] Not started

### T2 — Present the overview and supporting analyses

- **Depends on:** T1
- **Risk:** needs care — table associations, selection, highlights, pair orientation and visibility affect interpretation.
- **Likely files:** `src/features/results/app-results-view.ts`, `src/features/results/app-results-view.stories.ts`, `src/features/results/app-comparison-table.ts`, `src/features/results/app-comparison-table.stories.ts`, `src/features/results/app-fold-strip.ts`, `src/features/results/app-fold-strip.stories.ts`, `src/features/results/app-class-error-bars.ts`, `src/features/results/app-class-error-bars.stories.ts`, `src/features/results/app-importance-comparison.ts`, `src/features/results/app-importance-comparison.stories.ts`, `src/features/results/comparison-model.ts`, `src/styles/results.styles.ts`, `tests/comparison.e2e.ts`, `tests/comparison-rope.e2e.ts`, `tests/a11y.e2e.ts`
- **Must not touch:** `src/features/results/analysis.worker.ts`, `src/features/models/training/`, `vendor/`
- **Implementation:** Reuse the comparison table for aligned and mixed Overview and applicable metric tables elsewhere on the route. Apply the declared rows, groups, column headers, baseline references and state labels. Keep plotted data and text alternatives synchronised. Add only task-authorised Lit API changes and co-located stories.
- **Acceptance criteria:**
  - [ ] MCR-04. Every comparison results section has an h2 title and purpose description. The native table names each run and metric, and displays the same units as numbered results. The visible Best-value marks legend, a unique winner, ties at displayed precision, incomplete or incompatible rows, descriptive rows and baselines follow Q6.
  - [ ] MCR-05. Aligned and mixed Overview each have one table. Show Details adds the supplementary score rows and named metric groups while preserving the original table, headers, column identities and local scroll. Hide Details removes the extra rows and returns focus if needed. Other sections dispose their Details resources normally.
  - [ ] MCR-06. Keyboard, RTL, long labels, forced colours and narrow widths preserve readable values and context; supporting Details tables match their charts. Every existing result and control has an available or named unavailable presentation, including old Overview measures, both baselines and saved timing. The eighth, ninth and tenth checkbox selections exercise the error threshold and recovery without truncating the saved selection. Cover each changed block in co-located stories, including aligned and mixed, unavailable values, ties, long labels and RTL.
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
- [ ] Accessibility, privacy and report-contract checks completed. Report the existing deferred contrast findings and verify all other applicable WCAG 2.2 AA criteria.
- [ ] Every item under _Specification changes_ is ticked and the specifications match the implemented code.
- [ ] No unintended changes outside the tasks' likely files.

## Risks and open questions

- **Blocking:** Review the proposed advanced metric group order and the placement of retained chart controls in the expanded specimens. The Overview preserves all existing measures and the existing cohort and availability rules.
- **Non-blocking:** The comparison specimens are draft styling references. Their dataset sizes and values are illustrative and the model selectors represent a prior saved choice. Confirm styling and record the parity reference when promoted. Address the existing text contrast findings after V1, as agreed by the maintainer. Detailed durations remain in FUTURE.md.

## Escalations

None.

## Review fixes

None.
