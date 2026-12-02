# Compare Results component contracts for T1

**Status:** draft · Table APIs and Storybook cases approved by the maintainer · [Comparison plan T1](../plans/model-comparison-results-display.md#t1--specify-build-and-test-the-lit-components-in-storybook)

## 1. Summary and responsibility

Build the presentational Lit elements with typed fixture data in **Results → Compare Results review**. The first milestone covers the model selector, grouped metric table, named A/B picker and direct chart data tables. The current [/results route contract](results-comparison.md) applies until T3 connects the new components to saved runs.

| Owner            | Responsibility in T1                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Review canvas    | Own confirmed selections, the ordered pair, Overview expansion and section availability as local fixture state. Supply formatted text, evidence and row highlights to the components. |
| Model selector   | Own the transient selection above the eight-model limit and its inline error. Emit valid selection changes for the canvas to adopt.                                                   |
| Metric table     | Render supplied values, presentation status, headers and supplied best-value marks.                                                                                                   |
| Pair picker      | Validate interaction against the supplied model options. Emit the next distinct ordered pair and announce the committed order when the canvas updates its props.                      |
| Chart components | Render the supplied chart projection and its corresponding supplied direct table. Keep their existing chart lifecycle and standalone display.                                         |

At route integration, the connected view supplies the projections and calls the existing state and analysis actions. The presentational elements take their inputs through properties.

## 2. Decision and rationale

- The supplied CompareTable and DetailsTable drafts informed model columns, baseline identity, row grouping and keyboard scrolling. Overview follows the agreed single-table disclosure. Best-value marks use the approved comparability and displayed-tie policy. The plan records the full [source-specification mapping](../plans/model-comparison-results-display.md#source-specifications-for-the-component-milestone).
- Section, Notice and Visual informed Summary/Details ownership, adjacent notices and accessible chart evidence. The supplied comparison page draft informed the order and purpose of the sections. The accepted layout lives in [Results presentation](../results-presentation.md), [Chart design](../charts.md) and the Storybook review canvases.
- Use one typed table payload for direct chart data. The canvas supplies it from the projection used by the chart, including model columns and unavailable reasons that may have no matching mark in the plot. A single payload keeps the heading and caption available to both the chart and its table.

## 3. Public API (closed)

New properties are reactive, property-only (`attribute: false`) and unreflected. These are comparison-specific presentational components. The new selector and table have no slots, CSS parts, custom CSS properties or public methods. The table emits no events. Existing chart and picker APIs stay available.

### Grouped metric table

**Element:** `app-comparison-metric-table` · **Source:** `src/features/results/app-comparison-metric-table.ts`

| Property     | Type                               | Default |
| ------------ | ---------------------------------- | ------- |
| `columns`    | `readonly ComparisonTableColumn[]` | `[]`    |
| `groups`     | `readonly ComparisonTableGroup[]`  | `[]`    |
| `caption`    | `string`                           | `''`    |
| `rowHeading` | `string`                           | `''`    |

Export these shapes from the table module:

```ts
interface ComparisonTableColumn {
	id: string;
	label: string;
	featureCountLabel?: string;
	swatch?: { num: number; color: ModelColor };
}

interface ComparisonTableGroup {
	id: string;
	heading: string | null;
	rows: readonly ComparisonMetricRow[];
}

interface ComparisonMetricRow {
	id: string;
	label: string;
	cells: Readonly<Record<string, ComparisonMetricCell>>;
}

interface ComparisonMetricCell {
	text: string;
	kind: 'text' | 'number' | 'unavailable';
	mark?: string;
}

interface ComparisonMetricTableData {
	columns: readonly ComparisonTableColumn[];
	groups: readonly ComparisonTableGroup[];
	caption: string;
	rowHeading: string;
}
```

Use the existing `ModelColor` type from `src/types/state.ts` and stable `model:<num>` and `baseline:<kind>` keys. The caller supplies columns and groups in display order, one cell per declared column, and a translated caption and row heading. Baseline columns use a named header with no model swatch. Mark text is supplied only for eligible model cells. Valid input has a non-empty caption and row heading, at least one model column and at least one row. Empty defaults render no table. A supporting table may describe one model. The Overview host applies its two-model rule. The caller owns the surrounding empty, loading and failure states.

### Model selector

**Element:** `app-comparison-model-selector` · **Source:** `src/features/results/app-comparison-model-selector.ts`

| Property   | Type                                      | Default                     |
| ---------- | ----------------------------------------- | --------------------------- |
| `models`   | `readonly ComparisonControlModelOption[]` | `[]`                        |
| `selected` | `readonly number[]`                       | `[]`                        |
| `labels`   | `ComparisonModelSelectorLabels`           | `{ models: '', limit: '' }` |

`ComparisonControlModelOption` extends the existing `ModelOptionView` shape `{ num: number; label: string; readonly color: ModelColor }` with optional `unavailableReason?: string`. `ComparisonModelSelectorLabels` has `models: string` for the legend and `limit: string` for the error.

Emit `app-comparison-selection-change` with `{ selected: number[] }`. It bubbles and is composed so the containing view can adopt the valid selection. The detail carries unique model numbers in ascending order. Emit once for a committed user intent with a different valid set. The caller echoes that selection back through the property.

### Ordered pair picker

**Element:** `app-model-pair-picker` · **Source:** `src/features/results/app-model-pair-picker.ts`

Keep the existing `models: readonly ModelOptionView[] = []`, `pairA: number | null = null`, `pairB: number | null = null` and `labels: ModelPairPickerLabels` properties. Existing label keys are `modelA`, `modelB`, `swap` and `order`, with empty-string defaults. Add `legend?: string`. A supplied legend selects the named fieldset layout. Omitted or empty legend keeps the current layout.

Keep `app-model-pair-change` with `{ pairA: number; pairB: number }`, bubbling and composed so the containing view commits both numbers together. Only distinct numbers in the supplied model list can be committed. The caller updates `pairA`, `pairB` and the complete localised `labels.order` phrase together. The picker announces the changed committed order. Slots, parts, custom CSS properties and public methods stay empty.

### Direct chart data variants

Add `comparisonTable: ComparisonMetricTableData | null = null` to these presentational elements. With a supplied payload, render `app-comparison-metric-table` beside the evidence in place of the chart's native data disclosure. With `null`, use the existing disclosure. Reuse the [current chart types and defaults](results-comparison.md#3-public-api-closed), including label objects and `whenSettled()`.

| Element and source                                                                | Existing API retained                                                                                                                                                                                                                                                                                                                                                                                                                                        | Direct table input                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app-fold-strip` · `src/features/results/app-fold-strip.ts`                       | `series: readonly FoldSeries[] = []`, `baselines: readonly BaselineMark[] = []`, `caption: ChartCaption \| null = null`, `formatPercent = String`, `labels = DEFAULT_FOLD_STRIP_LABELS`.                                                                                                                                                                                                                                                                     | Caller supplies held-out fold scores, saved timing labels, mean, SD and applicable reference marks. A reference mean appears as a mean. Per-fold cells use an explicit absence state when a reference has no per-fold evidence. Keep One-Shot duration and availability in the section when no fold plot applies.                                                                                            |
| `app-class-error-bars` · `src/features/results/app-class-error-bars.ts`           | `rows: readonly ClassErrorRowView[] = []`, `caption: ChartCaption \| null = null`, `formatPercent = String`, `formatCount = String`, `labels = DEFAULT_CLASS_ERROR_BARS_LABELS`.                                                                                                                                                                                                                                                                             | Caller supplies error rates and counts in saved class order. Label counts with each model's support when available, including different supports. Preserve zero and unavailable states in each cell.                                                                                                                                                                                                         |
| `app-importance-comparison` · `src/features/results/app-importance-comparison.ts` | `view: ImportanceComparisonView \| null = null`, `sort: ImportanceSort = 'average'`, `share = false`, `showAll = false`, `formatDrop`, `formatSpread`, `formatShare` and `formatRank` default to `String`, `labels = DEFAULT_IMPORTANCE_COMPARISON_LABELS`. The existing bubbling, composed events are `app-importance-sort-change` with `{ sort }`, `app-importance-share-change` with `{ share }` and `app-importance-show-all-change` with `{ showAll }`. | Caller supplies all applicable rows in the selected order, including per-model rank, drop and applicable share, variation and notes. The table retains all rows when the plot truncates features. Sort and share updates supply chart and table data together. An eligible model may have table data while the share plot is unavailable. With no eligible model, retain the established legend and reasons. |

The default chart output, accessible descriptions, return values and event names stay the same. Chart components add no dependency from the table back to a chart. Apply protocol-specific cohort and saved-source rules in the connected view in T3.

## 4. Usage and states

### Overview and disclosures

The host sets `overviewGroups` from its expansion state and supplies the same columns and names on either render:

```ts
html`<app-comparison-metric-table
	id="overview-table"
	.columns=${columns}
	.groups=${overviewGroups}
	.caption=${labels.overviewTableCaption}
	.rowHeading=${labels.measure}></app-comparison-metric-table>`;
```

- Keep the heading, short purpose description, **Best-value marks** legend and native table mounted. Summary shows Evaluation method, Balanced accuracy and Macro-F1. Show Details updates the table's supplied groups to add the approved supplementary rows and groups, including Probability Quality and Generalisation & Stability. Omit the button when the supplied table has no additional rows.
- The Overview canvas owns expansion. Its native button uses a section-specific accessible name, `aria-expanded` and `aria-controls` pointing to `overview-table`. Fresh canvas visits start collapsed. Selection changes preserve the open state. Closing preserves the table and scroll container. Return focus to the button when collapsing a focused detail control.
- Supporting Details mount their component content on opening and release it on closing. Show a visible alert and disable Show Details where the analysis is unavailable. Keep controls for choosing an eligible pair usable. The reason is supplied per operation.
- Keep valid observations visible for mixed evaluations. The host supplies a best-value mark only for a unique best value among fully comparable model cells at the shared display precision. Baselines never receive a mark. Always show the Overview legend. Examples retain baseline names and zero values.

### Selection and pair state

- Bind checkboxes to their supplied model numbers. An unavailable reason disables that option and is visible alongside it. Render the checked state from the controlled selection except during an over-limit attempt.
- At nine or more checked boxes, preserve the transient checks, show the error and keep the last valid comparison applied. Associate the visible message with the fieldset and announce it on the first invalid change. Keep it through further invalid changes. At eight or fewer, clear the error and publish the corrected set if it differs from the last confirmed set.
- Keep the transient selection through label-only rerenders and equivalent confirmed selections. If the confirmed selection or set of eligible model numbers materially changes, discard the transient draft and render the supplied state. Route remount and owner replacement also discard it.
- The native Model A and Model B selectors disable the other model's active option. When either value is missing, unlisted or equal to the other, disable Swap. A valid Swap emits one event and retains focus. The caller supplies the committed order announcement.

### Instance Agreement headline

Use the shared [Metric Tile](metric-tile.md) style primitive in the Aligned review canvas for the percentage of matched rows all selected models classified correctly. Keep the hard-case count alongside it and the chart and supporting table in Details. The tile uses a fixture Help destination in T1. The plan records how the live route shows the headline before the Help article is registered.

## 5. Visual specification

T1 uses the three [Compare Results review canvases](../plans/model-comparison-results-display.md#t1--specify-build-and-test-the-lit-components-in-storybook) and shared production styles. Formal visual parity follows review-reference promotion.

| Preserved appearance                                                   | Contract                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.compare-table`, `.cell-model-grid`, `.cell-subheading`, `.cell-note` | Visually blank leading header. Numbered swatches, model names and optional feature-count chiclets. Cap the measure column at 20 rem and each model or baseline column at 15 rem. Centred unavailable text at 0.75 rem. Use the existing table, swatch and chiclet styles and keep local overflow where needed. |
| `.model-fieldset` and `.model-toggle`                                  | Visible legend, wrapping numbered checkbox cards and the existing error-notification colours. Show the limit message only while the selection exceeds eight.                                                                                                                                                   |
| `.results-control-group`                                               | Label each native picker. Keep the two selects and Swap in one named fieldset whose controls wrap on narrower widths. Reuse the existing button and control styles.                                                                                                                                            |
| `.page-header`, `.notification.notification-alert` and `.btn-small`    | Reuse the page header and app sidebar. Use the alert icon and operation-specific text for unavailable analyses. Feature Importance uses the small button for Show all 16 features.                                                                                                                             |
| Figures and tables                                                     | Reuse the figure, axis, sizing and evidence rules in [Results presentation](../results-presentation.md#tables-and-figures). Direct comparison tables are visible when their parent Details opens. Keep native table semantics and the relevant caption.                                                        |

Use the tokens from `css/root.css` and existing shared styles. Record any new visual deviation and retain the existing deferred contrast item in [HUMAN.md](../HUMAN.md).

## 6. Accessibility

- Use native `table` and `caption`, `th scope="col"` for column headers, `th scope="row"` for row headers and one `tbody` per group. Use a visible `th scope="rowgroup"` with the `.cell-subheading` style for optional group headings. Provide the accessible leading header with the supplied `rowHeading`. Keep the caption accessible when visually hidden and use it to name the local, focusable scroll region. Use stable keys for columns, groups and rows. Model number and name carry identity in addition to colour.
- Use native checkboxes, select fields and buttons with visible labels or caption-based names. The fieldset references the visible over-limit notice via `aria-describedby`. A persistent polite live region announces the first transition above the limit. Use visible focus styles and preserve native keyboard behaviour, including Space for checkboxes and Enter/Space for the Details and Swap buttons.
- A disabled Details button and adjacent visible reason expose unavailable state together. Loading, error and legacy states stay reachable through named notices and existing recovery controls in the route.
- Keep chart descriptions, series keys and the direct or default data table meaningful at narrow widths, with long translated labels, RTL, forced colours and zoom. Chart descriptions name the evidence shown and remain aligned with the supplied table.

## 7. Internationalisation

Use caller-supplied translated labels, captions, notices and accessible names. Display preformatted values from the existing result formatters. Keep test split, pooled held-out and fold-mean observations labelled distinctly. Use percentage points for signed gaps and fold spread. Display a finite zero as a value and use a supplied unavailable reason for absent data. Pair-order announcements are complete translated phrases supplied through `labels.order`.

## 8. Acceptance criteria

1. **MCR-C01:** The three review canvases use the specified Lit components with typed fixture data and local state.
2. **MCR-C02:** Overview retains its table, caption, Summary rows, headers and scroll region through expansion and collapse. Fixtures cover the approved groups, best-value states, baselines, keyboard scrolling, long labels and RTL.
3. **MCR-C03:** The selector announces the transition above eight, keeps the last valid selection applied and emits at most one selection change when corrected. The changed checkbox keeps focus.
4. **MCR-C04:** Swap commits one ordered pair and retains focus. Ineligible analyses offer a reason with disabled Details. Charts and direct tables use the same projected observations. Run the existing connected-route and numbered fold-strip regressions alongside Storybook.
5. **MCR-C05:** The Aligned Instance Agreement canvas renders the native Metric Tile primitive with a metric-specific fixture link. The standalone story covers a value, a named unavailable state, a long label and RTL.

Each Storybook scenario uses fixture data and runs without saved-run stores or workers. The interaction tests check the accessible names, the live-region content and focus. Confirm spoken table headers and announcements manually when the components are available.

## 9. Storybook cases to review

### Component stories

| Case                                             | Fixture and check                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Table / Aligned Overview**                     | Two numbered models with the same algorithm name and two named baseline columns. Both names remain distinguishable. Overview starts with three rows; opening Details adds the expected named groups. Verify the table, caption, column headers, Summary rows and horizontal scroll position are preserved when closing.                                                                                           |
| **Table / Mixed and tied values**                | Compare One-Shot and CV in the mixed story. Show both valid values, a finite zero and a named unavailable cell with no inferred ranking. In an aligned fixture, supply two equal display values with no mark and one unique eligible marked model on another row; baseline cells stay unmarked.                                                                                                                   |
| **Table / Narrow and RTL**                       | Long model and metric names, plus more columns than the container can fit. Focus the named region and scroll with the keyboard. Check column caps, header associations, centred unavailable text, no page overflow and RTL reading order.                                                                                                                                                                         |
| **Selector / Eight, nine and ten**               | Start at eight and use Space to add a ninth, then a tenth. Assert one error announcement, persistent checked states and no selection event. Deselect to nine and then eight with a different valid set. Assert the error clears, a single valid ascending event is emitted and focus stays on the last changed checkbox.                                                                                          |
| **Selector / Recovery and unavailable**          | Exceed the limit, return to the original eight and confirm no duplicate event. Change labels without losing the draft, then remount or change the eligible options and confirm reconciliation with the supplied selection. An unavailable option remains labelled and disabled. Include long labels and RTL.                                                                                                      |
| **Pair picker / Swap and incomplete pair**       | Fixture commits each event to both pair props and updates `labels.order`. Keyboard Swap emits one atomic reversal, keeps its button focused and announces the committed order. Each select prevents the other active choice. With an incomplete or invalid pair, Swap is disabled. Run the fieldset and legacy layout cases with long labels and RTL.                                                             |
| **Fold strip / Direct and default data**         | Two CV series with uneven values, fold timings and a reference mean. Check model-column table entries and mean labels against the plotted fixture. `comparisonTable = null` shows the old disclosure with the numbered-results fixture.                                                                                                                                                                           |
| **Class errors / Direct and default data**       | Same class with different support across runs, a zero error count and a missing value. Compare the labels and counts to the plotted fixture. Verify per-model support, canonical class order and the default disclosure.                                                                                                                                                                                          |
| **Feature importance / Direct and default data** | Sixteen features with positive, zero, negative and unavailable entries. Check rank and applicable uncertainty labels. Initial chart is truncated and the table keeps all features. Change order and share mode, verify the plot and supplied table update together, then use an eligible no-positive-share view to check table evidence remains visible. Verify the default disclosure with its existing fixture. |

**Metric Tile / Value and unavailable.** Check list markup, value or named state, and a link named “Understand metric for instance agreement”. Tab to the link and press Enter to reach the fixture destination. Check focus and legibility with long labels, RTL, narrow widths and forced colours.

### Page review canvases

Check that the Aligned Instance Agreement tile and hard-case count remain visible with Details closed. In Comparison States, open the relevant Details before exercising the actual-class filter or Practical Equivalence retry.

| Canvas                | Review and test                                                                                                                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Aligned**           | Real Lit components compose the full sample view. Open Overview, test the over-limit selection, swap A/B and check a representative chart table. Restore the initial state at the end of the play test.               |
| **Mixed Protocols**   | Valid individual scores and their context remain visible. Ineligible pair or shared-row analyses show their specific notice with Details disabled.                                                                    |
| **Comparison States** | Binary false positives and negatives, many-class filtering, recovery examples and the small Show all 16 features button retain the approved display. Check the toggle and conditional states with the typed fixtures. |

The component docs show an example with supplied labels and data. Fixtures use the co-located story conventions in [COMPONENTS.md §10](../COMPONENTS.md#10-storybook).

Open **Results → Compare Results review** after running `bun run storybook` in the T1 checkout. The three canvases use local fixture selections. The component stories also cover standalone variants and the charts' original data disclosures. [Page review stories](../../src/features/results/app-compare-results-review.stories.ts) · [Metric table stories](../../src/features/results/app-comparison-metric-table.stories.ts) · [Model selector stories](../../src/features/results/app-comparison-model-selector.stories.ts) · [A/B picker stories](../../src/features/results/app-model-pair-picker.stories.ts)

## 10. Files and staging

Use one `*.stories.ts` beside each new or changed element. Keep composition-only test hosts and fixtures under `.storybook/fixtures/` and the existing review canvas definitions in `app-compare-results-review.stories.ts`. Keep shared styles in their existing `src/styles/` modules. T1 uses the real components in the canvases and preserves the current route contract. T3 switches the route and retires the old group selector and model-row table.

## 11. Scope boundaries

T1 covers the component contracts, fixture rendering, controls and interaction checks. Saved-run projection, owner changes, persistence, worker gates and route acceptance are later milestones. Metric definitions and statistical computations stay with the existing saved-result and library contracts.

## 12. Open questions

The maintainer approved the Storybook cases, including the Instance Agreement tile fixture, on 2 December 2026. The [comparison plan](../plans/model-comparison-results-display.md#technical-decisions) records the approved layout and Help sequencing.
