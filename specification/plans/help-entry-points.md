# Contextual Help across the workflow

**Status:** ready-for-review | **Updated:** 2026-12-04T01:39:12Z
**Authors:** Claude Code (claude-opus-5-5), Codex (GPT-6) | **Created:** 2026-11-26T18:45:17Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

**History:** [history/help-entry-points.md](history/help-entry-points.md)

## Goal

**Current behaviour:** The [Help platform](archive/comprehensive-help-documentation.md) ships contextual Help for early workflow sections. [Results fixes](archive/results-fixes.md) already links four saved result tiles to their metric articles. Steps 1, 2, 3.5, 3.6 and 4 lack direct links to their respective guides; Target's current link opens the Help hub. Configure Model shows field hints without article links. Model Description still opens a separate transient dialog from a model card or the numbered results view.

**Target behaviour:** Reach each authored workflow or results guide from its corresponding screen. Show inline Help for a setting only when the index lists a matching article. Model Description opens the Help modal at a model or family topic.

**Why:** Learners can find explanations when deciding what to inspect, select, train or read. Published topics remain the authority for Help destinations.

## Scope

**In scope**

- Guide links on Column Details, Target, Training Progress, numbered results and Compare Results.
- Per-setting and fixed-note links in Configure Model from the Help index.
- Model Description migration from both callers, fallback and retirement of the old dialog after preservation of its content.

**Out of scope**

- Authoring the core/model corpus; [help-corpus-core](help-corpus-core.md) and [help-corpus-models](help-corpus-models.md) own that work. Breadcrumbs, Back trail and fragment navigation belong to [Help modal navigation](archive/router-help-history-and-dynamic-topics.md).
- Changes to result calculations, model settings policy, persistence or the vendor release.

**Constraints and invariants**

- Start T1 when the core corpus has landed with the five named guides and `/help/concepts/prior-probability`; start T3 when the model corpus has landed with model/family pages and the migrated Logistic Regression resource links. Confirm these dependencies against `main` and the strict audit. T2 is safe with a partial option catalogue.
- Reuse the native anchors, `ui-tooltip`, `helpLinkStyles` and routed Help overlay. Link text and names are localised; article descriptions come from the compiled index for per-setting links. Keep links outside field `aria-describedby` targets. Preserve reduced motion, forced colours, 320 CSS px reflow, RTL, focus return and ordinary keyboard/touch link activation.
- Preserve the four current Metric Tile Help links and any already published article or acceptance. The model/family fallback applies only to Model Description.

## Required reading

- `specification/COMPONENTS.md` §§3–10, `specification/components/tooltip.md`, `specification/visual-design.md` and `specification/decision-checklist.md`.
- `specification/components/sidepanel.md`, `specification/components/model-configuration.md`, `specification/components/model-results.md`, `specification/components/results-comparison.md` and `specification/components/content-modal.md`.
- `specification/workflow-steps.md` §§1–4, `specification/app-state-and-navigation.md` §§5–6 and `specification/content-and-i18n.md`.

## Codebase context

- **Relevant implementation:** `src/router/help-routes.ts` lists eight fixed destinations. `src/common/content/content-loader.ts` exports `loadContentIndex('help', locale, options)` and `loadHelpEntry`. `src/types/content.ts` has `HelpEntry` identity, `models`, `option` and description. `scripts/help/model-families.ts` maps permanent family slugs. The builder owns model description from `app-model-card` and `app-model-results`, checks numbered-route result ownership and aborts the old request when the owner changes.
- **Fixed notes:** `src/features/models/model-presentation-policy.ts` declares `threshold` for Logistic Regression and `priors`/`classPrior` for the three Bayes classifiers. `app-model-configuration.ts` builds these from its model document and labels. Multiclass is a separate policy note.
- **Tests and commands:** `tests/content.e2e.ts`, `tests/content-policy.test.ts`, `tests/data-preview.e2e.ts`, `tests/model-configuration.e2e.ts`, `tests/training-panels.e2e.ts`, `tests/model-card.e2e.ts`, `tests/model-results.e2e.ts`, `tests/comparison.e2e.ts`, `tests/app-shell.e2e.ts`, `tests/a11y.e2e.ts` and related stories.
- **Web guidance:** `interest-triggered-tooltips` and `dialog` — the Help link's activation opens the article; its accessible description supplies the independent hint. Keep return focus through the existing modal owner.
- **Visual reference:** `specification/mockups/01-5_preview-dataset-aside.html` stays protected. The maintainer approved a recorded Help link deviation in the live Column Details header, with parity checked outside the new affordance. Other additions reuse established Help link styles at existing headers or hints; missing new states use unstyled draft fragments.
- **Domain skills:** `lit-architecture-planner` and `lit-component-implementer` for T1–T3; `modern-web-guidance` for link and focus design.
- **Assumptions requiring verification:** None.

## Technical decisions

| Decision            | Chosen approach and rationale                                                                                                                                  | Rejected alternative or trade-off                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Guide destinations  | Add fixed paths only after their articles are compiled. Keep the existing route registry and Help loader.                                                      | Literal URLs scatter the route contract across views.                                   |
| Model option topics | The builder derives an immutable, model-keyed link map from a validated Help index. A presentational property carries links separately from translated labels. | Guessing paths from option names would break family and model distinctions.             |
| Model Description   | Prefer the index's matching model topic; fall back to its published family. Preserve stale owner guards and the Help loader's delivery error state.            | A separate transient modal duplicates navigation and produces disjoint focus behaviour. |
| Column Details      | A small contextual link beside the existing title with the shared inline style and tooltip. Register the deliberate visual difference.                         | Editing the implemented mockup would need the approved design workflow.                 |

### Interfaces and behaviour

- Extend `HELP_ROUTES` with `inspectData`, `setTarget`, `trainingProgress`, `understandingResults`, `comparingModels` and `priorProbability` mapped to canonical published paths. Update the exact enumeration fixtures. Keep existing keys. The threshold note points at `understandingResults`, which describes classification cutoffs; the Bayes notes point at the `priorProbability` concept.
- `app-column-details` remains presentational. Add `helpHref: HelpPath | undefined` and `helpDescription: string` as unreflected properties (defaults `undefined` and empty). Extend its labels with `helpLinkText` and translate through `app-data-view`. Show the link only for a defined path, using the existing shared light Help tooltip. The `app-column-details-close` event/API stays unchanged. `app-target-view` changes the existing link target and description. The builder uses its existing step-link helper for Training Progress. Numbered results and Compare Results own their guide link and localised preview in existing results heading/content surfaces; add no public inputs to those connected components.
- `app-model-configuration` remains presentational with two property-only declared maps, `optionHelp` and `fixedOptionHelp`, both `Readonly<Partial<Record<string, { readonly href: HelpPath; readonly description: string }>>>`, default empty. The builder selects hyperparameter entries where `entry.models` includes the current classifier and `entry.option` matches the canonical field. An omitted or inactive field has no link; a supported setting with no matching published entry has no link. The builder handles each locale/model identity independently and invalidates outstanding selection on change; a rejected index request yields empty maps. No durable state or public events are added. Render the link after the sibling hint block and use a unique in-shadow tooltip ID per setting. Add translated `helpLinkText` and `helpLinkName(optionLabel)` copy, with the visible label in the accessible name. Fixed notes keep their copy and only supported policy keys link; multiclass stays an ordinary paragraph. Fixed links are supplied through the same presentational coordination with the known published concept/guide descriptions.
- Move the static family map and lookup unchanged into `src/common/content/help-model-families.ts`; re-export from the existing `scripts/help/model-families.ts` so current build consumers and tests keep their import. For Model Description the builder first loads the current locale Help index; after verifying its request and result owner, resolve the exact `model` entry by `models`, else use the mapped `model-family` entry if present. If both are unlisted in an otherwise valid index, show the canonical model topic's existing Help not-found state. On index delivery failure, route the canonical model topic so the Help loader exposes its delivery error state. Never substitute a family article because the selected model fragment was unavailable. Existing card and results event contracts remain unchanged; invoking it preserves opener focus on dismissal. Remove the legacy dialog and its now-unreferenced content after confirming both resources in Help and relevant route coverage.

## Specification changes

- [ ] `specification/components/sidepanel.md`, `specification/visual-design.md`, and `specification/workflow-steps.md` — guide placement and approved inspector deviation, preserving 01-5 and existing dismissal/preview behaviour.
- [ ] `specification/components/model-configuration.md`, `specification/components/model-results.md`, and `specification/components/results-comparison.md` — property/labels contracts, link scope and guide placement.
- [ ] `specification/components/content-modal.md`, `specification/content-and-i18n.md`, `specification/app-state-and-navigation.md`, and `specification/README.md` — model descriptions use the Help overlay and precise fallback rules; update status/links for the retired component. Preserve native modal semantics.
- [ ] Decision checklist — all link destinations use the Help registry or index; `bun run audit:docs --since main` identifies affected UI sources. No new upstream API or worker/store changes. Record any draft mockup in `specification/HUMAN.md`.

## Implementation tasks

### T1 — Connect the published workflow and results guides

- **Depends on:** None
- **Risk:** needs care — preserve visual geometry and focus on five workflow surfaces.
- **Likely files:** `src/router/help-routes.ts`, `src/features/data/app-column-details.ts`, `src/features/data/app-column-details.stories.ts`, `src/features/data/app-data-view.ts`, `src/features/target/app-target-view.ts`, `src/features/target/app-target-view.stories.ts`, `src/features/models/app-model-builder-view.ts`, `src/features/models/app-model-builder-view.stories.ts`, `src/features/results/app-model-results.ts`, `src/features/results/app-model-results.stories.ts`, `src/features/results/app-results-view.ts`, `src/features/results/app-results-view.stories.ts`, `tests/content-policy.test.ts`, `tests/content.e2e.ts`, `tests/data-preview.e2e.ts`, `tests/model-results.e2e.ts`, `tests/comparison.e2e.ts`, `tests/target-selection.e2e.ts`, `tests/training-panels.e2e.ts`, `specification/components/sidepanel.md`, `specification/components/model-results.md`, `specification/components/results-comparison.md`, `specification/visual-design.md`, `specification/workflow-steps.md`, `specification/mockups/help-entry-points.html`, `specification/HUMAN.md`
- **Must not touch:** `specification/mockups/01-5_preview-dataset-aside.html`, `content/`, `src/features/models/app-model-configuration.ts`, `src/features/models/app-model-description-dialog.ts`
- **Implementation:** Deliver all five guide links and their registered paths. Reuse shared token styles. Record the approved 01-5 deviation and create a draft semantic mockup for added placements without a styled reference. Add focused stories for changed states, long labels and RTL. Preserve existing tile Help, scroll, dismissal and focus. Update the relevant specifications.
- **Acceptance criteria:**
  - [ ] HEP-GUIDE-1. Inspector, Target, Training Progress and both results links point to their compiled guides. Hover/focus exposes the light Help description and click/Enter/tap open the named modal. Closing returns focus to the invoker and leaves current workflow or result selection intact.
  - [ ] HEP-GUIDE-2. At 320 CSS px with RTL/long labels, links remain focusable without obscuring headings, close controls or panel data. Check Column Details parity with the documented deviation, and retain the four metric links.
- **Verification:** `bun run check` / `bun test tests/style-tokens.test.ts` / `bun run test:stories` for edited stories / `bun run test:e2e` for the changed workflow and results tests and applicable visual parity
- **Progress:** [ ] Not started

### T2 — Link model settings and fixed notes

- **Depends on:** T1
- **Risk:** needs care — asynchronous index results must match model and locale.
- **Likely files:** `src/features/models/app-model-configuration.ts`, `src/features/models/app-model-configuration.stories.ts`, `src/features/models/app-model-builder-view.ts`, `src/features/models/app-model-builder-view.stories.ts`, `src/features/models/model-option-copy.ts`, `tests/model-configuration.e2e.ts`, `tests/help-ui-labels.test.ts`, `specification/components/model-configuration.md`
- **Must not touch:** `content/`, `scripts/help/`, `src/features/models/model-presentation-policy.ts`, `src/features/models/app-model-description-dialog.ts`
- **Implementation:** Implement the typed maps and exact lookup, preserving all option controls and notes. Cover a published `activation` link, any absent/pending option, fixed notes, stale responses, invalid form edits, activation by keyboard/touch and escape focus return. Sync form spec. Re-lock an affected existing article only if its actual bytes or fact bundle changed; this task preserves them.
- **Acceptance criteria:**
  - [ ] HEP-SETTINGS-1. The visible native Learn more link includes the field label in its name and never becomes part of the field's accessible description. Valid index data selects the exact model and option; absent, stale, unavailable and hidden cases render no misleading link.
  - [ ] HEP-SETTINGS-2. Fixed notes lead to their published explanations. The recently selected model, saved options and open section survive Help and closing restores usable keyboard focus.
- **Verification:** `bun run check` / `bun run audit:docs --since main` / `bun run audit:docs --require-reviewed` / `bun test tests/style-tokens.test.ts` / `bun run test:stories` for changed form and builder stories / `bun run test:e2e tests/model-configuration.e2e.ts`
- **Progress:** [ ] Not started

### T3 — Migrate Model Description and close the Help entry points

- **Depends on:** T2
- **Risk:** needs care — two existing consumers, route ownership and focus.
- **Likely files:** `src/common/content/help-model-families.ts`, `scripts/help/model-families.ts`, `src/app.ts`, `src/features/models/app-model-builder-view.ts`, `src/features/models/app-model-builder-view.stories.ts`, `src/features/models/app-model-description-dialog.ts`, `src/features/models/app-model-description-dialog.stories.ts`, `content/en/models/logistic-regression.md`, `tests/model-card.e2e.ts`, `tests/model-results.e2e.ts`, `tests/app-shell.e2e.ts`, `tests/a11y.e2e.ts`, `tests/custom-elements-manifest.test.ts`, `specification/components/content-modal.md`, `specification/content-and-i18n.md`, `specification/app-state-and-navigation.md`, `specification/README.md`, `specification/workflow-steps.md`
- **Must not touch:** `content/en/help/`, `content/help-docs.lock.json`, `src/features/results/result-term-copy.ts`, `src/features/models/model-presentation-policy.ts`
- **Implementation:** Implement the shared slug lookup and migrate the two existing event consumers through the builder guard. Verify prior article resources remain in its replacement, then retire the legacy component and source. Replace obsolete expectations with positive, fallback, delivery-error and stale-navigation coverage. Sync remaining specifications. Keep non-Help dialog rules unchanged.
- **Acceptance criteria:**
  - [ ] HEP-MODEL-1. Model-card and results actions open their published model articles; selective unlisting opens a listed family, while a listed fragment error keeps a Help error and an absent family and model show the named Help recovery UI. The archived Logistic Regression resource links are reachable in the new article.
  - [ ] HEP-MODEL-2. Switching owner while the index request is pending cannot reopen a modal for the displaced model. Escape, Close and browser Back are consistent with routed Help and return focus when the opener remains available.
  - [ ] HEP-CLOSE-1. Build, Help rules and strict audit pass; neither old dialog callers nor broken links remain; live Metric Tile destinations are unchanged.
- **Verification:** `bun run check` / `bun run lint` / `bun run content:check` / `bun run build` / `bun run audit:docs --require-reviewed` / `bun run test:e2e tests/model-card.e2e.ts tests/model-results.e2e.ts tests/app-shell.e2e.ts tests/a11y.e2e.ts` / `bun run test:stories` for affected parts
- **Progress:** [ ] Not started

## Verification and definition of done

- [ ] All task acceptance criteria are met and the scope matches the accepted plan.
- [ ] Type-check, unit tests, lint, build, authored content checks, strict Help audit, token, changed-story, browser and applicable parity checks pass with no new failures.
- [ ] Verify keyboard, touch, accessible names/descriptions, focus return, RTL and 320 CSS px reflow using the applicable browser checks. Inspect the approved inspector delta and both numbered/model-card modal routes. Preserve CSP and Help sanitiser policy.
- [ ] Every specification change is ticked and the authored Help lock remains current.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:** Core and model corpus branch integration is an implementation dependency. Check landed route/index contracts before beginning those tasks and stop an affected task if its prerequisite is still absent. Baseline visual parity drift remains visible and must be distinguished from the approved inspector link deviation.

## Escalations

None.

## Review fixes

None.
