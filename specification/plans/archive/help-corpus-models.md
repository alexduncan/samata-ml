# Help corpus for model families, classifiers and settings

**Status:** archived | **Updated:** 2026-12-04T02:24:57Z
**Authors:** Claude Code (claude-opus-5-5), Codex (GPT-6) | **Created:** 2026-11-26T18:45:17Z
**Verified by:** Codex (GPT-6) | **Verified:** 2026-12-04T01:41:18Z | **Verification:** approved
**Verified hash:** sha256:580363fecd92a596bc7b8ac802af252776781dc947b1678c9df56745aa21b0af
**Implementation verified by:** Codex (GPT-6) | **Implementation verified:** 2026-12-04T02:24:57Z

**History:** [history/help-corpus-models.md](history/help-corpus-models.md)

## Goal

**Current behaviour:** At `15ea0b2`, the [Help platform](comprehensive-help-documentation.md) has an accepted Models index, Neural networks family and Activation function article. The `content/help-docs.lock.json` pending list has eight classifiers and 39 exposed option pairs. `bun run audit:docs --require-reviewed` reports 14 reviewed Help articles, zero stale locks and zero pending reviews. Logistic Regression still has a separate legacy model description.

**Target behaviour:** Publish the remaining five family articles, all eight model articles and 39 option articles. Readers can browse families, choose a classifier and follow the generated settings list to explanations of the options available to them. Each new article has a current independent acceptance and the pending model and option lists are empty for the installed release.

**Why:** Learners can compare approaches and make informed settings choices using guidance that remains grounded in the live application. The published model articles supply the destinations for the separate [Help entry points plan](../help-entry-points.md).

## Scope

**In scope**

- Base-locale model Help Markdown and any useful co-located figures, split into the six family batches below. Each batch removes its own now-documented pending entries through `docs:lock` and records editorial acceptance through `docs:accept`.
- Preserve the two existing Logistic Regression learning links in the new article. Keep the legacy source and its existing callers until the Help entry points plan migrates those callers.

**Out of scope**

- UI, Help routing or fixed-link changes, model computation, build or audit logic, new upstream capabilities, translations, and articles for currently hidden models or options. Core concepts and generic workflow/results guides remain with [help-corpus-core](../help-corpus-core.md).

**Constraints and invariants**

- Base the prose on installed `web-ml` 0.3.0 and Samata’s exposed configuration. Use `bun run audit:docs --facts <model-id>[.<option>]` for writer and reviewer evidence under §8. Only `codebase-scout` reads the installed or canonical upstream public assets as allowed by `AGENTS.md`. Keep defaults, allowed values, choices and dependencies in their generated blocks.
- Follow the fixed routes and exact archetype/front matter rules below. Preserve every existing accepted article, including Activation function and the Neural networks family article. In particular, adding children must leave the parent’s authored bytes and current accepted facts hash intact.
- Use `write-help` for authors and `review-help` for independent reviewers. Both use `specification/help-documentation.md` §§5–10 and §12. Keep authored Markdown and facts relocks serial. The author relocks the whole family batch and the reviewer accepts the passing routes in a fresh context. Resolve any held articles and obtain current acceptance before completing the batch. Keep pending coverage for future batches until their publications validate.
- Use plain British English, named bundled samples and grounded examples. Keep formulas in the standard’s mathematical disclosure. Cite scientific sources for claims the facts bundle does not supply. Use a trained, representative comparison only where the current app exposes the described choices. Explain data requirements and trade-offs, particularly where classifying the sample takes different preparation or the model is a poor fit. Reference exact UI labels only with the standard’s directive and a verified `surfaces` file. Apply the standard's SVG and accessibility rules to any added figure.

## Required reading

- `specification/help-documentation.md` §§3–10 and 12 and `specification/templates/help/{model-family,model,hyperparameter}.md`.
- `specification/workflow-steps.md` §§3.1–3.4 and `specification/sample-datasets.md` — current learner controls, setup and named bundled examples.
- `specification/plans/archive/comprehensive-help-documentation.md` §Programme and scope — published exemplars, review locks and follow-up boundaries.

## Codebase context

- **Relevant specifications:** `specification/help-documentation.md` §§3–4, 8–12 and `specification/content-and-i18n.md` §Static Content. Family and model parent articles must compile with their new options in the same batch.
- **Relevant implementation:** `scripts/help/article-sources.ts:57–99,273–303` defines canonical kebab case, path shapes and family membership. It infers a model’s classifier ID from its route and accepts `option` and `models` in hyperparameter front matter only. `scripts/help/coverage.ts:20–53,60–104` applies the exposure filter and coverage ratchet. `scripts/help/option-facts.ts:47–106,270–325` supplies the generated settings and fact rows. `scripts/help/lock.ts` owns hash and pending list writes. The legacy `content/en/models/logistic-regression.md` provides the YouTube and IBM links that must survive migration.
- **Installed source authority:** The scout verified v0.3.0 catalogue schema, index and eight classifier records, independently checked `dist/index.d.ts` and the public option declarations for every family, and public `specification/public-api/{models,hyperparameters}.md`. The canonical upstream checkout at `1080178` is newer. Its Bayesian prior, MLP early-stopping and Logistic multiclass changes are outside the installed release. The verified model/option map below uses the installed contract.
- **Tests and commands:** `tests/help-coverage.test.ts`, `tests/help-facts.test.ts`, `tests/build-content.test.ts`, `tests/content.e2e.ts`. The strict audit passed at `15ea0b2` with fourteen accepted routes. Build validation, generated facts and tests provide type, fragment, CSP and coverage checks. Reviewers verify fitness, accuracy, accessibility and reproducibility per article.
- **Web guidance:** None. The existing compiler and presentation consume the standard article archetypes and directives.
- **Visual reference:** Existing Help prose in the Content Modal, including the accepted Activation function article. This work adds no app styling or components.
- **Domain skills:** `write-help` and `review-help` for T1–T6.
- **Assumptions requiring verification:** None.

## Technical decisions

| Decision                     | Chosen approach and rationale                                                                                                                                                                                                                                             | Rejected alternative or trade-off                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Option URL placement         | Put options at the family level only for the same meaning across the installed family. Use classifier-level routes for classifier-specific or differing options. This includes model-scoped Bayes pages where the option is not shared across all three installed models. | Combining Bernoulli and Multinomial pages would obscure how the rules work across the whole Bayes family. |
| Generated settings and facts | Use the standard `::model-settings` and `::option-facts` directives. Use `::children[model]` in the family and `::children[hyperparameter]` in its optional shared-settings section where useful.                                                                         | Handwritten choices or limits would become stale as the app or library changes.                           |
| Editorial batches            | Publish and independently accept a family, its models and its options together. Use current accepted source bytes for the existing Neural networks parent and Activation page.                                                                                            | Incremental per-file publication can leave incomplete navigation or a stale lock.                         |
| Legacy migration             | Include the two learning links in Logistic Regression’s new Further reading section, leaving the legacy file intact for its current route.                                                                                                                                | Removing the legacy route here would break current Model Description callers.                             |

### Interfaces and behaviour

- In the table, each family uses `content/en/help/models/<family>/index.md` and the model uses `content/en/help/models/<family>/<model-id>.md`. For a listed option path append `.md` to `content/en/help/models/<family>/` plus the given suffix. The published URLs use the same path segments without `index.md` or `.md`.
- Supply all standard required H2s and directives for each archetype. A hyperparameter article declares its exact catalogue `option` key and the one exposed classifier listed in its table row as `models: [<id>]`. The case and spelling of keys come from `audit:docs --facts <model-id>` and the pending list; `C`, `l1Ratio` and `nNeighbors` illustrate key-to-slug differences. A model article has no `models` or `option` front matter.
- The 39 route suffixes below account for every pending exposed option once each. Keep family-level scope limited to the currently exposed classifier in front matter even where the installed family includes a hidden regressor. The existing Neural networks `activation` option is already covered and does not appear in the table.

| Family                    | Classifier                  | Family-level option suffixes                                                       | Model-level option suffixes relative to the family                                                               |
| ------------------------- | --------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `linear-models`           | `logistic-regression`       | `fit-intercept`, `learning-rate`, `max-iter`, `penalty`                            | `logistic-regression/c`, `logistic-regression/l1-ratio`, `logistic-regression/solver`, `logistic-regression/tol` |
| `neural-networks`         | `mlp-classifier`            | `hidden-layer-sizes`, `learning-rate`, `max-iter`, `random-state`, `solver`, `tol` | —                                                                                                                |
| `decision-trees`          | `decision-tree-classifier`  | `max-depth`, `min-impurity-decrease`, `min-samples-leaf`, `min-samples-split`      | `decision-tree-classifier/criterion`                                                                             |
| `nearest-neighbours`      | `k-neighbors-classifier`    | `metric`, `n-neighbors`, `p`, `weights`                                            | —                                                                                                                |
| `naive-bayes`             | `bernoulli-nb`              | —                                                                                  | `bernoulli-nb/alpha`, `bernoulli-nb/binarize`, `bernoulli-nb/fit-prior`, `bernoulli-nb/force-alpha`              |
| `naive-bayes`             | `gaussian-nb`               | —                                                                                  | `gaussian-nb/var-smoothing`                                                                                      |
| `naive-bayes`             | `multinomial-nb`            | —                                                                                  | `multinomial-nb/alpha`, `multinomial-nb/fit-prior`, `multinomial-nb/force-alpha`                                 |
| `support-vector-machines` | `support-vector-classifier` | `c`, `coef0`, `degree`, `gamma`, `kernel`, `tol`                                   | `support-vector-classifier/class-weight`, `support-vector-classifier/probability`                                |

- Each model page’s generated Settings list links to articles declared for that classifier. The authored prose guides a learner towards a useful experiment or explains why another option or model fits better. Keep the beginner path readable first and link to other existing articles by canonical Help path. This plan adds no fixed routes, public APIs, components, Worker messages or persisted state.
- Run `bun run content:check` and the regular `bun run audit:docs` during writing. Newly authored content legitimately lacks locks before `docs:lock`. After the batch is locked and independently accepted, run `bun run audit:docs --require-reviewed`. Confirm the family task removes precisely the named model and option keys. Verify committed Markdown, SVG and facts hashes after the pre-commit hook to catch drift.

## Specification changes

- [x] None — The Help standard already specifies the article routes, archetypes, generated facts and review policy. This content-only plan delivers coverage using those contracts. The lock records actual model coverage; maintain `specification/HUMAN.md` for any deferred model work or owner decisions discovered during execution.

Decision checklist. `bun run audit:docs --since main` checks changes to referenced Help sources. This plan adds published Help content, with generated links resolved by the index and no new user controls or labels. Scope is confined to the articles, figures and lock paths below. The type/build, route, coverage and current review checks and the installed-release provenance above are the verification evidence.

## Implementation tasks

### T1 — Publish linear models and Logistic Regression

- **Depends on:** None
- **Risk:** routine
- **Likely files:** `content/en/help/models/linear-models/`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `content/en/models/`, `vendor/`
- **Implementation:** Publish the family index, classifier article and eight options from the route map. Include both links from `content/en/models/logistic-regression.md` in an optional Further reading section. Use a named, bundled example such as Iris Flower Species and distinguish the classifier’s output from prediction of numeric measurements. Ground every solver and penalty constraint in the generated facts and app policy. Run the family lock and independent acceptance workflow.
- **Acceptance criteria:**
  - [x] CORPUS-MODEL-1. Ten new routes compile, the Models index lists the family, the generated Settings list reaches all eight applicable pages, both legacy links appear in the new classifier article, and the legacy file is unchanged.
  - [x] CORPUS-LOCK-1. All ten new routes have independent accepted current locks. Only `logistic-regression` and its eight option pairs are removed from pending by T1.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T01:52:26Z)

### T2 — Publish the Multi-layer Perceptron and its remaining settings

- **Depends on:** T1
- **Risk:** routine
- **Likely files:** `content/en/help/models/neural-networks/`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `content/en/help/models/neural-networks/index.md`, `content/en/help/models/neural-networks/activation.md`, `content/en/help/models/neural-networks/*.svg`, `vendor/`
- **Implementation:** Publish the classifier and six settings. Reuse the family overview and Activation function article through descriptive links. Explain useful comparisons and reproducibility with the current training controls. Use the installed facts for supported settings and the published Activation article for the established model example. Lock and obtain independent acceptance.
- **Acceptance criteria:**
  - [x] CORPUS-MODEL-2. Seven new routes compile, the existing family browser lists the new classifier, and its generated Settings list links to the six additions and the existing Activation function article. The two existing sources and current acceptances are preserved.
  - [x] CORPUS-LOCK-2. All seven new routes have independent accepted current locks. The MLP classifier and its six remaining option pairs are removed from pending.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T01:59:51Z)

### T3 — Publish decision trees and their settings

- **Depends on:** T2
- **Risk:** routine
- **Likely files:** `content/en/help/models/decision-trees/`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `vendor/`
- **Implementation:** Publish the family index, classifier and five options. Use the named sample with an accessible example of how splits make groups easier to distinguish and how a very deep tree can fit quirks. The `criterion` article belongs to the classifier, while the other four settings belong to the family. Lock and obtain independent acceptance.
- **Acceptance criteria:**
  - [x] CORPUS-MODEL-3. Seven new routes compile and generated lists reach the model and all five settings under their specified canonical paths.
  - [x] CORPUS-LOCK-3. All seven routes have independent accepted current locks. The decision tree classifier and its five option pairs are removed from pending.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T02:04:36Z)

### T4 — Publish nearest neighbours and their settings

- **Depends on:** T3
- **Risk:** routine
- **Likely files:** `content/en/help/models/nearest-neighbours/`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `vendor/`
- **Implementation:** Publish the family index, classifier and four options. Use the generated fact rows for the neighbours input and describe the role of actual fitting rows in the example. Samata’s UI row-count domain and the installed library’s fitting-row restriction are distinct. If a reader could hit that distinction in the example, use safe values and explain the context without copying a limit table. Guide learners to check how scaling, voting and choice of distance affect interpretation using source-backed prose. Lock and obtain independent acceptance.
- **Acceptance criteria:**
  - [x] CORPUS-MODEL-4. Six new routes compile and generated lists reach the model and all four settings. Examples use supported controls and do not imply that excluded test rows take part in voting.
  - [x] CORPUS-LOCK-4. All six routes have independent accepted current locks. The nearest neighbours classifier and its four option pairs are removed from pending.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T02:07:27Z)

### T5 — Publish Naive Bayes classifiers and their settings

- **Depends on:** T4
- **Risk:** needs care — classifiers differ in their intended inputs and in the installed prior and smoothing contracts.
- **Likely files:** `content/en/help/models/naive-bayes/`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `vendor/`
- **Implementation:** Publish the family index, three classifier articles and eight model-level option articles. Explain continuous measurements, binary indicators and count-like inputs separately. Choose examples from the bundled datasets and check the inputs and configuration against the installed facts. An illustrative example can compare how one would use the actual sample columns without implying all three models suit them. Preserve each model’s actual facts for priors and smoothing and use the exact model identifiers listed in the map. Lock and obtain independent acceptance.
- **Acceptance criteria:**
  - [x] CORPUS-MODEL-5. Twelve new routes compile, the family lists the three classifiers, and each Settings list reaches precisely its applicable model-level option pages in the route map.
  - [x] CORPUS-LOCK-5. All twelve routes have independent accepted current locks. The three Bayes classifiers and their eight option pairs are removed from pending.
- **Verification:** `bun run content:check` / `bun run audit:docs --require-reviewed` / `bun run check`
- **Progress:** [x] Completed (2026-12-04T02:11:27Z)

### T6 — Publish support vector machines and verify full model coverage

- **Depends on:** T5
- **Risk:** needs care — conditional kernel settings and optional probability estimates need clear scope.
- **Likely files:** `content/en/help/models/support-vector-machines/`, `content/help-docs.lock.json`
- **Must not touch:** `src/`, `scripts/`, `tests/`, `vendor/`
- **Implementation:** Publish the family index, classifier and eight options. Use the installed facts for kernel-dependent choices and their guide text, and explain calibration and training trade-offs where they are applicable. Lock and obtain independent acceptance. Compile the production content, verify generated links to all six families, eight classifiers and 40 documented option pairs including Activation, and check impact since `main` and the final lock.
- **Acceptance criteria:**
  - [x] CORPUS-MODEL-6. Ten new routes compile and generated lists reach the model and all eight settings. Examples follow the available controls and the installed model facts.
  - [x] CORPUS-LOCK-6. All ten routes have independent accepted current locks. The final lists of pending models and options are empty and the strict audit reports zero stale locks and zero unreviewed routes, even when other Help pages have landed since planning.
  - [x] CORPUS-NAV-1. The compiled Help index and generated child/settings links contain the five new family pages, eight classifiers and 39 option pages. The existing family and Activation routes remain intact. Check a representative browse flow from `/help/models` to a model and an option in the production Help modal.
- **Verification:** `bun run content:check` / `bun run audit:docs --since main` / `bun run audit:docs --require-reviewed` / `bun run build` / `bun run check` / `bun run lint` / `bun run test:e2e tests/content.e2e.ts` / representative production browse check
- **Progress:** [x] Completed (2026-12-04T02:21:43Z)

## Verification and definition of done

- [x] All task acceptance criteria are met. Eight newly documented classifiers and 39 newly documented option pairs leave both coverage lists empty.
- [x] All new articles have independent review evidence and acceptance, and the archived plan records any applicable figure and accessibility checks. `bun run audit:docs --require-reviewed` reports zero stale and unreviewed locks.
- [x] `bun run check`, `bun run lint`, `bun run content:check`, `bun run build` and `bun run test:e2e tests/content.e2e.ts` pass. Staged-file and landing gates enforce formatting.
- [x] Specifications and status index remain aligned. No unrelated content, code or existing accepted article is changed. The legacy Logistic Regression file stays available for the entry points plan.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:** Family writers may discover an editorial problem or an uncovered fact. Record the rule and exact routes and finish independent batches when possible. Keep pending entries visible for any undelivered content. The entry points plan owns legacy route retirement and app-facing migration.

## Escalations

None.

## Review fixes

None.
