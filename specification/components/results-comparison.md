# Spec for Results Comparison

**Status:** implemented · Tier: **Connected route** (`app-results-view`) composing presentational elements

## 1. Summary and responsibility

Compare Results at `/results` displays saved classifier evaluations for the current dataset and target. The connected route reads owned selections, result resources and practical-equivalence state. It supplies localised chart and table projections to the [presentational components](results-comparison-t1.md). See [Workflow steps](../workflow-steps.md#4-compare-results) for learner-facing placement.

## 2. Decision and rationale

Use the same model-column Overview for aligned and mixed evaluations. Each run contributes its own held-out values. A joint analysis runs only when its required evidence is available. The [state contract](../state-and-storage.md#5-ui-state-persistence-rule) defines the eight-model limit, defaults and migration from the old group selector.

## 3. Public API (closed)

`app-results-view` has no public properties, attributes, events, slots, parts or custom CSS properties. Its public methods are `focusHeading(signal: AbortSignal): Promise<void>` and `whenSettled(): Promise<void>`. Heading focus waits only for the view to render and honours cancellation. Settlement waits for the selected run resources, eligible initial paired analysis and currently mounted charts. It releases when the view is superseded or disconnected.

The [component contracts](results-comparison-t1.md#3-public-api-closed) specify the selector, grouped metric table and pair picker. Charts use the existing typed values, formatters and label objects.

| Element                     | Property-only inputs beyond shared `presentation`, `labels` and caption                                                          | Events and public methods                                                                                                                                          |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app-fold-strip`            | `series = []`, `baselines = []`, `caption = null`, `formatPercent`                                                               | `whenSettled()`                                                                                                                                                    |
| `app-class-error-bars`      | `rows = []`, `caption = null`, `formatPercent`, `formatCount`                                                                    | `whenSettled()`                                                                                                                                                    |
| `app-confusion-delta`       | `delta = null`, `classFilter = null`, `formatSignedCount`, `labels`                                                              | `app-confusion-delta-filter-change` with `{ classFilter }`                                                                                                         |
| `app-rope-bar`              | `result = null`, `ropeWidth = 0.01`, `status = 'idle'`, `caption = null`, `formatPercent`, `modelA`, `modelB`                    | `app-rope-width-change` with `{ ropeWidth }`, `app-rope-retry` with `{}`, `whenSettled()`                                                                          |
| `app-instance-agreement`    | `counts = null`, `caption = null`, `formatCount`, `formatPercent`                                                                | `whenSettled()`                                                                                                                                                    |
| `app-importance-comparison` | `view = null`, `sort = 'average'`, `share = false`, `showAll = false`, `formatDrop`, `formatSpread`, `formatShare`, `formatRank` | `app-importance-sort-change` with `{ sort }`, `app-importance-share-change` with `{ share }`, `app-importance-show-all-change` with `{ showAll }`, `whenSettled()` |

The five plot components accept unreflected `presentation: 'default' | 'comparison-summary' = 'default'`. The route uses `comparison-summary` and owns the controls and evidence tables. The default retains component-owned controls and data disclosures for its other consumers. The confusion delta is a native matrix table. Exact input types, events and default labels are declared beside each element.

## 4. Usage and states

With fewer than two trained models, show the Models link. While run resources settle, explain loading, legacy, missing and error states with the applicable recovery action. A selected run whose saved result becomes unavailable keeps its preference and Overview column with a reason. A single usable selected model can show individual evidence; joint work requires at least two usable runs. Help presents the metric definitions and abbreviations.

All sections start collapsed on a fresh route visit. Opening one section preserves the others. Selection changes retain expansion for the mounted owner. Overview keeps one native table and changes its row groups. The other Details panels mount and release their controls, charts and tables on disclosure.

| Operation             | Input requirements                                                                                                                                                                                                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Individual scores     | Use held-out One-Shot test values and pooled held-out Cross-Validation values. Keep valid values and a mixed-evaluation notice when protocols or partitions differ.                                                                                                                                                   |
| Best-value mark       | At least two selected models with complete finite values, matching owner, class axis, protocol, ordered held-out rows and labels, matching partitions and fingerprint. ROC-AUC also requires compatible known score provenance. Mark only a unique winner at displayed precision for a classification or ranking row. |
| Fold Scores           | Plot each usable run with a complete series of finite outer-fold Cross-Validation scores. Plots can use matching reference marks where available. Saved aggregate timings remain available in Details, including One-Shot fit time when no fold series applies.                                                       |
| Class Errors          | Use each selected evaluation with held-out support. Align available classes by their saved labels and keep each run’s held-out basis visible for mixed evaluations.                                                                                                                                                   |
| Pairwise Comparison   | The ordered A/B pair must align on owner, class axis, held-out rows and labels, protocol kind, and partition membership and sample counts. The signed difference is A minus B. Keep the picker available to choose another pair.                                                                                      |
| Practical Equivalence | Use the active pair’s matching Cross-Validation folds, complete finite scores, compatible protocol and matching fingerprint. Request the existing worker posterior for the ordered pair and committed width. Cancel or ignore obsolete requests. Closing Details keeps the mounted Summary and analysis.              |
| Instance Agreement    | Match class axes, held-out row identities and truth across the usable selected runs. Fold assignment can differ. The Summary and Details use the same correctness buckets, including zero and all models correct.                                                                                                     |
| Feature Importance    | Use the saved held-out permutations and the existing above-baseline skill gate. Show per-run unavailability. Separate One-Shot and Cross-Validation cohorts. Mixed cohorts use Average in place of a saved Disagreement choice while preserving that preference.                                                      |

## 5. Visual specification

Use the Summary and Details placement in [Workflow steps](../workflow-steps.md#4-compare-results), the [grouped table contract](results-comparison-t1.md) and [Chart design](../charts.md). The same model number, label and swatch identify a run across the model picker, table and charts. Highlight eligible cells with green-600 and weight 500. Instance Agreement Summary uses a linked Metric Tile, including when evidence is unavailable.

The Aligned, Mixed Protocols and Comparison States HTML documents are draft references. Formal comparison parity follows their promotion. [Visual design](../visual-design.md#11-draft-mockups)

The page header includes **Comparing models** as an inline Help link. Its light tooltip previews the guide. The routed Help modal preserves the selected models and comparison preferences, and focus returns to the link on dismissal.

## 6. Accessibility

Keep native labelled checkboxes, select fields and buttons. A local count above eight leaves the previous analysis applied. Announce entry to the error state and explain the limit next to the fieldset. Swap retains focus and announces the committed order. Unavailable sections show a reason alongside the disabled Details control. Each evidence table has scoped headings and local keyboard scrolling where needed. Full precision and units are available through the shared [Tooltip](tooltip.md) on hover, focus and touch. Preserve the native headers and rounded values. Keep the best-value description separate from the exact observation.

Summary plots have accessible names and evidence descriptions. Put their data tables directly in Details. Retain focus indicators, model identity and signs in forced colours. Deferred contrast work is recorded in the [maintainer queue](../HUMAN.md).

## 7. Internationalisation

Use the route dictionary and shared formatter. Keep percentages, percentage points, seconds, row counts and dimensionless values distinct. The practical-equivalence width displays 0.1–10 percentage points in 0.1-point steps and is stored as a fraction (0.001–0.1, default 0.01). Keep the full label and exact unit in each numeric tooltip. `RESULT_TERM_COPY` remains the terminology inventory for Help.

## 8. Acceptance criteria

`MCR-04`–`MCR-10` cover connected selection and migration, the persistent Overview, plot and table evidence, and route accessibility. `MCR-C14` and `MCR-C15` cover the exact-value interactions. The Iris and Penguins journeys exercise a real trained pair with Cross-Validation and One-Shot respectively. The comparison, controls, ROPE, chart accessibility and axe suites cover the supported states and applications of these contracts.

RF-COMPARE-1–2 and RF-HELP-1 verify the production tile, unavailable state, Help navigation and focus return without an inline glossary. Production-route width and reflow tests retain table and keyboard access.

## 9. Stories

**Results → Compare Results review** contains the styled Aligned, Mixed Protocols and Comparison States fixtures. **Results → Compare results** exercises the connected component with seeded saved evaluations, including pending and unavailable runs, mixed protocols, long labels and RTL. [Review canvases](../../src/features/results/app-compare-results-review.stories.ts) · [Connected stories](../../src/features/results/app-results-view.stories.ts)

## 10. Files

`app-results-view.ts` owns the route. `comparison-model.ts`, `comparison-tables.ts` and `importance-comparison-view-model.ts` project the evidence. `comparison.store.ts`, `comparison-preferences.ts` and the existing persister own run selection and saved options. The existing analysis worker computes the paired posterior through the installed training library.

## 11. Non-goals

Shared fold configuration, new timing measurements, model training and statistical computations stay outside this route. See [Future work](../FUTURE.md#product).

## 12. Open questions

The [maintainer queue](../HUMAN.md) tracks draft promotion and the deferred contrast checks.
