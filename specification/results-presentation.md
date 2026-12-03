# Results presentation

**Status:** partial — the section, disclosure and comparison-table contracts are implemented on Compare Results. The numbered results redesign and shared formatting extensions remain proposed.

Applies to numbered model results at `/models/{num}` and Compare Results at `/results`. The training wizard's **View Results** action opens the numbered page.

## Where each rule belongs

| Source                                                                                                        | Responsibility                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [Workflow steps](workflow-steps.md#6-single-model-results)                                                    | Page order, entry points and learner-visible behaviour.                                         |
| [Model Results](components/model-results.md) and [Results Comparison](components/results-comparison.md)       | Component ownership, closed Lit APIs, route-specific states, preferences and tests.             |
| This specification                                                                                            | Shared presentation rules for sections, metrics, tables, figures and notices across both pages. |
| [Chart design](charts.md) and [Visual design](visual-design.md)                                               | Chart encodings, tokens, responsive layout and visual parity.                                   |
| [ML Orchestrator](machine-learning-orchestrator.md#stored-evaluation) and the pinned `web-ml` public contract | Saved evaluation shape and the meaning, inputs and provenance of computed results.              |

The workflow and component specs describe the current app. The [single-model plan](plans/single-model-results-display.md) tracks adoption on numbered results. [Results Comparison](components/results-comparison.md) specifies how the live comparison route applies these rules.

## Results sections

Results views present observations learners can investigate. Captions describe what is measured and identify the evaluation scope. Help defines terms, explains methods and gives learners questions to consider. Warnings identify a concrete problem and describe its effect or the available recovery. Students interpret the observations and draw their own conclusions about performance and Responsible AI. Keep qualitative verdicts and prose interpreting model scores out of results pages.

Results sections are peers on the page. Each section uses an `h2` beneath the page's `h1`. A results section cannot contain another results section or appear inside the training wizard.

Each `.results-section` is named by its heading and contains these elements in reading order:

| Element                         | Contract                                                                                                                                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `header.results-section-header` | Always contains an `h2.results-section-title` and a `p.results-section-description`. Use a short title such as **Overview** or **Class predictions**. Describe the evidence and its scope in one concise sentence.                     |
| `.results-section-actions`      | Holds the section's controls when applicable. A **Learn more** link requires a valid Help article. A native **Show details** / **Hide details** button includes the current visible text and the section title in its accessible name. |
| `.results-section-summary`      | Shows primary observations and any notice needed to understand what they represent. It stays visible and mounted while Details is open.                                                                                                |
| `.results-section-details`      | Holds the optional supporting metrics, figures and controls. Give its instance a unique ID and link the button to that ID with `aria-controls` while the panel exists.                                                                 |

The production view mounts Details on activation and removes it on collapse. The button exposes its current state through `aria-expanded`. Sections open independently. On collapse, dispose of Details resources and return focus to the button if a focused child is being removed. Ignore late responses from closed or superseded content. The plans decide which UI preferences survive reopening or reload.

The interactive HTML mockups keep sample Details in the document so contributors can inspect and style every panel. Their scripts toggle visibility, labels and expansion state.

For a results redesign, map every existing metric, figure and user control to its destination. Keep the summary to the primary observation, essential context and any control needed by more than one section. Put the full evidence and section-specific controls in Details. Retain the saved measure, its aggregation and its unavailable states when changing its placement. A draft figure should illustrate the same evidence and control states as the existing figure.

### Comparison tables

An aligned or mixed Overview uses one native table with a stable visually hidden caption, column headers and scroll region. Its section disclosure reveals individual rows and whole row groups within that same table. The expanded rows are the Details content. Group related measurements in their own `tbody`, with a visible scoped heading such as **Probability Quality**. Ranking scores such as average precision belong alongside ROC-AUC. Log loss, Brier score and expected calibration error describe probability quality, with the calibration plot and bin evidence kept together in the single-model Calibration section. The heading and summary rows stay mounted, and the section retains its usual button state and focus behaviour. Other sections reuse the same comparison table when presenting metrics across model runs. [Comparison plan](plans/archive/model-comparison-results-display.md#interfaces-and-behaviour)

Comparison tables show rounded numeric values. The shared [Tooltip](components/tooltip.md) supplies the metric name, full precision and unit on hover, focus and touch. Provide one Tab stop among values per table and use the arrow keys to reach the other values. Keep the table's native headers, the separate keyboard stop for its scroll region and the accessible description for an eligible best-value mark.

## Metrics, formats and evaluation context

A **metric definition** states its meaning, calculation authority and version, raw unit, valid domain, display format, applicability and preferred comparison direction, where one exists. An **observation** ties a metric definition to a saved run or baseline and an evaluation context. Its dimensions identify any class, fold, feature or threshold it describes.

The evaluation context identifies the dataset and target, saved class mapping, run and configuration, and evaluation strategy. Include held-out row and fold identities, prediction rule, capabilities and other provenance when the operation depends on them. Label a One-Shot test score, a pooled held-out score and a fold mean distinctly. A fold spread describes variation across folds. A confidence interval requires its own defined method.

Use the [Metric Tile](components/metric-tile.md) for headline metrics shown as tiles. Render the same observation with the same locale-aware units and precision in tiles, tables and chart data alternatives. Axis tick formatting may differ for readability. Interpret stored units explicitly before unit conversion. A proportion can display as a percentage, score differences can display in percentage points, and durations can display in seconds. A duration label identifies what was timed, such as **Fit time** or **Fit and scoring time across folds**. Use raw values for ordering, plotting and comparison.

Each displayed metric observation in results HTML provides a shared [Tooltip](components/tooltip.md) with its metric name, full precision in the displayed unit and that unit, including **no units** where applicable. Axis ticks and configuration settings are labels and metadata. Exact observations from SVG marks are available in the associated HTML data. A named unavailable state gives the reason in the visible content.

| Question                                       | Display rule                                                                                                                                                                                                                             |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Does it apply?**                             | Omit a whole component only when its applicability rule excludes it. In an applicable table, label an inapplicable cell **Not applicable**.                                                                                              |
| **Is a value available?**                      | Render finite available values, including zero. Otherwise show the named state and reason. Distinguish loading, unavailable or legacy data, an undefined measure and a read error. Offer retry for recoverable errors.                   |
| **Can these results support this comparison?** | Assess the specific metric or joint analysis and its selected participants. If a view permits descriptive comparison, keep valid values and explain the limitation. An analysis lacking aligned inputs shows its own unavailable reason. |

Methodological notices are visible, concise and non-blocking. Place a caveat alongside the result it qualifies. Unknown provenance is insufficient for a comparative claim. Where highlights are approved, require the metric's direction, a comparable set of observations and a unique result at displayed precision. Exclude baselines from run rankings and avoid implying overall superiority or statistical significance.

## Tables and figures

- Use `.table.table-compact` for results-section tables. The confusion matrix uses its dedicated table styles. Put each group in its own `tbody` and give secondary group headings `scope="rowgroup"`. Chart figures, their controls and data sit in the section Summary or Details. The section button is the disclosure for that evidence.
- Use native data tables with a caption and scoped row and column headers. Keep distinct run identities visible when algorithm names repeat. Use a named, keyboard-scrollable region when the table needs local overflow. Cap the numbered Classification Performance table region and table at 30rem. Leave 1rem between consecutive sibling figures and table regions, including between two of the same kind.
- Place the plotted data table directly in `.results-section-details`. It is visible as soon as the section Details open. If a separate chart data table is unnecessary because the visual is already a semantic data table, keep the values in that table.
- In a confusion matrix, rows are actual classes and columns are predicted classes. Carry the saved class order and positive-class mapping. Label explicitly whether cells show counts or shares of an actual class. An actual class with zero held-out rows has an undefined row share. Use the [single-model confusion-matrix contract](plans/single-model-results-display.md#confusion-matrix) for the grouped headers, precise sRGB scale, visible values, contrast and filters. Keep a diverging scale for signed pairwise differences.
- Give each chart a native figure, visible caption and accessible SVG name and description. The comparison components use `figure.comparison-summary-chart` and name the SVG from the caption text. The numbered results preview uses `figure.results-chart` and a visible `.caption-title`. The fold and confusion figures include the numbered swatch and model name. Name the confusion table from its figure caption and keep the vertical legend beside the cells. Give the binary matrix fixed header columns and square outcome columns. Visually ellipsise long matrix labels and retain their full text in the native headers.
- Label the quantitative axis with its measure and unit, and label both quantitative axes where present. Retain the labelled guides and reference lines. Use solid bottom and left axes with `--stone-800` ink, visible ticks and the chart-specific lighter grid directions in [Chart design](charts.md#numbered-results-presentation). Put interpretation in the linked Help article and keep the accessible description observational.
- Size plots from the available content width while preserving readable labels and proportions. Compare Results caps plot width at 60rem and re-renders as the available width changes. For the numbered results redesign, use an SVG `viewBox`, a 960px cap for wide plots and a 720px cap for square plots. Use a square domain for reliability and precision–recall, a wider frame for histograms, and enough height for each labelled row in horizontal plots. Below a render width of 34rem for wide plots or 28rem for square plots, keep the plot in a named keyboard-scrollable region and retain access to its data table. Keep plot labels at 0.875rem as the figure grows. In a static SVG preview, compensate for the `viewBox` scale when sizing text. [Chart design](charts.md)

## Adding a result or metric

Specify the learner question, the public computation source or saved field, evaluation scope and dimensions, display unit and precision, and the states the learner can encounter. For comparison, state what evidence makes the operation valid. Put page placement and concrete component APIs in the owning specs. Use fixtures that distinguish zero from missing data and pooled scores from fold means. For new visuals, include equivalence between the chart and its table.

### Follow-up decisions

The display plans own headline metrics and available evidence. The proposed named percentage and duration formats belong in a formatting plan. That plan can specify compact rounding, unit changes and semantic `data` and `time` markup. Verify zero, signed values, rounding and unit boundaries against the stored observation. New computation or diagnostics go through the `web-ml` request workflow.
