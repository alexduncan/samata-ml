# Single-model results display

**Status:** draft | **Updated:** 2026-12-01T15:20:15Z
**Authors:** Codex (GPT-6) | **Created:** 2026-11-30T21:48:47Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/single-model-results-display.md](history/single-model-results-display.md)

## Goal

**Current behaviour:** The trained numbered page and the model builder use `app-model-results` (`src/features/models/app-model-builder-view.ts:2676`). The results host renders the training details, headline and More metrics, folds, error charts, confusion matrix, class metrics, threshold and calibration. The current Cross-Validation balanced-accuracy headline is a fold mean.

**Target behaviour:** Organise saved classification results into short summaries and independently opened details. Keep every existing result and exploration control accessible. Make the confusion table the primary view of classification errors and give each score its precise evaluation label.

**Why:** Learners can read the main result and find its context before choosing which evidence to explore.

## Scope

**In scope**

- The existing results presentation for One-Shot and Cross-Validation, binary and multiclass, including numbered results reached using the wizard's View Results action.
- The training summary, score overview and terms, fold scores, confusion and class metrics, binary thresholds and calibration. Preserve useful saved outputs with explicit absence reasons.
- HTML specimens for binary One-Shot and multiclass Cross-Validation with representative resource and observation states.

**Out of scope**

- Training, score calculation, migrations to saved evaluation reports, new model families, and threshold changes to the saved prediction rule.
- Model internals from [Phase 6](web-ml-phase-6-model-specific-results.md), tuning from [Phase 7](web-ml-phase-7-hyperparameter-tuning.md), and the [comparison view](archive/model-comparison-results-display.md).

**Constraints and invariants**

- Use the installed `web-ml@0.3.0` report as the statistical authority. Use the same presentational formatters and identifiers for repeated measures. Treat zero as a valid value. Use the current resource contract for ready, loading, empty, legacy, lost and recoverable read-error results.
- Keep results in the browser. Preserve route focus, a direct numbered visit, the wizard transition, scroll restoration and stored run identity.
- Use Baseline Widely Available controls, WCAG 2.2 AA, scoped ARIA relationships, local table overflow, localised strings and quantities, and the repository's token and chart rules.

## Required reading

- [Metric Tile](../components/metric-tile.md) — require a Help article for every metric shown as a tile.
- [Results presentation](../results-presentation.md) §§ Results sections, Metrics, and Tables and figures — shared display contract. The open choices in this plan govern its route.
- `specification/workflow-steps.md` §3.6 and `specification/components/model-results.md` §§2–9 — existing results behaviour, ownership and tests.
- `specification/COMPONENTS.md` §§3–10, `specification/charts.md` §§3–7 and `specification/visual-design.md` §§1, 4 and 6 — closed interfaces, visual rules and verification.
- `specification/state-and-storage.md` §5 — persistence of existing results controls.
- `specification/plans/web-ml-phase-6-model-specific-results.md` and `specification/plans/web-ml-phase-7-hyperparameter-tuning.md` — only the result insertion points and sequencing constraints.

## Codebase context

- **Relevant specifications:** `specification/components/model-results.md` defines the closed API, localisation and chart settlement. The supplied `results-specification` package is a draft proposal. Its single-model page, shared component contracts and confusion-matrix specialisation informed this draft. Their shared display rules are in [Results presentation](../results-presentation.md).
- **Supported entry points:** View Results replaces the provisional visit with the numbered route. The builder still declares a fallback Step 6 template and the current component has a `headingLevel` API. The new page-level rules apply to supported results routes. Account for the fallback and any API retirement explicitly during plan review.
- **Relevant implementation:** `src/features/results/app-model-results.ts:956,1052–1160` composes results; `src/features/results/results-view-model.ts:152–194` distinguishes pooled and fold values. `src/types/model-evaluation.ts:21–107,135–158` carries saved metrics, counts, curves and provenance. `src/features/models/training/evaluation-mapper.ts:183–199` already saves binary precision–recall data from ranking scores. The pinned release exposes classifier reports, curves and diagnostics through its public declarations and prose.
- **Tests and commands:** `tests/results-view-model.test.ts`, `tests/model-results.e2e.ts`, `tests/results-probability.e2e.ts`, `tests/a11y.e2e.ts` and the existing results stories exercise formatting, availability, persistence, the router and keyboard use. Baseline unit run is recorded in the handoff.
- **Web guidance:** `responsive-table`, `html`, `accessibility` support native row and column headers, named local overflow and controls with native labels. Use a button with conditional mounting for Section Details. Place chart data tables directly inside Details. Use native `details` for the glossary.
- **Visual reference:** [Binary One-Shot](../mockups/03-7a_results-binary-one-shot.html) and [multiclass Cross-Validation](../mockups/03-7b_results-multiclass-cross-validation.html), interactive HTML drafts with sample charts and populated details. The [binary ranking-only example](../mockups/03-7c_results-binary-ranking-only.html) shows saved ranking evidence and explicit unavailable probability states. `03-7_train-models-5-results.html` still covers the current layout and states. The expanded mockups are visual review drafts. Keep the existing informative chart encodings and control semantics when porting the new layout.
- **Domain skills:** `lit-component-implementer` for T1–T3.
- **Assumptions requiring verification:** Recommendations in the decision table remain provisional. Obtain confirmation that the Phase 6 and 7 sections stay independent and resolve their insertion points before submitting.

## Technical decisions

| Decision                         | Chosen approach and rationale                                                                                                                                                                                                    | Rejected alternative / trade-off                                                                                                   |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Q1. Classification display scope | Proposed: deliver a numbered view change and separate comparison plan. Keep existing tuning and internals work in its own plans and use its documented insertion points.                                                         | Combining those phases reopens their APIs and dependencies.                                                                        |
| Q4. Headline                     | Proposed: show pooled held-out balanced accuracy and macro-F1 in both overviews. Give fold-mean balanced accuracy and fold spread separate, distinctly labelled detail values.                                                   | Preserve route-specific headlines with explicit aggregation labels. This minimises a change to the single-model teaching sequence. |
| Q5. Confusion                    | Use the semantic confusion table in Summary and preserve the existing binary outcomes and multiclass Classee visuals in Details. Use the supplied white–teal–blue magnitude scale and semantic matrix structure specified below. | Remove existing graphics entirely, or make the attached palette normative.                                                         |
| Q7. Existing outputs             | Keep all existing results. The ranking-only draft also illustrates a possible binary precision–recall display using saved points. Confirm inclusion of this new presentation separately.                                         | Expand scope when an indispensable capability and its upstream interface are agreed.                                               |
| Q8. Disclosure state             | Proposed: sections start collapsed on each visit. Preserve the threshold and class filter through the current results preference owner.                                                                                          | Save the expanded state per run, or reset all controls on a fresh visit.                                                           |

### Interfaces and behaviour

- Adopt the page-level section markup, metric presentation and preview rules in [Results presentation](../results-presentation.md). Apply its figure, axis, sizing and data-table rules. For each tile, use the [Metric Tile](../components/metric-tile.md) contract and verify its article is available through the Help route.
- Reuse the connected `app-model-results` host, its `modelNum`, `headingLevel` and `whenSettled()` API, and the existing concepts of presentational labels and data. Maintain closure of existing element APIs. Compose the sections with private Lit templates and local state. A proposed new shared helper, output interface or element requires an explicit API decision and concrete authorised call sites.
- Give each section a stable Summary and an independent native Details button with a contextual name. Mount Details only on activation and set `aria-controls` while the target exists. On collapse, remove Details and dispose of chart resources. Keep focus on the button, restore it if a focused child is removed, and ignore late work from a superseded run. `whenSettled()` waits for the current visible presentation only. Contextual terms and chart interpretation belong to [Comprehensive Help Documentation](comprehensive-help-documentation.md) and its corpus. The preview-only terms disclosure is removed. Preserve access to the existing definitions until the corresponding Help entries are published and linked.
- **Training Summary:** keep dataset, target, model and evaluation method easy to find. Use `.chiclet.chiclet-mono` for the literal target column identifier and the default chiclet for its data type. Put class totals, selected feature names and count, hyperparameters, exact train/test row counts, per-fold CV counts and the saved duration in Details. Use the existing saved partition counts, label overlapping CV training rows as per fold and surface an explicit unavailable state for absent historical metadata.
- **Overview:** show held-out balanced accuracy and Macro-F1 using the chosen aggregation. Keep every existing **More metrics** result in a native captioned table in `.results-section-details`. Group rows under Classification Performance (accuracy, balanced accuracy, Macro-F1 and MCC), Ranking Performance (ROC-AUC and average precision) and Probability Quality (log loss, Brier score and ECE). Keep the matching majority-class accuracy reference, named unavailable states and the existing diagnostic warning in Details when training balanced accuracy exceeds held-out balanced accuracy by at least 10 percentage points. Use a single Overview Details table with scoped row-group headings and a visually hidden caption. Label test-split, pooled and fold-mean measures distinctly.
- **Fold Scores:** Put the balanced-accuracy chart and available labelled baseline rules in Summary. Put per-partition scores and timings, CV mean, sample SD and available IQR in Details. A saved One-Shot test partition can still be shown with its valid reference. Label SD and IQR as held-out fold variation.
- Put the confusion matrix in Class Predictions Summary for both task types. Keep existing error strips and class evidence in Details.
- **Class Predictions:** keep both the binary outcome strips and multiclass Classee plot in Details with the existing per-class precision, recall, F1 and supports. Preserve the current all-class metrics table. The matrix's actual-row filter keeps all predicted columns and does not erase any class metrics.
- **Probabilities & Threshold:** Place the existing scored-probability histogram in binary Summary. Put the native cutoff input and TP/FP/TN/FN counts, sensitivity and false-positive rate in Details. Style the input with the shared results control group and mark the selected cutoff on the Summary histogram. Label the positive class and distinguish the temporary threshold view from the saved model scores. Saved binary ranking observations can be available for a decision function when the probability explorer is unavailable. An optional precision–recall display is a proposed presentation of saved points.
- **Calibration:** Keep the existing reliability plot, frequency histogram and bin table in Details. The reliability plot is square with labelled axes, guides at the labelled ticks and a dashed identity line. The frequency histogram uses a wider aspect ratio with a labelled count axis. Preserve binary observed positive rate, multiclass top-label accuracy, empty-bin gaps, counts and the original binning. Show the saved ECE alongside its calibration interpretation and the reason when unavailable.

#### Confusion matrix

Adopt the matrix presentation from the supplied `components/confusion-matrix.md`. Reuse the existing saved evaluation and `app-confusion-matrix` integration. The imported draft metric IDs and renderer registration are illustrative. This work exposes saved counts and formats them for learners.

- Use the saved held-out K × K counts and canonical class identities. Use One-Shot test counts or pooled CV counts, validating count shape, values, totals and saved class mapping before display. Show a named unavailable state for empty or malformed inputs. Recover a legacy binary positive class only from documented immutable training metadata. Use positive first on both axes and show the actual and predicted labels and TP, FN, FP and TN. Multiclass uses actual rows, predicted columns and the original class order. Divide each cell by its actual class support, show the percentage first and the raw count second, and show support in the row heading. A zero-support row remains visible with **Undefined** and **0 rows**, a neutral fill and an accessible reason. A true zero in a non-empty row displays 0%; a positive share below the display precision displays <0.1%.
- Use a native table with an evaluation-scope caption and grouped **Actual class** and **Predicted class** headers. Keep `.confusion-matrix`, `.confusion-cell` and `.not-confused`. Each cell references all four header IDs. The diagonal is based on class identity and uses a bold value and an inset outline explained by a short key. Keep all predicted columns and full-matrix scales when filtering actual classes. For more than 20 classes, default to the 20 largest actual-class supports with ties broken by canonical order, and render selected rows in canonical order.
- Use three sRGB stops at 0, 0.5 and 1: white (`--surface`, `#fff`), teal (`--teal-500`, `#14b8a6`), and blue (`--blue-600`, `#2563eb`). Interpolate each channel linearly between neighbouring stops and round half up. Binary colours use each count divided by the full matrix maximum, with legend ticks 0, half the maximum and the maximum. Multiclass uses the unrounded row share and a fixed 0%–50%–100% legend. Colour intensity represents magnitude for every defined cell, including errors. Undefined cells use neutral colours.
- Set cell foreground to the higher-contrast selection of black (`--model-swatch-ink`) or white, choosing black on ties. Require 4.5:1 for every text item in each cell. Apply numeric computed colours via validated CSSOM values within the component's style boundary. Keep values, labels and diagonal outlines legible with forced colours and in print. The table represents the heatmap directly and supplies its data semantics.
- Examples for verification include binary axes saved in reverse order, different multiclass row supports, a zero-support class, the colours at t = 0, 0.25, 0.5, 0.75 and 1, every header association, a large class filter and forced colours.

## Specification changes

- [ ] `specification/results-presentation.md` — reconcile shared requirements with accepted decisions and update the status and index when implementation evidence supports it.
- [ ] `specification/charts.md` and `specification/components/metric-tile.md` — record the adopted results chart structure and the Help links for the implemented tiles.
- [ ] `specification/workflow-steps.md` §3.6 — state the accepted section order, metric labels, applicability, resource states and disclosure behaviour; status partial → partial.
- [ ] `specification/components/model-results.md` §§2–9 — document render ownership, accepted API and UI persistence, the page-level heading contract, confusion presentation, named states and examples; status implemented → implemented after code and docs match.
- [ ] `specification/state-and-storage.md` §5 — reconcile legacy More metrics and chosen persistence with the new disclosures; status draft → draft.
- [ ] `specification/FUTURE.md` — reconcile deferred metrics, split configuration or new diagnostics with accepted scope.
- [ ] `specification/README.md`, `specification/HUMAN.md` and affected visual references — align status and retire stale styling entries only after the new references supersede them.

## Implementation tasks

### T1 — Recompose the saved numbered overview

- **Depends on:** None
- **Risk:** needs care — resource and navigation states depend on the same host as the changed content.
- **Likely files:** `src/features/results/app-model-results.ts`, `src/features/results/app-model-results.stories.ts`, `src/features/results/app-results-summary.ts`, `src/features/results/app-results-summary.stories.ts`, `src/features/results/results-view-model.ts`, `src/features/results/result-term-copy.ts`, `src/styles/results.styles.ts`, `tests/results-view-model.test.ts`, `tests/model-results.e2e.ts`
- **Must not touch:** `src/features/models/training/`, `src/workers/`, `vendor/`, `bun.lock`
- **Implementation:** Build the accepted summary and Details composition in the current host and update its labels and view models. Preserve existing outcomes for failed or missing results and keep active Summary mounted during internal state changes.
- **Acceptance criteria:**
  - [ ] SMR-01. The wizard's View Results action opens the numbered route. The numbered page uses one page heading and a short h2 title plus a purpose description for each results section.
  - [ ] SMR-02. A fixture with differing pooled and fold-mean values shows the correct result under each label. A finite zero is visible. Legacy and read-error paths remain actionable. Every existing scalar metric, training observation, duration and baseline remains available with its interpretation or named state.
  - [ ] SMR-03. Closed Details have no chart DOM, listeners, observers or requests. Expand, collapse and switch results repeatedly without lost focus, duplicates or stale content.
- **Verification:** `bun test tests/results-view-model.test.ts`, `bun run test:e2e tests/model-results.e2e.ts`, `bun run test:stories`.
- **Progress:** [ ] Not started

### T2 — Present class errors and score evidence

- **Depends on:** T1
- **Risk:** needs care — saved class mapping, probability and ranking capability, overflow and component disposal have distinct edge cases.
- **Likely files:** `src/features/results/app-model-results.ts`, `src/features/results/app-model-results.stories.ts`, `src/features/results/app-confusion-matrix.ts`, `src/features/results/app-confusion-matrix.stories.ts`, `src/features/results/results-view-model.ts`, `src/styles/results.styles.ts`, `tests/model-results.e2e.ts`, `tests/results-probability.e2e.ts`, `tests/a11y.e2e.ts`
- **Must not touch:** `src/features/models/training/`, `src/types/model-evaluation.ts`, `vendor/`
- **Implementation:** Compose the existing error, fold, threshold and calibration elements at the agreed summary/detail levels. Connect saved precision–recall if elected in Q7. Follow the confirmed palette and scoped style limits.
- **Acceptance criteria:**
  - [ ] SMR-04. Counts, class orientation, zero support and >20-class filtering agree with the saved class IDs and test results. Expanded class metrics preserve the same scope.
  - [ ] SMR-05. Threshold, curves and calibration use their own availability conditions. Unavailable probabilities do not block confusion results or other valid scores. Controls reopen with the agreed preferences.
  - [ ] SMR-06. Native table navigation, keyboard path, long labels, RTL, forced colours and narrow widths preserve readable values and meaningful focus. Co-located stories cover changed variants and states with usage guidance.
- **Verification:** `bun run test:e2e tests/results-probability.e2e.ts`, `bun run test:e2e tests/a11y.e2e.ts`, `bun test tests/style-tokens.test.ts`, `bun run test:stories`.
- **Progress:** [ ] Not started

### T3 — Sync specification and verify normal entry points

- **Depends on:** T2
- **Risk:** routine
- **Likely files:** `specification/results-presentation.md`, `specification/charts.md`, `specification/components/metric-tile.md`, `specification/workflow-steps.md`, `specification/components/model-results.md`, `specification/state-and-storage.md`, `specification/FUTURE.md`, `specification/HUMAN.md`, `specification/README.md`, `specification/visual-design.md`, `tests/visual-parity.e2e.ts`
- **Must not touch:** `specification/mockups/mockups.css`, `vendor/`
- **Implementation:** Reconcile all listed specification changes and validate the approved visual references. Add parity coverage following promotion of the corresponding styling reference.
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

- **Blocking:** Maintainer decisions remain open.
  - Q1. How should the new results work relate to the existing Phase 6 model-internals and Phase 7 tuning plans?
  - Q4. Which aggregation should lead each overview? The app currently leads with fold-mean balanced accuracy on the single-model page and uses pooled held-out scores in the comparison table.
  - Q5. Confirm the revised matrix and figure previews visually before independent plan review.
  - Q7. Should the saved binary precision–recall curve be shown in V1 as previewed, alongside the current scalar ranking metrics?
  - Q8. Which details should the page remember after a reload?
- **Non-blocking:** Draft styling is with the maintainer, who wants to style the HTML before an independent plan review. If Q7 adds a missing diagnostic, specify its upstream contract before submitting dependent integration work.

## Escalations

None.

## Review fixes

None.
