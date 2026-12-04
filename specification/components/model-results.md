# Spec for Model Results

**Status:** implemented · Tier: **Connected component** (`app-model-results`) composing presentational components on the numbered route

## 1. Summary and responsibility

The builder owns the focusable route heading and numbered model swatch. The connected `app-model-results` reads the saved run from `$modelResults`, owns Training Details, Overview and the section buttons, and composes the fold, confusion, class, threshold, calibration and importance elements. The training library provides evaluation observations. See [Workflow steps](../workflow-steps.md#6-single-model-results), [Results presentation](../results-presentation.md) and [Machine Learning Orchestrator](../machine-learning-orchestrator.md#stored-evaluation).

## 2. Decision and rationale

- The host uses the saved held-out test report on One-Shot and the pooled held-out report on Cross-Validation. Fold summaries and paired warnings use the saved partitions. Label those scopes separately.
- The host builds localised labels and exact-value tooltip content. Components receive preformatted observations and the necessary formatters. Default component modes retain their existing chart-owned disclosures.
- Four chart elements draw through the shared `PlotController`. The binary flow uses HTML proportional segments with explicit outcome labels and counts.

## 3. Public API (closed)

| Element                     | Properties (property-only unless stated)                                                                                                                                                      | Events (bubble and cross shadow boundaries)                                                        |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `app-model-results`         | `modelNum` (reflected `model-num`), `headingLevel: 2 \| 3` (default `3`), `modelDescriptionError: string` (default empty), method `whenSettled()`                                             | `app-model-description-open` with `{ modelId, name }`, neither bubbling nor composed               |
| `app-results-summary`       | `summary`, `moreOpen`, `labels`. Default presentation remains available to other callers and stories.                                                                                         | `app-results-more-toggle` with `{ open }`                                                          |
| `app-fold-strip`            | `series`, `baselines`, `caption`, `formatPercent`, `labels`, `presentation`, method `whenSettled()`. Numbered Summary selects `single-model-summary` and supplies one `FoldSeries`.           | None                                                                                               |
| `app-class-metrics-table`   | `rows`, `labels`. The numbered host supplies exact observations in `labels.exactValue`.                                                                                                       | None                                                                                               |
| `app-confusion-matrix`      | `matrix`, `classFilter`, `labels`. Numbered renders require both `matrix.numbered` and `labels.numbered`.                                                                                     | `app-confusion-filter-change` with `{ classFilter }`                                               |
| `app-confusion-flowchart`   | `flow`, `caption`, `labels`. The numbered host uses `labels.rowHeading` and `labels.outcome` to include counts with exact-value tooltips.                                                     | None                                                                                               |
| `app-classee-strips`        | `strips`, `caption`, `formatCount`, `labels`, `tablePresentation: 'disclosure' \| 'inline'` (default `'disclosure'`), method `whenSettled()`. The numbered host supplies `labels.exactCount`. | None                                                                                               |
| `app-threshold-explorer`    | `explorer`, `thresholdIndex`, `caption`, `formatPercent`, `formatCount`, `labels`, `presentation: 'default' \| 'summary' \| 'details'` (default `'default'`), method `whenSettled()`          | `app-threshold-change` with `{ index }`, at most once per frame. Only Details emits in split mode. |
| `app-reliability-diagram`   | `calibration`, `caption`, `formatPercent`, `formatCount`, `labels`, `tablePresentation: 'disclosure' \| 'inline'` (default `'disclosure'`), method `whenSettled()`                            | None                                                                                               |
| `app-importance-comparison` | Shared importance projection, formats and labels; method `whenSettled()`. Numbered Summary shows up to five features and Details provides all evidence.                                       | None                                                                                               |

There are no slots, CSS parts or CSS properties. The element sources define the typed label interfaces. View models and builders live in `src/features/results/results-view-model.ts`. The chart elements resolve `whenSettled()` after the current chart has drawn or can be abandoned. The host resolves after the saved result reaches a terminal state and its currently mounted charts draw. It also resolves when there is no active run, the current run is superseded or the host disconnects. The builder awaits the host.

## 4. Usage

The builder renders one `h1.model-results[tabindex="-1"]` with the large numbered swatch, model name and Results suffix, then sets `.headingLevel=${2}` on the host. A trained numbered deep link and the wizard's **View Results** action render the same page. The host handles loading, legacy, lost, read error, untrained and ready states. Legacy results can display Training Details alongside the message when metadata is available.

The ready host places native Training Details ahead of the independent result sections. Datasheet and Model Description are buttons. Dataset Preview is a native link for matching sample datasets and uploads. The builder resolves Model Description through the Help index for the exact saved run. If that index fails to load, the host renders the supplied alert beside the Model Description button, which retains focus and can retry. The shared routed modal restores focus on close. A displaced run cannot open Help or announce an error. Each section owns its Show details / Hide details button and mounts evidence only while expanded. Fold charts use the chart-only presentation. The binary threshold Summary and Details share one cutoff index. Calibration and Classee use inline data tables inside their containing Details panels. Importance uses the saved eligible evidence or names its missing, legacy or baseline state.

`setModelResultsUi` persists the threshold index and actual-class filter per model. The same run keeps mounted panels open during ordinary updates. A fresh route or changed run starts with its disclosures closed. Threshold exploration leaves all saved scores and `ModelRecord.metrics` intact. See [State and storage](../state-and-storage.md#5-ui-state-persistence-rule).

## 5. Visual specification

Use the shared section and figure styles and the [numbered chart rules](../charts.md#numbered-results-presentation). Fold and confusion captions include the model swatch and name. The binary matrix uses fixed-width header tracks, scoped grouped headers, square outcome cells, written outcome labels and a vertical count legend. The multiclass matrix shows actual-row share, raw count and support, including a named unavailable share when support is zero. The full scale remains fixed when filtering. Colour reinforces a numeric value and the diagonal has an inset plus an outline in forced colours and print. The [confusion matrix contract](../results-presentation.md#numbered-confusion-matrix) records validation and the magnitude scale.

The [visual references](../visual-design.md#3-where-mockup-css-lives-in-the-app) identify the draft and styled surfaces. The numbered Classification Performance table uses a caption and scoped row groups for ranking and probability quality. Overview and Calibration use linked [Metric Tiles](metric-tile.md), including named unavailable states.

The Overview summary starts with **Understanding results**. Its native link previews the guide in the light Help tooltip and activates the routed Help modal over the saved view. Closing the modal returns focus to the link and preserves the run and its expanded sections.

## 6. Accessibility

- Each section button includes its visible state label and section name. It updates `aria-expanded` and associates the mounted panel using `aria-controls`. Closing restores focus from removed evidence to the button. Training Details remains independently operable.
- Figures use a visible caption and accessible SVG name and description. Named local scroll regions retain full table values and full accessible header text. The matrix explicitly associates data cells with actual and predicted class headers.
- Exact metric tooltips contain the name, complete stored precision and unit. One metric trigger per table is in the Tab order. Arrow keys move among values in logical reading order. Scrolling and reading remain possible through native table navigation.
- The cutoff is a native 0–100 range input with labelled, formatted current value and a polite summary of outcomes. Home and End reach the scale endpoints. No probabilities, missing sweep, missing calibration bins and one held-out class each have a visible availability reason where applicable.
- CSS keeps horizontal overflow local through narrow widths, 200% zoom and RTL. Long class names visually ellipsise in matrix and chart labels while full identities remain accessible. The stored flow outcomes remain distinguishable in forced colours.

## 7. Internationalisation

The `app-model-results` messages define labels and descriptions. The results formatter owns locale-specific percentages, whole counts, seconds, percentage points and unitless scores, including the exact values. Logical directions and native controls preserve RTL support.

## 8. Acceptance criteria

`tests/model-results.e2e.ts` covers the numbered route, distinct pooled and fold scores, binary outcomes and headers, multiclass filtering, native disclosures and focus, saved preferences, availability, reflow and forced colours. `tests/results-probability.e2e.ts`, `tests/chart-accessibility.e2e.ts` and `tests/a11y.e2e.ts` cover the standalone modes and connected routes. The Iris and Penguins journeys open the live page through training. See the [implementation plan](../plans/archive/single-model-results-display.md#verification-and-definition-of-done) for the manual and automated verification record.

RF-MODEL-1–2, RF-TRAIN-1–3, RF-MATRIX-1, RF-LAYOUT-1 and RF-IMPORTANCE-1–2 cover the built route, Help, action ownership, matrix labels, geometry and saved importance states.

## 9. Stories

Co-located stories cover the chart and table modes, both evaluation protocols, ranking without probabilities, missing saved sweep or bin data, zero support and zero ECE, more than twenty classes, long labels, RTL, and the loading, untrained, legacy, lost and retry states. **Results → Single Model Results Preview** contains the eight German Credit classifier compositions. **Results → Model results** exercises the connected production element.

## 10. Files

`src/features/results/`, `src/styles/results.styles.ts`, `src/stores/model-results.store.ts`, `src/types/model-evaluation.ts`, `src/common/evaluation/` and `src/features/models/app-model-builder-view.ts`.

## 11. Non-goals

[Compare Results](results-comparison.md) owns comparison across models. Model internals, tuning results, cost-based metrics, subgroup fairness, a selectable positive class and bespoke SVG charts remain [future work](../FUTURE.md). The app reads computation from the saved evaluation.

## 12. Open questions

Exact restoration inside locally scrollable result regions remains with the [scroll restoration follow-up](../plans/scroll-region-restoration.md).
