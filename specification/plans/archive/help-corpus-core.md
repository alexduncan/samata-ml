# Help corpus for the workflow, results and shared concepts

**Status:** archived | **Updated:** 2026-12-04T02:06:51Z
**Authors:** Claude Code (claude-opus-5-5), Codex (GPT-6) | **Created:** 2026-11-26T18:45:17Z
**Verified by:** Codex (GPT-6) | **Verified:** 2026-12-04T01:36:10Z | **Verification:** approved
**Verified hash:** sha256:981c6697834105f292329b6186e836cad98fba3ef818af350915124cde293a00
**Implementation verified by:** Codex (GPT-6) | **Implementation verified:** 2026-12-04T02:06:51Z

**History:** [history/help-corpus-core.md](history/help-corpus-core.md)

## Goal

**Current behaviour:** The [Help platform](comprehensive-help-documentation.md) publishes the Help index, workflow guides and exemplar model and concept articles. [Results fixes](results-fixes.md), landed at `15ea0b2`, publishes the Metrics hub and four tile topics. Fourteen articles have current independent acceptances. The proposed `::terms` directive and the two results guides are absent.

**Target behaviour:** Publish the remaining workflow guides, two task-oriented guides for reading results, and the shared concepts below. Both results guides reuse the app vocabulary from `RESULT_TERM_COPY`.

**Why:** Learners can follow the existing interface, interpret its output and investigate unfamiliar terms without leaving the app.

## Scope

**In scope**

- Three workflow guides, two results guides and fifteen shared concept articles.
- A results terms directive, the build/audit contracts around it, and matching specifications and templates where needed.

**Out of scope**

- Adding controls, altering live results labels or computations, model/option articles and modal history.
- Creating individual metric topics beyond the already published tile topics.

**Constraints and invariants**

- Preserve the existing routes, labels, Help links and fourteen current acceptances. Concepts live under the existing Concepts section, and live results tiles continue linking to their existing topic routes.
- Keep British English, existing Help archetype rules, WCAG 2.2 AA and the fragment sanitiser. Follow `write-help` and `review-help` in independent contexts. Record current acceptance for each new article before its task completion. Keep lock mutation serial.
- Explain behaviour using installed facts and current Samata specifications. Keep all computation in web-ml. The results guides describe the views shipped by `results-fixes`.

## Required reading

- `specification/help-documentation.md` §§3–10, 12 and `specification/templates/help/` — writing, route, directive and review rules.
- `specification/workflow-steps.md` §§1–4 and `specification/results-presentation.md` — real workflow, results, metrics, and side-by-side comparability.
- `specification/content-and-i18n.md` §Static Content — fragment compilation and authoritative terminology.

## Codebase context

- **Relevant specifications:** `specification/help-documentation.md`, `specification/content-and-i18n.md`, `specification/workflow-steps.md`, `specification/results-presentation.md`.
- **Relevant implementation:** `scripts/help/article-sources.ts` validates path archetypes, `scripts/help/markdown-directives.ts` owns the token registry, `scripts/help/lock.ts` uses `articleFactsBundle`, `scripts/help/audit-report.ts` computes `--since` impact, and `src/features/results/result-term-copy.ts` exposes the app's term inventory. `src/router/help-routes.ts` owns live fixed destinations and remains unchanged.
- **Tests and commands:** `tests/build-content.test.ts`, `tests/help-facts.test.ts`, `tests/help-audit-cli.test.ts`, `tests/help-rules.test.ts`, `tests/help-audit.test.ts`, `tests/content.e2e.ts`, `tests/a11y.e2e.ts`. The baseline strict Help audit passes with fourteen reviewed routes.
- **Web guidance:** Accessibility semantics for the generated glossary. Use the fragment policy’s native list markup, with visible term names and expansions.
- **Visual reference:** Existing Help prose and content dialog, with no new styles or controls.
- **Domain skills:** `write-help` and `review-help` for T2–T6.
- **Assumptions requiring verification:** None.

## Technical decisions

| Decision           | Chosen approach and rationale                                                                                                                                                                         | Rejected alternative or trade-off                                                  |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Results archetype  | Allow `workflow` at exactly `/help/metrics/understanding-results` and `/help/metrics/comparing-models` as workflow guides within the Metrics section. All existing path rules remain.                 | A metric article has one measure and would give the guides a misleading structure. |
| Vocabulary source  | Select term copy using the app’s result-surface semantics. The two guides use one generated glossary list apiece, while the accepted Metrics hub and four tile articles retain their current content. | Copying the terms into both new guides introduces drift.                           |
| Editorial sequence | Deliver workflow and results guidance before the concept batches. Every new topic has a current independent acceptance.                                                                               | A single oversized authoring batch obscures review evidence and slows rework.      |

### Interfaces and behaviour

- `::terms[single]` is valid only on `/help/metrics/understanding-results`; `::terms[comparison]` is valid only on `/help/metrics/comparing-models`. Exactly one matching directive per guide. Compiler rejects other arguments, duplicates and use in other articles through `HELP-MD-1`; the two guides require the matching directive through `HELP-TERMS-1` (audit, error). Preserve the standard block layout rule. Build requires no new package.
- Include the `both`, `single`, `cross-validation` and `binary` tags in the single-run guide, and the `both` and `comparison` tags in the comparison guide. Preserve inventory insertion order and spellings. Render a native `<ul>` with each name or expansion in `<strong>` and its definition in the same `<li>`, using existing escaping and Help fragment sanitisation. Render an available expansion as visible `Expansion (Term)` unless it equals the term. Treat definitions as plain text. The generated list is excluded from prose-only lint, as other generated Help blocks are.
- Hash exactly the selected ordered terms and displayed fields as that guide's `factsHash` input, with irrelevant entries omitted. Other article facts hashes retain their existing contract, including `none`. When `src/features/results/result-term-copy.ts` changes, `bun run audit:docs --since <ref>` includes the two guides in its conservative impact list. A changed displayed term or definition stales the applicable guide even without authored Markdown changes.
- Existing router support resolves the new indexed topics, preserves Help-to-Help replacement history, and needs no additional fixed route. Provide descriptive links from guide to related existing Help articles. Generated list headings sit in the authored guide under a meaningful H2.

## Specification changes

- [x] `specification/help-documentation.md` §§4, 6, 8, 9 and 11 — document the exact path exceptions, directive, rule `HELP-TERMS-1`, source hashes and maintenance trigger. Keep the standard partial pending model corpus closure.
- [x] `specification/content-and-i18n.md` §Static Content — document generated results terminology in the two guides, with the Metrics hub and existing tile topics preserved.
- [x] Decision checklist — `HELP_ROUTES` stays stable. Published Help paths come from the index. `bun run audit:docs --since main` identifies touched generated facts and UI surfaces. This plan adds no app controls or labels and changes no worker, persistence or upstream API.

## Implementation tasks

### T1 — Compile generated results terminology

- **Depends on:** None
- **Risk:** needs care — rendering and facts hashes must agree.
- **Likely files:** `scripts/help/`, `tests/build-content.test.ts`, `tests/help-audit-cli.test.ts`, `tests/help-facts.test.ts`, `tests/help-rules.test.ts`, `tests/help-audit.test.ts`, `specification/help-documentation.md`, `specification/content-and-i18n.md`
- **Must not touch:** `src/features/results/`, `src/router/`, `content/en/help/metrics/`, `content/help-docs.lock.json`
- **Implementation:** Implement the path exceptions, directive, generated-term rendering, rule parity, impact and hash contracts above. Sync the specification changes in this task. Use test-owned article fixtures until T3.
- **Acceptance criteria:**
  - [x] CORE-TERMS-1. The respective term inventory, ordered labels, expansions and definitions render as escaped glossary lists. Malformed, duplicate, wrong-surface or misplaced directives fail, and the audit rejects a results guide with no matching directive.
  - [x] CORE-TERMS-2. A change to a selected definition stales its guide; a term used by only the other view leaves the guide's digest stable. Existing published locks and route requirements pass untouched. Impact reports terms-dependent guides when copy changes.
- **Verification:** `bun run check` / `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run lint`
- **Progress:** [x] Completed (2026-12-04T01:44:36Z)

### T2 — Publish guides for the remaining workflow steps

- **Depends on:** T1
- **Risk:** routine
- **Likely files:** `content/en/help/inspect-data.md`, `content/en/help/set-target.md`, `content/en/help/training-progress.md`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `content/en/help/select-features.md`, `content/en/help/configure-model.md`, `content/en/help/training-setup.md`
- **Implementation:** Publish `/help/inspect-data`, `/help/set-target` and `/help/training-progress` using the workflow archetype. Ground instructions in workflow §§1–3.3/3.5. Use bundled Iris for examples. Explain what to inspect before choosing data, choosing a predictable target without leakage, and what to do while a worker is running or when it stops. The existing three workflow guides already passed independent review and keep their current copies. Lock and obtain an independent review/acceptance of the three additions.
- **Acceptance criteria:**
  - [x] CORE-WORKFLOW-1. All three routes appear as root Help children and compile with real displayed labels and no broken links. The examples follow available controls and the named data. The strict audit accepts their current locks.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T01:51:03Z)

### T3 — Publish guides for reading results

- **Depends on:** T2
- **Risk:** needs care — describe actual results and comparability on the landed UI.
- **Likely files:** `content/en/help/metrics/understanding-results.md`, `content/en/help/metrics/comparing-models.md`, `content/help-docs.lock.json`, `tests/content.e2e.ts`
- **Must not touch:** `src/features/results/`, `src/router/`, `content/en/help/metrics/index.md`, `content/en/help/metrics/balanced-accuracy.md`, `content/en/help/metrics/macro-f1.md`, `content/en/help/metrics/expected-calibration-error.md`, `content/en/help/metrics/instance-agreement.md`
- **Implementation:** Explain what held-out and refitted results mean, interpreting the actual saved metric tiles and detail views, when evaluation strategies support a comparison, and practical equivalence. Name a bundled dataset and a reproducible action for each guide. In each, add the matching generated terms list and contextual links to the existing Metrics topics or the training setup guide. Extend the production Help test for these routes, preserving the existing results Help assertions. Lock and obtain independent acceptance.
- **Acceptance criteria:**
  - [x] CORE-RESULTS-1. Both guides are generated children of Metrics. They render the matching app terms and descriptive Help links in the production Help dialog. Existing Metrics Help destinations and their accepted hashes remain current.
  - [x] CORE-RESULTS-2. Results descriptions match the released views, including scope of held-out rather than refit scores, mixed protocol limits and practical equivalence. Both current review locks pass the strict audit.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run test:e2e tests/content.e2e.ts` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T01:53:52Z)

### T4 — Publish training and generalisation concepts

- **Depends on:** T3
- **Risk:** routine
- **Likely files:** `content/en/help/concepts/regularisation.md`, `content/en/help/concepts/solvers-and-gradient-descent.md`, `content/en/help/concepts/stopping-tolerance.md`, `content/en/help/concepts/overfitting-and-underfitting.md`, `content/en/help/concepts/random-seed.md`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `content/en/help/concepts/sigmoid.md`
- **Implementation:** Write the five concept articles using the concept template, appropriately grounded source links and named bundled sample examples. Each explains the idea, a practical consequence, and a likely misconception; link to existing guidance. Lock and obtain independent acceptance.
- **Acceptance criteria:**
  - [x] CORE-CONCEPTS-1. All five named concepts appear under Concepts with required sections, accessible links, reproducible examples and independently accepted current locks.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T01:58:31Z)

### T5 — Publish model-building concepts

- **Depends on:** T4
- **Risk:** routine
- **Likely files:** `content/en/help/concepts/class-weights-and-imbalance.md`, `content/en/help/concepts/distance-metrics.md`, `content/en/help/concepts/prior-probability.md`, `content/en/help/concepts/smoothing.md`, `content/en/help/concepts/kernels.md`, `content/en/help/concepts/impurity.md`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `content/en/help/concepts/sigmoid.md`
- **Implementation:** Write the six concept articles using the same acceptance process as T4. Clearly distinguish family behaviour from Samata policy and keep choices, ranges and defaults in generated facts articles.
- **Acceptance criteria:**
  - [x] CORE-CONCEPTS-2. All six named concepts appear under Concepts with required sections, accessible links, reproducible examples and independently accepted current locks.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T02:00:55Z)

### T6 — Publish data and evaluation concepts

- **Depends on:** T5
- **Risk:** routine
- **Likely files:** `content/en/help/concepts/multiclass-strategies.md`, `content/en/help/concepts/data-leakage.md`, `content/en/help/concepts/stratified-splitting.md`, `content/en/help/concepts/probability-calibration.md`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `content/en/help/concepts/sigmoid.md`
- **Implementation:** Write the four concept articles using the same acceptance process as T4. Verify the three workflow routes, two guide URLs and fifteen concepts in the production index. Review Help impact before closure. Keep earlier Help acceptances current.
- **Acceptance criteria:**
  - [x] CORE-CONCEPTS-3. All four named concepts appear under Concepts with required sections, accessible links, reproducible examples and independently accepted current locks.
  - [x] CORE-CLOSE-1. The production build contains all twenty new topics, existing topics remain available, and the strict audit has zero stale or unreviewed articles.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run audit:docs --since main` / `bun run build` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T02:03:24Z)

## Verification and definition of done

- [x] All task acceptance criteria are met and the scope matches the accepted plan.
- [x] `bun run check`, `bun run lint`, `bun run content:check`, `bun run build`, `bun run audit:docs --require-reviewed` and the relevant browser checks pass with no new failures.
- [x] The compiled guides and concepts follow existing accessible Help semantics, fragment and CSP rules; independent editorial evidence records the scores and stronger manual checks for any added plots.
- [x] Every item under _Specification changes_ is ticked and the existing fourteen acceptances remain current.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:** New concept terminology may flag first mentions in accepted articles (`HELP-LINT-8`). Record meaningful warnings and keep revisions to previously accepted articles out of scope unless the user expands it. Model corpus and UI entry-point plans own their respective routes and surfaces.

## Escalations

None.

## Review fixes

None.
