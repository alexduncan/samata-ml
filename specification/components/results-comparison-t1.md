# Compare Results component contracts for T1

**Status:** draft · T5 Storybook comparison contract · [Comparison plan T1](../plans/model-comparison-results-display.md#t1--specify-build-and-test-the-lit-components-in-storybook)

## 1. Summary and responsibility

Build the presentational Lit elements with typed fixture data in **Results → Compare Results review**. The first milestone covers the model selector, grouped metric table, named A/B picker and direct chart data tables. The current [/results route contract](results-comparison.md) applies until T3 connects the new components to saved runs.

| Owner            | Responsibility in T1                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Review canvas    | Own confirmed selections, the ordered pair, Overview expansion and section availability as local fixture state. Supply formatted text, evidence and row highlights to the components. |
| Model selector   | Own the transient selection above the eight-model limit and its inline error. Emit valid selection changes for the canvas to adopt.                                                   |
| Metric table     | Render supplied values, presentation status, headers and supplied best-value marks.                                                                                                   |
| Pair picker      | Validate interaction against the supplied model options. Emit the next distinct ordered pair and announce the committed order when the canvas updates its props.                      |
| Chart components | Render the supplied chart projection. Keep the existing lifecycle and default display. The canvas mounts separate evidence tables.                                                    |

At route integration, the connected view supplies the projections and calls the existing state and analysis actions. The presentational elements take their inputs through properties.

## 2. Decision and rationale

- The supplied CompareTable and DetailsTable drafts informed model columns, row grouping and keyboard scrolling. Overview follows the agreed single-table disclosure. Best-value marks use the approved comparability and displayed-tie policy. The plan records the full [source-specification mapping](../plans/model-comparison-results-display.md#source-specifications-for-the-component-milestone).
- Section, Notice and Visual informed Summary/Details ownership, adjacent notices and accessible chart evidence. The supplied comparison page draft informed the order and purpose of the sections. The accepted layout lives in [Results presentation](../results-presentation.md), [Chart design](../charts.md) and the Storybook review canvases.
- Use one typed table payload for direct chart data. The canvas supplies it from the projection used by the chart, including model columns and unavailable reasons that may have no matching mark in the plot. The host keeps charts and tables aligned without mounting the table inside the figure.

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
	kind: 'text' | 'number' | 'unavailable' | 'note';
	mark?: string;
	exactText?: string;
}

interface ComparisonMetricTableData {
	columns: readonly ComparisonTableColumn[];
	groups: readonly ComparisonTableGroup[];
	caption: string;
	rowHeading: string;
}
```

Use the existing `ModelColor` type from `src/types/state.ts` and stable `model:<num>` keys for model columns. The caller supplies columns and groups in display order, one cell per declared column, and a translated caption and row heading. Supporting evidence tables can use plain column IDs with no model swatches. The host supplies a mark as an accessible description only for eligible model cells. Valid input has a non-empty caption and row heading, at least one value column and at least one row. Empty defaults render no table. A supporting table may describe one model. The Overview host applies its two-model rule. The caller owns the surrounding empty, loading and failure states.

The Overview host supplies its Classification Performance heading in both disclosure states. The table shows rounded numeric values. Each numeric cell with an `exactText` value uses the shared [Tooltip](tooltip.md) to expose the metric name, full stored precision and unit on hover, keyboard focus or touch. Spell out “percentage points” in the tooltip and use `(no units)` for a dimensionless measure. A named unavailable cell has no exact-value trigger. Use the note variant for text evidence in Feature Importance, including effect descriptions and positive fold counts.

The scroll region stays focusable. Each table adds one Tab stop for its exact values. Use the horizontal arrows to move along a row and vertical arrows to move within a column. Arrows skip cells without exact values and stop at the edge. The current value stays selected by its group, row and column IDs. If a focused value disappears, focus moves to the first available value or to the scroll region. The section disclosure retains its own focus when activated.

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

### Comparison Summary charts

`app-fold-strip`, `app-class-error-bars`, `app-importance-comparison`, `app-rope-bar` and `app-instance-agreement` accept `presentation: 'default' | 'comparison-summary' = 'default'`. The default renders each chart's existing controls and data disclosure. The comparison presentation renders the figure and its semantic description. The comparison canvas owns its Details controls and mounts the equivalent table there. In this presentation the Instance Agreement figure is itself in Details.

Keep the [existing chart types, labels and events](results-comparison.md#3-public-api-closed), including `whenSettled()`. The ROPE chart and Details table share `roundRopeFrequencies` from the ROPE component module. `ImportanceChoices.featureLimit?: number` lets the host cap the collapsed figure at five features per protocol, even when Show all is selected. Expanded Details keep the existing 15-feature limit and Show all action, and expose every feature in the table. The chart and table always use the same projection.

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

- Keep the heading, short purpose description and native table mounted. Summary shows Evaluation method, Balanced accuracy and Macro-F1. Show Details updates the table's supplied groups to add the approved supplementary rows and groups, including Probability Quality and Generalisation & Stability. Omit the button when the supplied table has no additional rows.
- The Overview canvas owns expansion. Its native button uses a section-specific accessible name, `aria-expanded` and `aria-controls` pointing to `overview-table`. Fresh canvas visits start collapsed. Selection changes preserve the open state. Closing preserves the table and scroll container. Return focus to the button when collapsing a focused detail control.
- Supporting Details mount their component content on opening and release it on closing. Show a visible alert and disable Show Details where the analysis is unavailable. Keep controls for choosing an eligible pair usable. The reason is supplied per operation.
- Keep valid observations visible for mixed evaluations. The host supplies a best-value mark only for a unique best value among fully comparable model cells at the shared display precision. Use green-600 and weight 500 without a visible badge or label. The evidence retains finite zero, unavailable reasons and exact numeric values. Keep the rounded cell content, native table semantics and caption when a user checks the full precision.

### Selection and pair state

- Bind checkboxes to their supplied model numbers. An unavailable reason disables that option and is visible alongside it. Render the checked state from the controlled selection except during an over-limit attempt.
- At nine or more checked boxes, preserve the transient checks, show the error and keep the last valid comparison applied. Associate the visible message with the fieldset and announce it on the first invalid change. Keep it through further invalid changes. At eight or fewer, clear the error and publish the corrected set if it differs from the last confirmed set.
- Keep the transient selection through label-only rerenders and equivalent confirmed selections. If the confirmed selection or set of eligible model numbers materially changes, discard the transient draft and render the supplied state. Route remount and owner replacement also discard it.
- The native Model A and Model B selectors disable the other model's active option. When either value is missing, unlisted or equal to the other, disable Swap. A valid Swap emits one event and retains focus. The caller supplies the committed order announcement.

### Instance Agreement headline

Use the shared [Metric Tile](metric-tile.md) style primitive in the Aligned review canvas for the percentage of matched rows all selected models classified correctly. Keep the chart and supporting table in Details, including the zero-correct bucket. The canvas uses the intended Help article URL with Storybook's same-origin link handling. The plan records how the live route shows the headline before the Help article is registered.

## 5. Visual specification

T1 uses the three [Compare Results review canvases](../plans/model-comparison-results-display.md#t1--specify-build-and-test-the-lit-components-in-storybook) and shared production styles. Formal visual parity follows review-reference promotion.

| Preserved appearance                                                   | Contract                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.compare-table`, `.cell-model-grid`, `.cell-subheading`, `.cell-note` | Visually blank leading header. Numbered swatches, model names and optional feature-count chiclets. Fill the available width up to 20 rem for the measure column plus 15 rem per model. Keep model columns equal and scroll locally below the usable width. Centred unavailable text at 0.75 rem. Use the existing table, swatch and chiclet styles and keep local overflow where needed. |
| `.model-fieldset` and `.model-toggle`                                  | Visible legend, wrapping numbered checkbox cards and the existing error-notification colours. Show the limit message only while the selection exceeds eight.                                                                                                                                                                                                                             |
| `.results-control-group`                                               | Label each native picker. Keep the two selects and Swap in one named fieldset whose controls wrap on narrower widths. Reuse the existing button and control styles.                                                                                                                                                                                                                      |
| `.page-header`, `.notification.notification-alert` and `.btn-small`    | Reuse the page header and app sidebar. Use the alert icon and operation-specific text for unavailable analyses. Feature Importance uses the small button for Show all 16 features.                                                                                                                                                                                                       |
| Figures and tables                                                     | Reuse the figure, axis, sizing and evidence rules in [Results presentation](../results-presentation.md#tables-and-figures). Direct comparison tables are visible when their parent Details opens. Keep native table semantics and the relevant caption.                                                                                                                                  |

Use the tokens from `css/root.css` and existing shared styles. Give cells `0.5rem 0.75rem` padding and centre column headers. Set model names to weight 600, align them at the start, and give the model grid a `0.25rem 0.5rem` margin. Show each model name on one line with an ellipsis where needed. When the model grid is narrower than 6rem, the number swatch stays visible and the model name and feature count remain in the accessible header. Limit evaluation methods and notes to two visible lines, and centre note cells. Draw a 1px `--stone-300` row divider and keep the header, row-group heading and last-row overrides.

The comparison charts position each axis title inside the SVG, centred on its axis. The y-axis title is vertical at the left and the x-axis title is horizontal at the bottom. Axis and legend labels use 0.875rem and data annotations use 0.75rem. Horizontal dividers in Fold Scores, Class Errors and Feature Importance extend across the category label gutter and leave room for any rotated title. Solid axis lines sit above plot fills. The Instance Agreement histogram targets a 16:9 aspect ratio with a height from 300px to 540px, and its bars meet zero. Practical Equivalence shows percentages in the legend and frequencies in Details. Fold Scores keeps its reference marks and uses numbered row labels. The maintainer deferred contrasting mark outlines. See [HUMAN.md](../HUMAN.md).

## 6. Accessibility

- Use native `table` and `caption`, `th scope="col"` for column headers, `th scope="row"` for row headers and one `tbody` per group. Use a visible `th scope="rowgroup"` with the `.cell-subheading` style for optional group headings. Provide the accessible leading header with the supplied `rowHeading`. Keep the caption accessible when visually hidden and use it to name the local, focusable scroll region. Use stable keys for columns, groups and rows. Model number and name carry identity in addition to colour.
- Use native checkboxes, select fields and buttons with visible labels or caption-based names. The fieldset references the visible over-limit notice via `aria-describedby`. A persistent polite live region announces the first transition above the limit. Use visible focus styles and preserve native keyboard behaviour, including Space for checkboxes and Enter/Space for the Details and Swap buttons.
- A disabled Details button and adjacent visible reason expose unavailable state together. Loading, error and legacy states stay reachable through named notices and existing recovery controls in the route.
- Keep chart descriptions, series keys and the direct or default data table meaningful at narrow widths, with long translated labels, RTL, forced colours and zoom. Chart descriptions name the evidence shown and remain aligned with the supplied table.

## 7. Internationalisation

Use caller-supplied translated labels, captions, notices and accessible names. Display preformatted values from the existing result formatters. Keep test split, pooled held-out and fold-mean observations labelled distinctly. Use percentage points for signed gaps and fold spread. Display a finite zero as a value and use a supplied unavailable reason for absent data. Pair-order announcements are complete translated phrases supplied through `labels.order`.

## 8. Acceptance criteria

1. **MCR-C01:** The three review canvases use the specified Lit components with typed fixture data and local state.
2. **MCR-C02:** Overview retains its table, caption, Summary rows, headers and scroll region through expansion and collapse. Fixtures cover the approved groups, label-free highlights, equal-width model columns, exact values, keyboard scrolling, long labels and RTL.
3. **MCR-C03:** The selector announces the transition above eight, keeps the last valid selection applied and emits at most one selection change when corrected. The changed checkbox keeps focus.
4. **MCR-C04:** Swap commits one ordered pair and retains focus. Ineligible analyses offer a reason with disabled Details. Charts and direct tables use the same projected observations. Run the existing connected-route and numbered fold-strip regressions alongside Storybook.
5. **MCR-C05:** The Aligned Instance Agreement canvas renders the native Metric Tile primitive with a metric-specific fixture link. The standalone story covers a value, a named unavailable state, a long label and RTL.

Each Storybook scenario uses fixture data and runs without saved-run stores or workers. The interaction tests check the accessible names, the live-region content and focus. Confirm spoken table headers and announcements manually when the components are available.

## 9. Storybook cases to review

### Component and page stories

- **Comparison metric table.** Verify equal model columns, both width caps, keyboard-scrolling, exact-value access and stable native headers. Verify the green treatment only for supplied comparable marks, including the accessible description and no visible label.
- **Model selector and pair picker.** Verify over-limit recovery, unavailable options and stable focus. Verify atomic Swap and the current order announcement.
- **Charts.** Exercise the Summary mode with named plot regions, solid axes and categorical labels without tick strokes. Exercise the original chart data disclosures through the default mode.
- **Metric Tile.** Verify the caption, corner Help link, native activation and visibility on keyboard focus, touch, long labels and RTL.
- **Aligned and Mixed Protocols.** The charts and tables use captured German Credit Risk evaluations from the public sample workflow. Logistic Regression, Decision Tree, Support Vector Classifier, Gaussian Naive Bayes and Multi-layer Perceptron share four folds and 1,000 held-out row identities. The mixed story combines the Decision Tree Cross-Validation and Logistic Regression One-Shot observations. Paired probabilities are currently captured for Logistic Regression versus Decision Tree at 1 and 2 percentage points.
- **Comparison States.** Use synthetic selection and error states, the large-class filter, and the five-to-15-to-all importance disclosure.

Open **Results → Compare Results review** after running `bun run storybook` in the plan worktree. [Page review stories](../../src/features/results/app-compare-results-review.stories.ts) · [Captured German Credit Risk evidence](../../.storybook/fixtures/compare-results-evidence.ts)

## 10. Files and staging

Use one `*.stories.ts` beside each new or changed element. Keep composition-only test hosts and fixtures under `.storybook/fixtures/` and the existing review canvas definitions in `app-compare-results-review.stories.ts`. Keep shared styles in their existing `src/styles/` modules. T1 uses the real components in the canvases and preserves the current route contract. T3 switches the route and retires the old group selector and model-row table.

## 11. Scope boundaries

T1 covers the component contracts, fixture rendering, controls and interaction checks. Saved-run projection, owner changes, persistence, worker gates and route acceptance are later milestones. Metric definitions and statistical computations stay with the existing saved-result and library contracts.

## 12. Open questions

The maintainer confirmed the comparison styling, green treatment and German Credit Risk sample. The [comparison plan](../plans/model-comparison-results-display.md#t5--revise-the-storybook-comparison-before-integration) records the accepted layout and Help sequencing.
