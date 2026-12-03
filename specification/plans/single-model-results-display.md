# Single-model results display

**Status:** ready | **Updated:** 2026-12-03T01:12:05Z
**Authors:** Codex (GPT-6) | **Created:** 2026-11-30T21:48:47Z
**Verified by:** Codex (gpt-6.2-astra) | **Verified:** 2026-12-03T00:50:36Z | **Verification:** approved
**Verified hash:** sha256:82cf7519e23db6d01643187efd94a5794bad69fa49da0480e69c525804cf7d41
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/single-model-results-display.md](history/single-model-results-display.md)

## Goal

**Current behaviour:** The trained numbered page uses `app-model-results` (`src/features/models/app-model-builder-view.ts:2676`). The results host renders the training details, headline and More metrics, folds, error charts, confusion matrix, class metrics, threshold and calibration. The current Cross-Validation balanced-accuracy headline is a fold mean.

**Target behaviour:** Organise saved classification results into short summaries and independently opened details. Keep every existing result and exploration control accessible. Make the confusion table the primary view of classification errors and give each score its precise evaluation label.

**Why:** Learners can read the main result and find its context before choosing which evidence to explore.

## Scope

**In scope**

- The existing results presentation for One-Shot and Cross-Validation, binary and multiclass, including numbered results reached using the wizard's View Results action.
- The training summary, score overview and terms, fold scores, confusion and class metrics, binary thresholds and calibration. Preserve useful saved outputs with explicit absence reasons.
- Eight independently reviewable Storybook canvases with actual German Credit results, followed by a maintainer feedback checkpoint. Use the existing HTML specimens and fixture states to cover other protocols and target types.

**Out of scope**

- Training, score calculation, migrations to saved evaluation reports, new model families, and threshold changes to the saved prediction rule.
- Changes to Compare Results, publishing the Help corpus, and adding a binary precision–recall plot. Keep the saved precision–recall points and the displayed scalar average precision.
- Model internals from [Phase 6](web-ml-phase-6-model-specific-results.md), tuning from [Phase 7](web-ml-phase-7-hyperparameter-tuning.md), and the [comparison view](archive/model-comparison-results-display.md).

**Constraints and invariants**

- Use the installed `web-ml@0.3.0` report as the statistical authority. Use the same presentational formatters and identifiers for repeated measures. Treat zero as a valid value. Use the current resource contract for ready, loading, empty, legacy, lost and recoverable read-error results.
- Keep results in the browser. Preserve route focus, a direct numbered visit, the wizard transition, scroll restoration and stored run identity.
- Use Baseline Widely Available controls, WCAG 2.2 AA, scoped ARIA relationships, local table overflow, localised strings and quantities, and the repository's token and chart rules.

## Required reading

- [Metric Tile](../components/metric-tile.md) — use a registered article for every live tile; use the plain labelled-value pattern until the articles exist.
- [Results presentation](../results-presentation.md) §§ Results sections, Metrics, and Tables and figures — shared display contract. The open choices in this plan govern its route.
- `specification/workflow-steps.md` §3.6 and `specification/components/model-results.md` §§2–9 — existing results behaviour, ownership and tests.
- `specification/COMPONENTS.md` §§3–10, `specification/charts.md` §§3–7 and `specification/visual-design.md` §§1, 4 and 6 — closed interfaces, visual rules and verification.
- `specification/state-and-storage.md` §5 — persistence of existing results controls.
- `specification/sample-datasets.md` §Sample catalogue and `tests/journeys/helpers.ts` — public German Credit sample and normal training capture in T1.
- `specification/plans/web-ml-phase-6-model-specific-results.md` and `specification/plans/web-ml-phase-7-hyperparameter-tuning.md` — only the result insertion points and sequencing constraints.

## Codebase context

- **Relevant specifications:** `specification/components/model-results.md` defines the closed API, localisation and chart settlement. The supplied `results-specification` package is a draft proposal. Its single-model page, shared component contracts and confusion-matrix specialisation informed this draft. Their shared display rules are in [Results presentation](../results-presentation.md).
- **Supported entry points:** View Results replaces the provisional visit with the numbered route. The builder renders trained numbered results before the legacy Step 6 fallback can mount results. Preserve the existing pending wizard content and the host's public heading level.
- **Relevant implementation:** `src/features/results/app-model-results.ts` composes results; `src/features/results/results-view-model.ts:152–199` distinguishes pooled and fold values. `src/types/model-evaluation.ts` and `src/types/model-result.ts` carry the saved report, counts, curves, provenance and run duration. `src/common/evaluation/fold-statistics.ts:21–40` supplies the existing display summaries.
- **Upstream contract:** The installed tarball is `web-ml@0.3.0`. Use its public model catalogue, `dist/index.d.ts`, `dist/src/training/classifier-evaluation.d.ts`, `dist/src/metrics/classification-curves.d.ts` and `specification/public-api/metrics.md`. The canonical checkout at `11421d8` also reports 0.3.0 but includes newer Naive Bayes option projections and partition-plan prose. The pinned release governs. Default SVC provides binary decision scores while probability output is disabled. Default MLP draws an estimator seed separately from the fixed partition seed. See the pinned public `hyperparameters.md` and `dist/src/training/cross-validate.d.ts`. Read actual report capability and source on every run.
- **Tests and commands:** `tests/results-view-model.test.ts`, `tests/model-results.e2e.ts`, `tests/results-probability.e2e.ts`, `tests/a11y.e2e.ts` and the existing results stories exercise formatting, availability, persistence, the router and keyboard use. `tests/journeys/helpers.ts` and `tests/fixtures/training/browser.ts` already exercise the training path. The earlier comparison review captured five German Credit classifiers, with a narrower evidence shape; use its isolated story approach and capture all eight here through the app.
- **Web guidance:** `responsive-table`, `html`, `accessibility` support native row and column headers, named local overflow and controls with native labels. Use a button with conditional mounting for section Details and native `details` for the glossary.
- **Visual reference:** [Binary One-Shot](../mockups/03-7a_results-binary-one-shot.html), [multiclass Cross-Validation](../mockups/03-7b_results-multiclass-cross-validation.html), and [binary ranking-only](../mockups/03-7c_results-binary-ranking-only.html) are illustrative structure drafts. Keep the already ported numbered heading from `03-7_train-models-5-results.html`. Use existing primitives, focus rules and chart geometry for draft surfaces; see [visual-design §1.1](../visual-design.md#11-draft-mockups).
- **Domain skills:** `lit-component-implementer` for T1–T3.
- **Assumptions requiring verification:** None. The Storybook checkpoint establishes the maintainer's design feedback before T2 starts.

## Technical decisions

| Decision             | Chosen approach and rationale                                                                                                                                                                                                                                            | Rejected alternative / trade-off                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Preview checkpoint   | Approve the executable plan first. Deliver T1 in Storybook with eight frozen application runs. Resume T2 after the maintainer responds and confirms the preview; normative changes return to independent plan review.                                                    | Styling static HTML first delays feedback on the actual run states.                                       |
| Classification scope | Deliver the numbered shared classification sections. Phase 7 Tuning follows the shared sections; Phase 6 Model internals follows Tuning if present, otherwise follows the shared sections.                                                                               | Combining those phases reopens their APIs and dependencies.                                               |
| Headline             | Show held-out balanced accuracy and macro-F1 as test-split scores for One-Shot and pooled scores for Cross-Validation. Fold-mean balanced accuracy and fold variation remain separately labelled.                                                                        | A fold mean beside pooled macro-F1 makes two different aggregations look like the same measurement scope. |
| Confusion            | Give the semantic table the Summary position. Keep the binary flow and multiclass Classee visuals in Details. Preview a white–teal–blue magnitude scale using the documented chart colours in the matrix contract below.                                                 | Using only graphics there reduces direct access to precise values.                                        |
| Ranking              | Retain saved ranking source and scalar evidence. Defer a binary precision–recall chart despite the illustrative ranking-only draft.                                                                                                                                      | A new chart adds a presentation and teaching scope beyond reorganising existing outputs.                  |
| Preferences          | Each section starts collapsed on a fresh visit. Persist threshold and class filter through the current results preference owner. Legacy `moreMetricsOpen` remains decodable but this view ignores it.                                                                    | Persisting every panel introduces additional saved view state.                                            |
| Metric Help          | Preview captions and metric definitions locally with fixture content. Render shared plain labelled values in the live route and keep its terms disclosure until valid, registered, metric-specific articles and replacement access to the definitions ship through Help. | Unpublished Help URLs would leave a user with broken navigation.                                          |

### Interfaces and behaviour

- Present six peer sections in order: **Training summary**, **Overview**, **Fold scores**, **Class predictions**, **Probabilities & threshold** (binary only, with an explicit reason when probability evidence is absent), and **Calibration** (binary and multiclass). Adopt the section landmarks, descriptions, figure and data-table rules in [Results presentation](../results-presentation.md). Keep the existing terms disclosure once after Overview for ready runs until the corresponding Help entries ship. In the Storybook-only preview, use the Metric Tile shell with a same-document fixture link to the relevant definition; never link to an unpublished article.
- Reuse the connected `app-model-results` host, its `modelNum`, `headingLevel` and `whenSettled()` API, and the existing concepts of presentational labels and data. Maintain closure of existing element APIs. Compose production sections with private Lit templates and local state. `$modelResults` owns the run resource, and `setModelResultsUi(modelNum, patch)` continues to own the threshold and class filter. Close sections on a new run identity or a fresh mount. Keep the heading level provided by the caller. The Storybook-only host has no public properties, slots, events, parts or CSS properties. Its constructor receives one frozen case from the story, and its own state holds section disclosure and preview controls. It imports no store or router.
- Give each section a stable Summary and an independent native Details button with a contextual name. Mount Details only on activation and set `aria-controls` while the target exists. On collapse, remove Details and dispose of chart resources. Keep focus on the button, restore it if a focused child is removed, and ignore late work from a superseded run. `whenSettled()` waits for the current visible presentation only. Contextual terms and chart interpretation belong to [Comprehensive Help Documentation](comprehensive-help-documentation.md) and its corpus. Use fixture definitions in the preview and retain live definitions as described above.
- **Training Summary:** keep dataset, target, model and evaluation method easy to find. Use `.chiclet.chiclet-mono` for the literal target column identifier and the default chiclet for its data type. Put class totals, selected feature names and count, saved active option overrides, exact train/test row counts, per-fold CV counts and the run duration in Details. Label the saved elapsed duration separately from summed fit and scoring time. Show that defaults were used when the saved overrides are empty. Use the existing saved partition counts, label overlapping CV training rows as per fold and surface an explicit unavailable state for absent historical metadata.
- **Overview:** show held-out balanced accuracy and Macro-F1 using the chosen aggregation. Keep every existing **More metrics** result in a native captioned table in `.results-section-details`. Group rows under Classification Performance (accuracy, balanced accuracy, Macro-F1 and MCC), Ranking Performance (ROC-AUC and average precision) and Probability Quality (log loss, Brier score and ECE). Keep the matching majority-class accuracy reference, named unavailable states and the existing diagnostic warning in Details when the paired training and held-out balanced accuracies differ by at least 10 percentage points with training higher. For Cross-Validation, the paired values remain the corresponding fold means. Use a single Overview Details table with scoped row-group headings and a visually hidden caption. Label test-split, pooled and fold-mean measures distinctly.
- **Fold Scores:** Put the balanced-accuracy chart and available labelled baseline rules in Summary. Put per-partition scores and timings, CV mean, sample SD and available IQR in Details. Show the saved One-Shot test partition with its valid reference and omit CV-only aggregate and spread rows. Label SD and IQR as held-out fold variation.
- Put the confusion matrix in Class Predictions Summary for both task types. Keep the binary flowchart and multiclass error strips with class evidence in Details.
- **Class Predictions:** keep the applicable binary outcome flowchart or multiclass Classee plot in Details with the existing per-class precision, recall, F1 and supports. Preserve the current all-class metrics table. The matrix's actual-row filter keeps all predicted columns and does not erase any class metrics.
- **Probabilities & Threshold:** Place the existing scored-probability histogram in binary Summary. Put the native cutoff input and TP/FP/TN/FN counts, sensitivity and false-positive rate in Details. Style the input with the shared results control group and mark the selected cutoff on the Summary histogram. Label the positive class and distinguish the temporary threshold view from the saved model scores. Saved binary ranking observations can be available for a decision function when the probability explorer is unavailable. Show the ranking source alongside the applicable ranking metrics in Overview Details.
- **Calibration:** Keep the existing reliability plot, frequency histogram and bin table in Details. The reliability plot is square with labelled axes, guides at the labelled ticks and a dashed identity line. The frequency histogram uses a wider aspect ratio with a labelled count axis. Preserve binary observed positive rate, multiclass top-label accuracy, empty-bin gaps, counts and the original binning. Show the saved ECE alongside its calibration interpretation and the reason when unavailable.

- **Reuse and composition:** The Storybook composition may reuse complete production charts during preview. Use their existing props and keep their original interaction where splitting would require changing shared code; keep the surrounding Summary and Details layout and supplement with the directly visible stored evidence. In production, add a property-only `presentation` to `app-fold-strip` and `app-threshold-explorer` with values `'complete' | 'summary' | 'details'`, default `'complete'`. Summary renders the chart (with the selected cutoff for threshold); Details renders the matching native data and controls without a chart. Both instances receive the same formatted data; controlled threshold changes come only from the Details instance and update both. Add a property-only `tablePresentation: 'disclosure' | 'inline'` to `app-classee-strips` and `app-reliability-diagram`, default `'disclosure'`; inline shows the existing data table directly. Keep each shared component's original props, events, defaults, styles and settlement behavior for existing callers, including Compare Results. Settle only chart-bearing instances. Use the production components after T1; any Storybook-only markup duplication introduced by the preview is removed or reused by the end of T3.

#### Confusion matrix

Use the grouped confusion table from the existing draft specimens. Reuse the existing saved evaluation and `app-confusion-matrix` integration. The imported draft metric IDs and renderer registration are illustrative. This work exposes saved counts and formats them for learners.

- Use the saved held-out K × K counts and canonical class identities. Use One-Shot test counts or pooled CV counts, validating count shape, values, totals and saved class mapping before display. Show a named unavailable state for empty or malformed inputs. Recover a legacy binary positive class only from documented immutable training metadata. Use positive first on both axes and show the actual and predicted labels and TP, FN, FP and TN. Multiclass uses actual rows, predicted columns and the original class order. Divide each cell by its actual class support, show the percentage first and the raw count second, and show support in the row heading. A zero-support row remains visible with **Undefined** and **0 rows**, a neutral fill and an accessible reason. A true zero in a non-empty row displays 0%; a positive share below the display precision displays <0.1%.
- Use a native table with an evaluation-scope caption and grouped **Actual class** and **Predicted class** headers. Keep `.confusion-matrix`, `.confusion-cell` and `.not-confused`. Each cell references all four header IDs. The diagonal is based on class identity and uses a bold value and an inset outline explained by a short key. Keep all predicted columns and full-matrix scales when filtering actual classes. For more than 20 classes, default to the 20 largest actual-class supports with ties broken by canonical order, and render selected rows in canonical order.
- For the Storybook magnitude preview use three existing sRGB token stops at 0, 0.5 and 1: white (`--surface`, `#fff`), teal (`--teal-500`, `#14b8a6`), and blue (`--blue-600`, `#2563eb`). Interpolate each channel linearly between neighbouring stops and round half up. Binary colours use each count divided by the full matrix maximum, with legend ticks 0, half the maximum and the maximum. Multiclass uses the unrounded row share and a fixed 0%–50%–100% legend. Colour intensity represents magnitude for every defined cell, including errors. Undefined cells use neutral colours.
- Set cell foreground to the higher-contrast selection of black (`--model-swatch-ink`) or white, choosing black on ties. Require 4.5:1 for every text item in each cell. Apply numeric computed colours via validated CSSOM values within the component's style boundary. In the live route apply the preview scale once the human promotes the visual reference or explicitly authorises it under visual-design §1.1. Until then use the existing shared matrix surface tokens and keep the values, legend wording and diagonal key readable without colour; omit the gradient legend while no gradient is shown. Keep values, labels and diagonal outlines legible with forced colours and in print. The table represents the heatmap directly and supplies its data semantics.
- Examples for verification include binary axes saved in reverse order, different multiclass row supports, a zero-support class, the colours at t = 0, 0.25, 0.5, 0.75 and 1, every header association, a large class filter and forced colours.

## Specification changes

- [ ] `specification/results-presentation.md` — reconcile shared requirements with accepted decisions and update the status and index when implementation evidence supports it.
- [ ] `specification/charts.md` and `specification/components/metric-tile.md` — record the adopted chart structure and the plain-value fallback while metric-specific Help links remain pending.
- [ ] `specification/workflow-steps.md` §3.6 — state the accepted section order, metric labels, applicability, resource states and disclosure behaviour; status partial → partial.
- [ ] `specification/components/model-results.md` §§2–9 — document render ownership, accepted API and UI persistence, the page-level heading contract, confusion presentation, named states and examples; status implemented → implemented after code and docs match.
- [ ] `specification/state-and-storage.md` §5 — reconcile legacy More metrics and chosen persistence with the new disclosures; status draft → draft.
- [ ] `specification/FUTURE.md` — reconcile deferred metrics, split configuration or new diagnostics with accepted scope.
- [ ] `specification/README.md` and `specification/HUMAN.md` — align status, retire the completed feedback checkpoint and keep the styling and parity follow-up open while the specimens remain drafts.

## Implementation tasks

### T1 — Preview eight German Credit classifiers in Storybook

- **Depends on:** None
- **Risk:** needs care — model options and score capabilities vary and evidence must come from real runs.
- **Likely files:** `.storybook/fixtures/single-model-results-preview.ts`, `.storybook/fixtures/single-model-results-evidence.json`, `src/features/results/app-single-model-results-preview.stories.ts`, `tests/journeys/single-model-results-preview.e2e.ts`, `specification/HUMAN.md`
- **Must not touch:** `src/features/models/`, `src/workers/`, `src/stores/`, `src/styles/`, `src/types/`, `src/features/results/app-model-results.ts`, `vendor/`, `bun.lock`, `specification/mockups/`
- **Implementation:** Use the built-in German Credit sample, its `class` target, all 20 predictors, catalogue defaults, Cross-Validation with four outer folds and seed 42. Train using the standard application workflow and installed worker. Use the eight IDs declared by `ClassifierId`: Logistic Regression, Decision Tree, K-Nearest Neighbours, Gaussian Naive Bayes, Multinomial Naive Bayes, Bernoulli Naive Bayes, Multilayer Perceptron and Support Vector Classifier. Persist one compact Storybook fixture with the saved model context and the display inputs needed for the preview. Keep the class order, saved positive-class mapping, partition counts, metrics, durations, capability and source, curves and bins required for rendering. Exclude source rows, raw predictions, model weights and feature importance. Verify the shared dataset fingerprint and identical held-out row, actual-label and fold assignments in the capture test before discarding detailed identity arrays. Use `SAMATA_CAPTURE_SINGLE_MODEL_RESULTS=1` to write the fixture via the same E2E command. Before writing in capture mode, verify the serialized projection of every displayed field against its originating saved run, permitting only the specified representation changes for typed arrays and unavailable numeric values. In normal verification check that the fixture records the same dataset fingerprint, model context, fold identity and score capabilities as the fresh runs. Check each frozen report’s matrix, supports, sampled counts and its applicable probability evidence for internal consistency. The story checks rendered values against the frozen fixture. Do not compare fit-dependent scores or timings across training runs. Render the six sections in eight named canvases under **Results → Single Model Results Preview** using the shared styles, formatters and applicable presentation components. Include the dataset, four-fold protocol and correct score source in the canvases. Use a test-only Lit host with local controls and independent conditional Details. Add the Storybook feedback checkpoint to HUMAN.md and stop after committing and landing T1 to the plan branch.
- **Acceptance criteria:**
  - [x] SMR-P01. The browser journey confirms eight distinct saved runs with matching dataset, target, predictors and fold membership. The fixture retains genuine report evidence and keeps generated observations separate by classifier.
  - [x] SMR-P02. Every named canvas shows the actual saved pooled metrics, a labelled confusion table and expandable training, fold and class evidence. Probability-capable results expose their saved threshold and calibration evidence; default SVC shows its decision-score ranking and names the unavailable probability evidence.
  - [x] SMR-P03. Story interactions verify initial collapse, keyboard opening and closing, focus retention and one independent Details panel. Check representative narrow, long-label and RTL views and record any deliberate chart-layout limit of the preview in the workbench docs.
- **Verification:** `bun run test:e2e tests/journeys/single-model-results-preview.e2e.ts --project=chromium`, `bun run storybook:build`, `bun run test:stories`, `bun test tests/style-tokens.test.ts` and `bun run check`. Review the eight local Storybook canvas links before handing them over.
- **Progress:** [x] Completed (2026-12-03T01:12:05Z)

### T2 — Recompose the saved numbered overview

- **Depends on:** T1
- **Risk:** needs care — resource and navigation states depend on the same host as the changed content.
- **Likely files:** `src/features/results/app-model-results.ts`, `src/features/results/app-model-results.stories.ts`, `src/features/results/app-results-summary.ts`, `src/features/results/app-results-summary.stories.ts`, `src/features/results/results-view-model.ts`, `src/features/results/result-term-copy.ts`, `src/styles/results.styles.ts`, `tests/results-view-model.test.ts`, `tests/model-results.e2e.ts`
- **Must not touch:** `src/features/models/training/`, `src/workers/`, `vendor/`, `bun.lock`
- **Implementation:** Start only after the maintainer has reviewed the Storybook previews and confirmed that implementation should continue. Build the accepted summary and Details composition in the current host and update its labels and view models. Preserve existing outcomes for failed or missing results and keep active Summary mounted during internal state changes.
- **Acceptance criteria:**
  - [ ] SMR-01. The wizard's View Results action opens the numbered route. The numbered page uses one page heading and a short h2 title plus a purpose description for each results section.
  - [ ] SMR-02. A fixture with differing pooled and fold-mean values shows the correct result under each label. A finite zero is visible. Legacy and read-error paths remain actionable. Every existing scalar metric, training observation, duration and baseline remains available with its interpretation or named state.
  - [ ] SMR-03. Closed Details have no chart DOM, listeners, observers or requests. Expand, collapse and switch results repeatedly without lost focus, duplicates or stale content.
- **Verification:** `bun test tests/results-view-model.test.ts`, `bun run test:e2e tests/model-results.e2e.ts`, `bun run test:stories`.
- **Progress:** [ ] Not started

### T3 — Present class errors and score evidence

- **Depends on:** T2
- **Risk:** needs care — saved class mapping, probability and ranking capability, overflow and component disposal have distinct edge cases.
- **Likely files:** `src/features/results/app-model-results.ts`, `src/features/results/app-model-results.stories.ts`, `src/features/results/app-confusion-matrix.ts`, `src/features/results/app-confusion-matrix.stories.ts`, `src/features/results/app-fold-strip.ts`, `src/features/results/app-fold-strip.stories.ts`, `src/features/results/app-threshold-explorer.ts`, `src/features/results/app-threshold-explorer.stories.ts`, `src/features/results/app-classee-strips.ts`, `src/features/results/app-classee-strips.stories.ts`, `src/features/results/app-reliability-diagram.ts`, `src/features/results/app-reliability-diagram.stories.ts`, `.storybook/fixtures/single-model-results-preview.ts`, `src/features/results/app-single-model-results-preview.stories.ts`, `src/features/results/results-view-model.ts`, `src/styles/results.styles.ts`, `tests/model-results.e2e.ts`, `tests/results-probability.e2e.ts`, `tests/a11y.e2e.ts`
- **Must not touch:** `src/features/models/training/`, `src/types/model-evaluation.ts`, `vendor/`
- **Implementation:** Compose the existing error, fold, threshold and calibration elements at the specified summary/detail levels. Add and exercise the opt-in presentation properties above. Keep default presentation and coverage in other callers. Apply the matrix colour rules for the current reference status and verify its non-colour cues.
- **Acceptance criteria:**
  - [ ] SMR-04. Counts, class orientation, zero support and >20-class filtering agree with the saved class IDs and test results. Expanded class metrics preserve the same scope.
  - [ ] SMR-05. Threshold, curves and calibration use their own availability conditions. Unavailable probabilities do not block confusion results or other valid scores. Controls reopen with the agreed preferences.
  - [ ] SMR-06. Native table navigation, keyboard path, long labels, RTL, forced colours and narrow widths preserve readable values and meaningful focus. Co-located stories cover changed variants and states with usage guidance.
- **Verification:** `bun run test:e2e tests/results-probability.e2e.ts`, `bun run test:e2e tests/a11y.e2e.ts`, `bun test tests/style-tokens.test.ts`, `bun run test:stories`.
- **Progress:** [ ] Not started

### T4 — Sync specification and verify normal entry points

- **Depends on:** T3
- **Risk:** routine
- **Likely files:** `specification/results-presentation.md`, `specification/charts.md`, `specification/components/metric-tile.md`, `specification/workflow-steps.md`, `specification/components/model-results.md`, `specification/state-and-storage.md`, `specification/FUTURE.md`, `specification/HUMAN.md`, `specification/README.md`, `specification/visual-design.md`, `tests/visual-parity.e2e.ts`
- **Must not touch:** `specification/mockups/mockups.css`, `vendor/`
- **Implementation:** Reconcile all listed specification changes and validate the approved visual references. Run the existing parity suite. Add parity entries only if a relevant reference has been promoted. Keep styling and additional parity in HUMAN.md while the relevant references are drafts.
- **Acceptance criteria:**
  - [ ] SMR-07. The indexed specs agree on titles, preferences, availability, aggregation and the route entry points. Future items have explicit deferred scope.
  - [ ] SMR-08. Verify keyboard activation, focus on unmount, 200% zoom, narrow local table scroll, forced colours and a real screen-reader pass of the matrix and details controls.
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

- **Blocking:** None
- **Non-blocking:** Awaiting a styled mockup. The proposed scale and layout are available for the maintainer's Storybook feedback in T1. Stop before T2 for that response, revise and re-review the plan if feedback changes its contract. Track mockup promotion and new parity evidence in HUMAN.md. Metric-specific Help articles can ship independently; production keeps accessible metric values and definitions meanwhile.

## Escalations

None.

## Review fixes

None.
