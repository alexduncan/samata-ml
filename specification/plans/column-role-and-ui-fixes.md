# Column Role Inference, UI Polish, and Project Reset

**Status:** ready-for-review | **Updated:** 2026-11-29T06:58:31Z
**Authors:** Google Antigravity (Gemini 4 Hydrogen High), Codex (GPT-6) | **Created:** 2026-11-28T18:45:40Z
**Verified by:** — | **Verified:** — | **Verification:** pending
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

## Goal

**Current behaviour:** The profiler recognises strict +1 integer sequences and stops tracking distinct raw values above 500. Three curated samples force integer IDs to text. The preview inspector, target table and feature picker use different combinations of hints and descriptor roles.

The sidebar wraps long summaries and omits first-model link styling and a project deletion action. Remote download notices sit outside the datasheet. Shared modal spacing, the workflow cue animation, the training model list width and Set Target formatting need the changes described below.

**Target behaviour:** Preserve value types and consistently explain identifier roles in the preview inspector, Set Target and Select Features. Infer likely identifiers from non-sequential numeric and text values within a fixed memory budget. Retype the three sample IDs on new ingestion. Apply the requested layout fixes, move remote notices into the correct datasheet, and let the learner delete the project through a recoverable confirmation.

**Why:** Learners can recognise identifiers without mistaking their semantic role for a data type. A confirmed project reset clears local project data even when publication needs retry or startup recovery.

## Scope

**In scope**

- Column role inference and persistence, curated descriptor and datasheet corrections, and identifier messaging on the three workflow surfaces.
- Content modal header spacing, compact Set Target actions, the remote notice, cap on the Train Models list, sidebar labels and first-model link, and 1500ms workflow cue animation.
- Delete Project, including local operation cancellation, cross-tab ordering and recovery, a native confirmation, and a semantic draft mockup.

**Out of scope**

- Interactive type or role editing, recoding previously stored sample rows, changing target or feature type support, and changes to `web-ml` training, metrics or preprocessing.
- Project rename, project downloads, hover menus, general multi-tab synchronisation, and unrelated follow-ups in `specification/HUMAN.md`.
- Changes to IndexedDB stores or the database version, broad origin storage deletion, or changes to the training worker request protocol.

**Constraints and invariants**

- Existing IndexedDB records without `role` and state without a reset watermark remain readable. Preserve existing type election, categorical eligibility, the raw distinct-count contract and normal model eligibility.
- The reset clears project resources, app project state and the app's saved scroll snapshots. It retains welcome dismissal, monotonic beta consent, the checkpoint and monotonic generation/epoch fences. Other origin keys are outside its scope.
- Use WCAG 2.2 AA, closed colour tokens, logical CSS, and reduced-motion media queries. Preserve native table, link and dialog semantics. Existing targeted contrast findings may be carried only as documented under Known gap 13. Changed and new controls require direct checks.
- Use `buttonStyles`, `dialogStyles` and other existing shared sheets for their own surfaces. No ready mockup edits, global token additions, inline-style attributes or new dependencies.

## Required reading

- `AGENTS.md` and `specification/README.md` — boundary, verification and status rules.
- `specification/COMPONENTS.md` §§3–10, `specification/content-and-i18n.md` and `specification/visual-design.md` §§1, 3, 5 — all UI tasks T2–T6 and T8.
- `specification/data-ingestion.md` §§2–5 and `specification/sample-datasets.md` §§2–4 — T1, T2 and T7.
- `specification/preview-dataset.md`, `specification/workflow-steps.md` §§1–4 and `specification/components/sidepanel.md` §§2–3 — T2, T4 and T5.
- `specification/components/dialog.md`, `specification/components/button.md` and `specification/components/sidebar.md` — T3, T4, T6 and T8.
- `specification/state-and-storage.md` §§3–8 and `specification/app-state-and-navigation.md` §§5–6, 8–10 — T6–T8.

## Codebase context

- **Profiler and catalogue.** `profiler.ts:225–237,371–395,602–637` holds the capped raw map, temporal election and numeric parser result. `cells.ts:109–133,502–526` defines the stored values. `scripts/generate-datasets.ts:77–154,265–278,489–495` profiles inputs without authored role overrides, rejects authored or inferred IDs as sample targets and already emits the authored roles. `pipeline.ts:205–243` passes type and missing-value overrides. The ingestion worker message already carries dataset metadata.
- **Samples.** The scout checked the prepared CSVs against their descriptor SHA-256 pins and the cached pre-change profiles. Wisconsin has 569 distinct digit-only IDs, COMPAS has 7,214 (starting 1, 3, 4, 5, 6), and Credit Card has 30,000 in +1 order. Each elects numeric with zero invalid and missing IDs before applying its descriptor override. None is an authored target candidate.
- **Eligibility.** `src/features/target/target-eligibility.ts:110–185` and `src/features/models/feature-eligibility.ts:86–164` return existing blocking reasons before their identifier handling. `src/features/models/model-catalogue.ts:87–99` is classification-only. Installed `web-ml` 0.3.0 public model JSON, declarations and prose confirm existing numeric feature encoding. The canonical 0.3.0 main at `29d65ef` agrees on that contract. Its checked-in dependent declarations differ on unrelated temporal and diagnostics features. The installed release governs this repository.
- **Datasheet and sidebar.** `app-data-view.ts:537–583` owns the datasheet request sequence and retry. `sample-datasets.ts:37–123` loads cached descriptors and sanitised fragments. `DatasetSummary` persists optional `sampleId` in `src/types/state.ts:68–82`. A cold `/results` view never loads `$datasetResources` (see `src/app.ts:121–149`).
- **Protected persistence.** `src/common/storage/training-domain.ts:447–514,543–643` defines operation kinds, mutation checks and the three-store transaction. `src/common/storage/db.ts:105–134` shows the cleanup ranges and its separate transaction. `src/stores/persister.ts:486–577,665–675,1041–1087,1308–1315` owns replay, adoption and ordinary writes. `src/stores/app.store.ts:195–225` supplies the next dataset domain. `src/features/data/load-dataset.ts:19–40` and `src/stores/dataset.store.ts:347–428` own the worker hand-off and cancellation. `src/router/scroll-restorer.ts:92–108,144–166,205–209` keeps the active key and captures scroll events across renders.
- **Verification.** Reuse profiler, ingestion, eligibility, sidebar-state, training-domain, training-service, state-and-storage, dataset-resources and browser suites listed per task. `bun run check` passed typechecking and 809 baseline tests at review.
- **Web guidance.** `dialog` and `platform-controls-dismiss-dialog` support native modal focus and guarded dismissal. `responsive-table` supports header relationships, `accessibility` supports minimum target dimensions without fixing the height, and `single-line-overflow` supports shrinking the containing track while retaining full text in the DOM. Follow the repository's native dialog heading and backdrop contracts.
- **Visual references.** `00_first-load.html` and `mockups/css/modal.css` for modal and Project geometry, `01-2_dataset-card.html` for the datasheet reference, and `02-1_set-target.html` and `02-2_target-set.html` for target rows and the Step 3 cue. The `01-1_remote-sample-notice.html`, `00-4_confirm-dialog.html` and `03-7_train-models-5-results.html` drafts supply notice context, confirmation structure and the delete glyph respectively.
- **Domain skills.** `lit-architecture-planner` governs this design. Use `lit-component-implementer` for T2–T6 and T8.
- **Assumptions requiring verification.** The revised role paths and browser behaviour are implementation acceptance checks. T1 revalidates the pinned CSVs through the normal build.

## Technical decisions

| Decision                    | Chosen approach and rationale                                                                                                                                                                                 | Rejected alternative / trade-off                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Ingestion hint              | Keep the existing raw categorical map. Use exact typed numeric distinctness through 1,024 distinct values and text distinctness through the existing 500-value cap. Use a bounded sketch beyond those limits. | A new disk-backed distinct index adds schema, quota and cancellation work for an advisory hint.       |
| Role precedence             | Use valid stored role, then valid authored role, then legacy hint. The sample build keeps its independent target veto on authored identifiers or profiler hints.                                              | Letting hints override explicit feature roles makes the inspector and eligibility disagree.           |
| Table and modal semantics   | Keep native target row headers and reuse native dialog behaviour.                                                                                                                                             | Styling changes do not require alternate accessibility markup or a focus trap.                        |
| Sidebar and datasheet reads | Key asynchronous descriptor use to the owning dataset identity. The sidebar can hydrate independently of route resources.                                                                                     | Waiting for the data route leaves the cold results sidebar incomplete.                                |
| Reset                       | Commit resource deletion with the protected checkpoint and recover by replaying publication. Fence queued work with the reset generation.                                                                     | Standalone physical deletion leaves a window in which published pointers reference deleted resources. |

### Interfaces and behaviour

**Column data and identifier rule (T1–T2).** Export `ColumnRole = 'feature' | 'identifier'` from `src/types/state.ts` and reuse it for `AuthoredColumn.role` and optional `BaseColumnStats.role`. Add `roles?: Record<string, ColumnRole>` to `ProfileOptions`; add required `role` to `ElectedColumn`. New ingestions always persist the explicit authored role or the inferred role. Preserve `identifierHint` as heuristic evidence on its existing types. Adjacent to `ColumnStats`, export the pure `resolveColumnRole(stats: ColumnStats, authoredRole?: ColumnRole): ColumnRole` using the precedence in the table, accepting only the two literal roles before falling through. The inspector and both eligibility consumers use it.

Apply hints after existing type election, with at least two non-missing values. Numeric hints require all non-missing values to be valid finite integers in the elected numeric representation and either the existing strict +1 sequence or a distinct ratio greater than 0.98. Use the existing parsed numeric value and stored JS number equality, including signed zero equivalence. Text hints use case-sensitive trimmed strings and require no interior whitespace in any kept non-missing value. Missing cells are outside the ratio. Other elected types infer `feature`; authored `identifier` still applies to them.

Keep a `Set<number>` for integer candidates through 1,024 distinct numbers, releasing it as soon as any non-missing token fails integer parsing. At the next distinct number seed a 4 KiB `Uint8Array` sketch from the set, add the triggering value and release the set. Use the existing raw map for exact text values, seed a text sketch at raw overflow from the 500 keys plus the triggering token, and stop tracking text uniqueness permanently if whitespace is observed. Continue the whitespace latch across overflow. Preserve categorical overflow and numeric eligibility when the text tracker stops. Numeric hash keys are the canonical JS number string with both zero signs represented by `0`; text keys are the trimmed strings. Use deterministic UTF-8 FNV-1a 64-bit followed by the SplitMix64 finaliser, 12 high bits for register index, and leading-zero rank over the remaining 52 bits, bounded by 53. Estimate with standard HLL harmonic mean (`0.7213 / (1 + 1.079 / 4096)`) and linear counting when the raw estimate is at most `2.5 * 4096` and zero registers remain. Clamp the estimated distinct count to the non-missing count, then apply the same strict 0.98 threshold. The approximate mode can miss a unique column or warn near the threshold. Its acceptance uses deterministic representative fixtures and preserves the exact +1 rule.

**Presentation (T2–T6, T8).**

- Tier 2 `app-column-details` (`src/features/data/app-column-details.ts`) adds `role: ColumnRole | undefined` with default undefined, non-reflected `role` attribute support, and `labels.identifierWarning?: string` with fallback “Identifier column: likely identifies individual records and should usually be excluded from targets and model features.” The property carries optional authored metadata; the inspector resolves it against the existing stats. The connected `app-data-view` passes it as a property and supplies the translation. Replace the old badge with one textual `role="note"` alert using `notificationStyles`. Keep existing methods, events, slots, parts and CSS custom properties.
- Tier 2 `app-datasheet-dialog` (`src/features/data/app-datasheet-dialog.ts`) adds `remoteSourceUrl: string | null` (default null, `remote-source-url`, no reflection) and attribute-free `labels: DatasheetDialogLabels`. The labels object has optional `remoteNoticeBefore` and `remoteNoticeAfter` with default “When loaded, this dataset will be downloaded from ” and “.”. Keep existing text properties including `closeLabel` and `retryLabel`. `app-data-view` owns a single `params` translation, “When loaded, this dataset will be downloaded from {source}.”. Format using a reserved placeholder marker and split exactly once into the two existing sentence positions for the link. If the marker occurs other than once, use the default pair. The dialog renders the valid HTTPS link hostname and translated parts as Lit text and an actual link. Keep existing events, slots, methods, parts and CSS custom properties. Presentational components import no stores.
- Tier 3 `app-data-view`, `app-target-view`, `app-model-builder-view` and `app-sidebar` retain their public contracts. Keep connected store reads on `StoreController` and transient dialog request state private to its owner. Target and feature rows retain their existing blocking reasons and controls. Identifier text is subsequent advisory information on disabled rows. On an eligible numeric identifier feature use the existing selectable-but-unchecked path. On eligible numeric target rows retain existing target eligibility and the existing unsupported training path for numeric targets.
- Tier 1 `dialogStyles`, `buttonStyles`, `notificationStyles`, `trainModelStyles` and `workflowDotStyles` keep their export shapes. T3 defines the exact class additions and geometry. The sidebar confirmation reuses `dialogStyles` and `buttonStyles`. Its translated labels and notification text are owned by `app-sidebar`. The sidebar generates no new custom event, slot, method, CSS part or custom property.

**Protected reset (T7–T8).**

- Use a guarded `reset-project` operation and matching `TrainingDomainMutation`. Its pending record carries the initiating welcome-dismissal and beta-consent flags. The checkpoint reader accepts schema v1 and v2, with reset records valid only in v2. Read the existing checkpoint before choosing the candidate version. The first reset writes v2 atomically, and all later mutations and acknowledgements retain v2. Legacy pending kinds and v1 app/scroll snapshots remain readable. Persist optional v1 `lastProjectResetGeneration` with absent/invalid values reading as zero, bounded by the validated training generation. Set it to the reset checkpoint generation only on reset and carry it forward in later publications. Never reset the journal generation or comparison epoch to zero.
- The previous bundle's guarded writers reject checkpoint v2 even after acknowledgement, so that bundle needs reload before it can publish ingestion, resume or scroll again. A prior worker can still stage unacknowledged rows after reset. Those cannot become the active dataset, and the current release's existing startup cleanup removes them under the resource lock. Update the independent `db.ts` cleanup check to accept acknowledged v1 or v2 checkpoints while rejecting pending and unknown versions. Preserve the reserved-row exclusions and IndexedDB schema.
- The sidebar captures dataset ID (or null), target name (or null) and comparison epoch when it opens the dialog. Confirmation calls a dataset-store action that gates new local loads, aborts and awaits the entire active load attempt, including hand-off and cleanup, then calls `TrainingService.resetProject(capture)`. The service cancels local training and awaits settlement before attempting the exclusive ingestion lock. Another tab holding the resource lock returns a retryable busy result. Within that lock acquire the state lock, settle any pending publication, and compare the captured identity against the guarded current domain. A mismatch requires a fresh confirmation. A same-project model change remains in the scope of the capture.
- Each load captures the previous dataset ID and reset generation before validation/network work, carries the abort signal through the main-thread hand-off, and validates both captured values and the signal under the resource and state locks before publishing a replacement. A losing hand-off cleans only its own staged resources using the existing conflict cleanup, under the same guard as other cleanup. A load that already published before cancellation causes the old confirmation to fail when its captured identity no longer matches. Release the local load gate on failures before commit or after acknowledgement. A committed pending reset relies on the protected publication barrier until acknowledgement.
- Build the empty domain with `reduceDatasetReplacement(guardedState, null)`, resetting model IDs, data selection and owned comparison state while advancing the epoch. Under the existing three-store write transaction, clear `metadata` and `raw_records`, delete `model_results` in the two exclusive ranges around `TRAINING_DOMAIN_KEY`, and put the pending checkpoint. Accept this mutation only with a matching reset kind and an empty project candidate. Reuse the store schema and retain the reservation. Retrying a committed reset never re-runs deletion or advances generations again.
- On reset publication under the state lock, write the v1 candidate at the committed generation with `resumePath: '/data'`, onboarding flags from the journal, and monotonic beta acceptance from saved state. Honour the existing beta acceptance rule that accepting beta dismisses the welcome. Write the canonical empty `INITIAL_SCROLL_STATE` snapshot under `SCROLL_STORAGE_KEY`, then clear that exact pending entry. A state write, scroll write or journal-clear failure leaves the operation recoverable. If the app snapshot already has the reset generation, finish the scroll write before clearing pending. Ensure startup replay and a foreign replay publish the same saved result. Preserve a live receiving tab's current URL, focus and in-memory resume route; those do not overwrite the durable reset through a queued pre-reset write. Startup reflects the reset, and a direct old workflow URL uses existing gating. Opening `/` uses the recorded resume path.
- Ordinary app writes compare the captured reset generation with guarded storage inside the state lock and discard stale project and route values. Preserve only newer monotonic beta acceptance if needed. Scroll writes capture the watermark with the snapshot and compare it in the same lock. An unresolved reset blocks ordinary publication. On adoption, the persister cancels old timers and clears in-memory scroll with writing suppressed. The dataset and training stores react to a newer watermark through their existing app-state dependencies and clear old resources and sessions. The model-result store keeps its existing identity pruning. Retire old project-bound service operations without dropping the active reset token. Apply the write fences to debounced, immediate, visibility and pagehide paths.
- Stamp the active scroll key and each asynchronous restore with the generation at which it started. If the generation changes, ignore events on the old key and discard old post-settlement restores. The shell re-arms capture for a rendered, eligible route and data mode at the new watermark. A receiving tab on a now-blocked old route remains unarmed. During the hand-off, skip programmatic restoration events and an empty key's default zero offset so the empty snapshot survives the transition to `/data`. Subsequent eligible user scroll writes normally.
- The reset command reports success, conflict, busy, pre-commit failure or committed-pending with the exact operation ID and generation. `retryProjectResetSave` uses that token to replay a matching pending reset or adopt its exact acknowledged generation and reset watermark. Later protected work supersedes that token. Use the existing guarded retry conventions. Close and navigate to `/data` only after a current acknowledgement, with replace navigation from another route. If superseded, dismiss with a notice and preserve the current project and route.

## Specification changes

- [ ] `specification/state-and-storage.md` §§3–8 — Optional stored role, legacy defaults, reset transaction, checkpoint version promotion, v1 watermark, scroll and resume publication, retry and mixed-release ordering. Status remains draft.
- [ ] `specification/data-ingestion.md` §§3–5 — Exact and approximate identifier hints, source-role precedence and guarded dataset hand-off. Status remains implemented.
- [ ] `specification/sample-datasets.md` §§2–4 — Authored roles survive new ingestion, the generator target veto stays independent, document numeric ID examples. Status remains implemented.
- [ ] `specification/preview-dataset.md` and `specification/components/sidepanel.md` §§2–3 — Effective role and inspector warning, optional property and label, and remote notice in the datasheet. Status remains implemented.
- [ ] `specification/components/dialog.md` §§3–9 — Content header geometry and protected Delete Project confirmation states. Status remains implemented.
- [ ] `specification/components/button.md` §§3, 5, 8–9, 11 — Compact variant, minimum pointer size, stories, and update the size-variant non-goal for the commissioned control. Status remains draft.
- [ ] `specification/components/sidebar.md` §§4–9 — Route-independent target name, ellipsis, styled first-model link, cue geometry and project confirmation. Status remains implemented.
- [ ] `specification/workflow-steps.md` §§1–4 and `specification/app-state-and-navigation.md` §§5–6, 8–10 — Datasheet notice and descriptor lifecycle, target/feature notes and target row styling, project reset and acknowledgement navigation. Statuses remain partial and draft, respectively.
- [ ] `specification/visual-design.md` §§1, 3, 5 — Record the intentional deviations and evidence under DLG-UI-01 (modal geometry), DATA-UI-10 (notice location and tokens), an update to TARGET-UI-01 (target cells and compact actions), and MODELS-UI-08 (65rem cap). Update SHELL-UI-01 through 04 in place for the Project trigger, cue, first-model row and ellipsis. Register the delete confirmation as draft-only and retain inherited gaps by ID.
- [ ] `specification/mockups/01-1_remote-sample-notice.html` — Existing draft has the notice in the datasheet, delivered in T4.
- [ ] `specification/mockups/00-5_delete-project.html` and `specification/HUMAN.md` — Unstyled semantic draft and styling queue entry, delivered in T8.
- [ ] `specification/notes/ui-fixes.md` — Remove only completed requests as enumerated under T9. Keep retained note and index references in `specification/HUMAN.md` and `specification/README.md` aligned.

## Implementation tasks

### T1 — Persist column roles and profile likely identifiers

- **Depends on:** None
- **Risk:** needs care — typed identity, memory bounds and sample validation.
- **Likely files:** `src/types/state.ts`, `src/types/dataset.ts`, `src/types/sample-dataset.ts`, `src/common/storage/profiler.ts`, `src/features/data/ingestion/pipeline.ts`, `content/datasets/breast-cancer-wisconsin/descriptor.ts`, `content/datasets/breast-cancer-wisconsin/datasheet.md`, `content/datasets/credit-card-default/descriptor.ts`, `content/datasets/credit-card-default/datasheet.md`, `content/datasets/compas-recidivism/descriptor.ts`, `content/datasets/compas-recidivism/datasheet.md`, `tests/profiler.test.ts`, `tests/ingestion-pipeline.test.ts`, `tests/sample-datasets-content.test.ts`
- **Must not touch:** `src/common/storage/indexeddb-dataset-provider.ts`, `content/datasets/*/data.csv`, `vendor/web-ml/`, `scripts/generate-datasets.ts`
- **Implementation:** Implement the column rule in Interfaces and behaviour. Feed the parsed numeric result from the existing profiler pass and use it only with zero invalid values after type election. Keep the sketch in `profiler.ts` so the existing generator source fingerprint invalidates cached profiles. Pass descriptor roles through `resolveSource` and `makeColumnStats`. Retype `ID` in Wisconsin and Credit Card and `id` in COMPAS to numeric with explicit identifier roles. Sync their datasheet types and any conflicting prose. Keep string IDs as text.
- **Acceptance criteria:**
  - [ ] `ROLE-AC-1`: Wisconsin sample and unannotated copy retain valid numeric IDs and infer positive hints. Normal builds validate all three retyped sample columns.
  - [ ] `ROLE-AC-2`: Exact numeric mode distinguishes 539 distinct in 550 from 540 in 550, collapses equivalent spellings and signed zero, and ignores missing cells. Empty, singleton, decimal and invalid-affix candidates do not infer identifiers.
  - [ ] `ROLE-AC-3`: The approximate path flags 1,500 values `7 + 5*i` and 700 text keys `key-${i}`, with zero-based i. Appending the first 100 integers or first 60 text keys respectively puts the ratio safely below 98%. A whitespace token at raw overflow and a separate case after overflow both suppress text hints. Categorical overflow still yields null distinct count and bounded registers. A non-sequential epoch-shaped input retains the existing temporal election.
  - [ ] `ROLE-AC-4`: Authored feature and identifier roles are persisted regardless of the advisory hint, including the non-unique Adult Census `fnlwgt` identifier. Historical metadata still decodes without a role. Generated target eligibility preserves its separate veto.
- **Verification:** `bun test tests/profiler.test.ts tests/ingestion-pipeline.test.ts tests/sample-datasets-content.test.ts`, `bun run check`, `bun run content:check`, `bun run build`
- **Progress:** [ ] Not started

### T2 — Use consistent identifier warnings in preview, target and feature selection

- **Depends on:** T1
- **Risk:** needs care — warning order must not change selection rules.
- **Likely files:** `src/features/data/app-column-details.ts`, `src/features/data/app-column-details.stories.ts`, `src/features/data/app-data-view.ts`, `src/features/target/target-eligibility.ts`, `src/features/target/app-target-view.ts`, `src/features/target/app-target-view.stories.ts`, `src/features/models/feature-eligibility.ts`, `src/features/models/app-model-builder-view.ts`, `src/features/models/app-model-builder-view.stories.ts`, `tests/target-eligibility.test.ts`, `tests/feature-eligibility.test.ts`, `tests/data-preview.e2e.ts`, `tests/target-selection.e2e.ts`, `tests/models-setup.e2e.ts`, `tests/style-tokens.test.ts`
- **Must not touch:** `src/features/data/preview-columns.ts`, `src/features/models/model-catalogue.ts`
- **Implementation:** Use `resolveColumnRole` on all three surfaces. Preserve primary reason and selection state when a row is blocked. Append the identifier advisory to target notes and reuse the existing translated identifier reason as supplementary feature text on blocked rows. Preserve the ordinary selectable-identifier feature reason and initially unchecked state. Keep distinct blocking copy and accessible names intact in both pickers. Update existing stories or add a co-located story when missing, with representative blocked/eligible identifier and explicit feature variants, Long label, RTL and usage guidance.
- **Acceptance criteria:**
  - [ ] `ROLE-UI-1`: Preview shows the warning once for an effective identifier of any type, including legacy hints, and omits it for an explicit feature over a positive hint. Wisconsin ID renders as numeric.
  - [ ] `ROLE-UI-2`: Set Target shows the warning for identifier rows in samples and uploads. Ineligible text and constant rows remain disabled with the original reason first.
  - [ ] `ROLE-UI-3`: A numeric ID feature is selectable and unchecked by default. An ineligible identifier remains disabled, preserves its reason and shows its warning.
  - [ ] `ROLE-UI-4`: The legacy descriptor fallback and hint-only fallback give the same effective role on all three paths. Stories pass strict axe and replay in three browsers.
- **Verification:** `bun test tests/target-eligibility.test.ts tests/feature-eligibility.test.ts tests/style-tokens.test.ts`, `SAMATA_ADVISORY_CHECKS=error bun run test:stories`, `bun run test:e2e tests/data-preview.e2e.ts tests/target-selection.e2e.ts tests/models-setup.e2e.ts`
- **Progress:** [ ] Not started

### T3 — Update shared dialog, button, notice, training list and cue styles

- **Depends on:** None
- **Risk:** needs care — sticky header geometry, reduced motion and WebKit rendering.
- **Likely files:** `src/styles/dialog.styles.ts`, `src/styles/dialog.stories.ts`, `src/styles/button.styles.ts`, `src/styles/button.stories.ts`, `src/styles/notification.styles.ts`, `src/styles/notification.stories.ts`, `src/styles/train-model.styles.ts`, `src/styles/train-model.stories.ts`, `src/styles/workflow-dot.styles.ts`, `src/styles/workflow-dot.stories.ts`, `tests/content-dialog.e2e.ts`, `tests/models-setup.e2e.ts`, `tests/visual-parity/map.ts`, `tests/visual-parity.e2e.ts`, `tests/styles-and-primitives.test.ts`, `tests/sidebar-acceptance.e2e.ts`, `tests/workflow-dot-csp.e2e.ts`, `tests/app-shell.e2e.ts`
- **Must not touch:** `css/root.css`, `specification/mockups/css/`
- **Implementation:**
  - Set `dialog.modal` to logical padding `0 1.5rem` block and `1.5rem` inline. Apply `padding-block-start: 1.5rem` to the direct content header, pin it at `inset-block-start: 0` when pinned, and keep measured scroll padding and unpinning. In `modal-dialog` parity, exempt only the changed dialog block-start padding and check its intended value separately.
  - Add `.btn.btn-small` with `0.25rem` block and `0.5rem` inline padding, `0.875rem` size and 24px minimum inline/block target. Add underlined info links and `.notification.notification-info` with 2px `--blue-700` border, `--blue-100` background, `--stone-800` text, `--blue-700` links and `--blue-800` hover. Keep visible focus.
  - Add `max-inline-size: 65rem` to `.train-model` and test the actual wizard list at a viewport wide enough to exceed the cap.
  - Size the fixed burst to `12.5rem` square. Combine `translate(-50%, -50%)` and scale in both keyframes, from `0.05` to `1` while opacity fades from `1` to `0`. Remove separate translation. Run `1500ms ease-out` only under no-preference, and preserve events, position, cancellation and cleanup.
  - Cover states, short/long labels and RTL in the five co-located style stories. Check cue centre, clipping and visibility in native Safari, and record evidence.
- **Acceptance criteria:**
  - [ ] `UI-PRIM-1`: Content padding computes to `0 24px 24px 24px` at the default root, sticky header has 24px block-start padding, and narrow RTL focus, static fallback and parity pass.
  - [ ] `UI-PRIM-2`: The compact variant meets computed size, both minimum target dimensions and focus checks.
  - [ ] `UI-PRIM-3`: Info text and links meet 4.5:1 with allowed tokens and visible link affordance.
  - [ ] `UI-PRIM-4`: Wide wizard list computes to a rendered inline size of at most 65rem and fits its narrow container.
  - [ ] `UI-PRIM-5`: Cue remains centred across the new scale, ends at 1500ms, is removed, and leaves only the static core in reduced motion. Production CSP and forced-colours coverage still pass.
- **Verification:** `bun test tests/styles-and-primitives.test.ts tests/style-tokens.test.ts`, `SAMATA_ADVISORY_CHECKS=error bun run test:stories`, `bun run test:e2e tests/content-dialog.e2e.ts tests/models-setup.e2e.ts tests/app-shell.e2e.ts tests/sidebar-acceptance.e2e.ts tests/workflow-dot-csp.e2e.ts tests/visual-parity.e2e.ts`
- **Progress:** [ ] Not started

### T4 — Move the remote notice to the current datasheet

- **Depends on:** T3
- **Risk:** needs care — request identity and translation ownership.
- **Likely files:** `src/features/data/app-data-view.ts`, `src/features/data/app-data-view.stories.ts`, `src/features/data/app-datasheet-dialog.ts`, `src/features/data/app-datasheet-dialog.stories.ts`, `tests/data-selection.e2e.ts`, `tests/data-preview.e2e.ts`, `tests/visual-parity/map.ts`, `specification/mockups/01-1_remote-sample-notice.html`
- **Must not touch:** `src/features/data/app-dataset-card.ts`, `specification/mockups/01-2_dataset-card.html`
- **Implementation:** Remove the selection-card notice and CSS. On either invoker and Retry, start one guarded request cycle for the resolved descriptor and sanitised fragment using `Promise.all` with the existing cached loaders. Keep sanitisation and the loader’s descriptor validation intact. Clear old fragment and URL on each start, close and disconnect. Use the existing sequence to discard both stale successes and stale failures. Publish the fragment, URL and status together on current success. Display the link only when ready, `csvOrigin === 'remote'` and the absolute URL parses as HTTPS with no credentials. Use `parsed.href`, link text `parsed.hostname`, `target="_blank"` and `rel="noopener noreferrer"`. On current failure retain the error and Retry UI with the link absent. Use the labels contract above and update stories to route descriptor, catalogue and fragment fixtures by URL. Update the existing 01-1 draft structure to place the direct-source notice in the datasheet and keep the bundled state without it. Use 01-2 only for unchanged layout parity. No parity entry for the draft-only notice.
- **Acceptance criteria:**
  - [ ] `REMOTE-UI-1`: Cards have no download notice. Both remote datasheet entry points display the same translated, secure source link.
  - [ ] `REMOTE-UI-2`: Bundled, pending, error and invalid-URL states have no link. A late previous remote request cannot change a bundled datasheet or its error state.
  - [ ] `REMOTE-UI-3`: Descriptor or fragment failure shows Retry. A successful current retry restores the right fragment and URL. Stories cover remote, bundled, invalid URL, Long label and RTL.
- **Verification:** `bun run check`, `bun test tests/style-tokens.test.ts`, `SAMATA_ADVISORY_CHECKS=error bun run test:stories`, `bun run test:e2e tests/data-selection.e2e.ts tests/data-preview.e2e.ts tests/visual-parity.e2e.ts`
- **Progress:** [ ] Not started

### T5 — Format Set Target rows and preserve their native headers

- **Depends on:** T2, T3
- **Risk:** routine
- **Likely files:** `src/features/target/app-target-view.ts`, `src/features/target/target-eligibility.ts`, `src/features/target/app-target-view.stories.ts`, `tests/target-eligibility.test.ts`, `tests/target-selection.e2e.ts`, `tests/visual-parity/map.ts`, `tests/visual-parity.e2e.ts`
- **Must not touch:** `src/styles/table.styles.ts`
- **Implementation:** Keep `<th scope="row">` and style it locally as a data cell with regular outer text weight. Render strong display name followed by raw name when the trimmed authored name is non-empty and differs, otherwise a single strong raw name. Centre both Action header and cells, using `.btn.btn-small` for current and available controls. Wrap note text in `<small>` within the existing single-note/list markup. Format missing/invalid counts with `$format` and grouping, passing formatted text to the note formatter while preserving the raw count for any plural rule. Keep `formatTargetNote` pure by passing the formatted value as an optional parameter with its existing raw-count fallback.
- **Acceptance criteria:**
  - [ ] `TARGET-UI-2`: Each row exposes its name as a native row header, with a single name for equal names and uploads, and both names for the distinct curated case. Verify accessible rowheader roles and manual table navigation.
  - [ ] `TARGET-UI-3`: Centred action cells and header, compact controls and preserved action behaviour are observable in the target view.
  - [ ] `TARGET-UI-4`: Every note is small text, and the active locale groups the count (`1,234` in English). Stories cover long/RTL labels and multi-note rows.
- **Verification:** `bun test tests/target-eligibility.test.ts tests/style-tokens.test.ts`, `bun run check`, `SAMATA_ADVISORY_CHECKS=error bun run test:stories`, `bun run test:e2e tests/target-selection.e2e.ts tests/visual-parity.e2e.ts`
- **Progress:** [ ] Not started

### T6 — Hydrate and truncate sidebar labels and style the first model link

- **Depends on:** T3
- **Risk:** needs care — cold results entry and delayed descriptors.
- **Likely files:** `src/stores/sidebar.store.ts`, `src/features/shell/app-sidebar.ts`, `src/features/shell/app-sidebar.stories.ts`, `tests/sidebar-state.test.ts`, `tests/sidebar-acceptance.e2e.ts`, `tests/visual-parity.e2e.ts`, `tests/visual-parity/map.ts`
- **Must not touch:** `src/stores/dataset.store.ts`, `specification/plans/shell-verification-follow-ups.md`
- **Implementation:** Add a private mounted-lifetime descriptor resource in `sidebar.store.ts`, keyed by persisted sample dataset UUID and `sampleId`. Resolve the existing retired guidance or cached descriptor loader directly. Clear on replacement, reset, unmount and non-sample state, and ignore stale results by the full identity and request sequence. Do not start metadata, row-window or worker work. `$sidebarState` derives `targetDisplayName` from that resource and the current target. In `app-sidebar`, render the distinct trimmed display name then the raw name, with raw-only fallback for unavailable descriptors, uploads, old summaries without `sampleId`, and equal/blank names. Give value cells and their layout track `min-inline-size: 0`, and use single-line overflow and ellipsis; keep full text in DOM and available on its workflow page. Share the normal model-link border, background, padding, hover, focus and current rules with the first-model action. Retain the existing current wizard status row.
- **Acceptance criteria:**
  - [ ] `SIDE-FIX-1`: Long values actually overflow their single-line box at 320px LTR and RTL without expanding the sidebar. Full text remains accessible.
  - [ ] `SIDE-FIX-2`: On a cold direct `/results` visit and reload, a curated target resolves both names. A late previous descriptor cannot render after replacement. Uploads and failed descriptors retain raw names.
  - [ ] `SIDE-FIX-3`: Step 3 retains the valid four-item list and model navigation structure. On first model, the actual anchor has the same computed border, background and padding as the normal model link and retains keyboard focus. Include a paired target-set parity case and update sidebar variants, long label and RTL stories.
- **Verification:** `bun test tests/sidebar-state.test.ts tests/style-tokens.test.ts`, `SAMATA_ADVISORY_CHECKS=error bun run test:stories`, `bun run test:e2e tests/sidebar-acceptance.e2e.ts tests/visual-parity.e2e.ts`
- **Progress:** [ ] Not started

### T7 — Make project deletion a recoverable protected operation

- **Depends on:** None
- **Risk:** needs care — destructive storage writes, cancellation and multiple tabs.
- **Likely files:** `src/types/state.ts`, `src/common/storage/db.ts`, `src/common/storage/training-domain.ts`, `src/stores/app.store.ts`, `src/stores/persister.ts`, `src/stores/dataset.store.ts`, `src/stores/scroll.store.ts`, `src/stores/training.store.ts`, `src/features/data/load-dataset.ts`, `src/features/models/training/training-service.ts`, `src/app.ts`, `src/router/scroll-restorer.ts`, `tests/training-domain.test.ts`, `tests/training-service.test.ts`, `tests/dataset-resources.test.ts`, `tests/state-and-storage.test.ts`, `tests/storage-client.test.ts`, `tests/storage-db.test.ts`, `tests/reconciler-indexeddb.test.ts`, `tests/router-and-navigation.test.ts`
- **Must not touch:** `src/common/storage/indexeddb-dataset-provider.ts`, `vendor/web-ml/`
- **Implementation:** Implement the protected reset and hand-off contracts above. Validate reset-specific pending data and publication and recognise both checkpoint versions in guarded cleanup. Reuse `reduceDatasetReplacement`, normal session settlement and guarded orphan cleanup. The dataset-store action owns the local load gate and awaits the active attempt's whole promise before calling the service. Export the typed capture, result and retry token on the service boundary. The persister owns the shared keys and scroll timers. Resource stores own their reset adoption without reverse dependencies from the persister. Keep the worker protocol and router entry points intact.
- **Acceptance criteria:**
  - [ ] `PROJ-STORE-1`: Commit leaves all three project record sets empty except the checkpoint, advances both fences once, preserves onboarding, and saves empty scroll, empty project state and `/data` resume. A failure inside the transaction leaves the old resources and published state intact.
  - [ ] `PROJ-STORE-2`: After transaction commit, injected state, scroll and journal-clear failures replay the exact reset on Retry or startup, including when the candidate app state was already saved. Duplicate retry is idempotent and an old retry cannot overwrite newer work.
  - [ ] `PROJ-STORE-3`: Remote training/resource contention and stale project captures leave the published project intact. Local training settles and local load abort is awaited. A staged worker result arriving after cancellation or an empty-to-empty reset cannot install its dataset.
  - [ ] `PROJ-STORE-4`: Multi-tab adoption drops old queued app and scroll writes and clears deleted-project resources. The receiver retains its live URL/focus, and a late restoration for its old route cannot scroll or repopulate the saved key. A new-generation action still persists normally and legacy snapshots with no watermark decode.
  - [ ] `PROJ-STORE-5`: A v1 checkpoint migrates on reset, remains v2 after acknowledgement and further operations, and new cleanup preserves the reservation. The prior reader rejects acknowledged v2 even without a pending record. New cleanup rejects pending or unknown checkpoints and collects unacknowledged orphans.
- **Verification:** `bun test tests/training-domain.test.ts tests/training-service.test.ts tests/dataset-resources.test.ts tests/state-and-storage.test.ts tests/storage-client.test.ts tests/storage-db.test.ts tests/reconciler-indexeddb.test.ts tests/router-and-navigation.test.ts`, `bun run check`, `bun run lint`
- **Progress:** [ ] Not started

### T8 — Deliver the sidebar project confirmation and draft mockup

- **Depends on:** T3, T6, T7
- **Risk:** needs care — keyboard dismissal, recoverable failure and navigation after acknowledgement.
- **Likely files:** `src/features/shell/app-sidebar.ts`, `src/features/shell/app-sidebar.stories.ts`, `tests/app-shell.e2e.ts`, `tests/sidebar-acceptance.e2e.ts`, `tests/visual-parity/map.ts`, `tests/visual-parity.e2e.ts`, `specification/mockups/00-5_delete-project.html`, `specification/HUMAN.md`
- **Must not touch:** `specification/mockups/css/`, `specification/mockups/mockups.css`
- **Implementation:**
  - Keep the Project `<h2>` and add a named “Delete Project” icon button in the existing settings grid track. Reuse the `#delete` glyph from the 03-7 reference by defining its symbol inside the sidebar shadow root. Use native focus, 24px minimum hit area and the shared icon focus rules.
  - Open a labelled native `.confirm-dialog` with `showModal()`. Keep Cancel first and autofocus it. Use plain body text “This permanently deletes your dataset, target selection and trained models. This cannot be undone.” and a `.btn.btn-red` Delete Project action. Use i18n-owned strings for all states. Idle Cancel or Escape dismisses and returns focus. During active deletion and committed pending recovery use `closedby="none"`, prevent native `cancel` even without support for the attribute, and disable Cancel. Show an inline alert on busy or failure; a pre-commit failure allows Cancel or retry and a stale capture asks the learner to close and reopen. A committed pending reset exposes only Retry saving, using its token while retaining the dismissal guard and accessible status. Close on acknowledged success and navigate to `/data` with replacement when on another route. In `/data` already, switch to the clean selection view and leave the URL alone.
  - Add the unstyled semantic draft with `name`, `description` and `status=draft` metadata and the required DRAFT comment after the doctype. Wrap idle, deleting, retryable and committed-pending fragments in the state and display-condition comments specified in visual-design §1.1. Add it to the styling queue in `HUMAN.md` §6. Retain the Project card parity mapping for unaffected geometry and record the new trigger as a SHELL-UI-01 deviation. Verify the trigger against the shared icon-button specs and check the same-reference card screenshot with the deviation documented. The draft glyph example supplies only the SVG path. The draft confirmation has no parity mapping.
- **Acceptance criteria:**
  - [ ] `PROJ-DEL-1`: The Project card exposes the named keyboard-accessible delete button and its in-shadow glyph. The new trigger meets focus and pointer-target checks.
  - [ ] `PROJ-DEL-2`: Cancel receives focus and returns it to the trigger. Idle Escape and Cancel preserve records. Busy and committed-pending Escape leave the dialog open, including without `closedBy` support, and the recovery control is reachable. Cover remote contention, stale capture, alert and retry.
  - [ ] `PROJ-DEL-3`: Successful deletion leaves the app in `/data` selection, keeps scroll snapshots empty through the transition and retains welcome and beta consent after reload. Confirm focus and navigation from a scrolled project route and from the current data route. In another tab, a blocked old route keeps its URL without restoring an old offset.
  - [ ] `PROJ-DEL-4`: The draft is structure-only with required metadata and state comments, appears in `HUMAN.md`, and the sidebar stories cover confirmation, errors, recovery, Long label and RTL.
- **Verification:** `bun run check`, `bun test tests/style-tokens.test.ts`, `SAMATA_ADVISORY_CHECKS=error bun run test:stories`, `bun run test:e2e tests/app-shell.e2e.ts tests/sidebar-acceptance.e2e.ts tests/visual-parity.e2e.ts`, `bun run audit:mockups specification/mockups/00-5_delete-project.html`
- **Progress:** [ ] Not started

### T9 — Sync specifications and mark only completed notes

- **Depends on:** T1, T2, T3, T4, T5, T6, T7, T8
- **Risk:** routine
- **Likely files:** `specification/README.md`, `specification/state-and-storage.md`, `specification/data-ingestion.md`, `specification/sample-datasets.md`, `specification/preview-dataset.md`, `specification/components/sidepanel.md`, `specification/components/dialog.md`, `specification/components/button.md`, `specification/components/sidebar.md`, `specification/workflow-steps.md`, `specification/app-state-and-navigation.md`, `specification/visual-design.md`, `specification/notes/ui-fixes.md`, `specification/HUMAN.md`
- **Must not touch:** `src/`, `tests/`, `content/`, `css/`, `specification/mockups/`
- **Implementation:** Sync every remaining item in Specification changes. Remove the completed Train Models Step, Move Remote Dataset Notices and Add Delete Button to Project sections, the two completed bullets on truncation and display name under Sidebar Improvements, and the temporary delete-link request under Sidebar. In Fix Dot Emphasis Animation remove the WebKit scale request and the two completed Step 3 styling items. Preserve the questions on Cancel Training latency, progress bar and View Results styling, and all other unclaimed requests. Update exact deviation mappings and status/index alignment. Retain the Delete Project styling queue entry and update the existing sample-download styling item to refer to the datasheet draft placement.
- **Acceptance criteria:**
  - [ ] `SPEC-SYNC-1`: Normative specs describe the delivered behaviour, every specification checklist item is checked and indexed statuses agree.
  - [ ] `SPEC-SYNC-2`: The notes preserve untouched requests and the validation and final verification commands pass subject to the recorded inherited advisory findings.
- **Verification:** `bun run plans:check`, `bun run check`, `bun run lint`, `bun run content:check`, `bun run build`, `SAMATA_ADVISORY_CHECKS=error bun run test:stories`, `bun run test:e2e:blocking`, `bun run test:e2e:advisory`
- **Progress:** [ ] Not started

## Verification and definition of done

- [ ] Every task criterion has named evidence. Verify the token guard, blocking browser suites and applicable dedicated parity and accessibility suites. Record inherited advisory findings by exact ID and selector. Record new and changed controls with WCAG checks, including keyboard, zoom, RTL, forced colours and reduced motion.
- [ ] Typecheck, unit tests, lint, content validation, build, strict Storybook checks and the plan validator pass. The app and mockups come from this checkout.
- [ ] The protected failure matrix exercises transaction rollback, publication replay, simultaneous tabs, a stale staged load and a reload. The existing training worker and upstream boundary stay intact.
- [ ] All specification changes are checked and scoped task commits follow `column-role-and-ui-fixes T1:` through `T9:`.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:**
  - The HLL threshold is approximate beyond the exact caps. T1 locks representative regression fixtures, including values safely on both sides of the threshold. It does not promise recognition of every unique large upload.
  - The COMPAS build uses a SHA-pinned remote asset or its validated local cache. T1 revalidates the curated overrides in the normal build.
  - Preserve existing advisory parity and contrast evidence. The modal geometry, first-model styling and project trigger have targeted comparisons. The confirmation draft awaits human styling.

## Escalations

None.

## Review fixes

None.

## Implementation and verification log

| When (UTC) | Task | Agent (model) | Outcome / commands / evidence |
| ---------- | ---- | ------------- | ----------------------------- |
| —          | —    | —             | Not started                   |

## Plan review history

| Reviewed (UTC)       | Agent (model) | Decision          | Findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | ------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-29T01:44:18Z | Codex (GPT-6) | changes-requested | BLOCKER T7 (PROJ-DEL-3/4): db.ts:105–134 deletes resources before the protected journal can record the reset (training-domain.ts:570–643). Specify an atomic, replayable reset that advances the generation and comparison epoch, defines resume and scroll recovery, fences active ingestion and stale confirmations, and tests partial failure, retry and multiple tabs. The confirmation also needs the native cancel fallback during busy and pending saves (dialog.md:57) and a draft mockup with a HUMAN entry. MAJOR T1 (ROLE-AC-2): the fixed HLL threshold cannot guarantee all unique inputs pass, and raw token spellings can inflate numeric uniqueness. Define estimate error, canonical equality and the post-overflow whitespace check, with near-threshold and negative cases. MAJOR T1/T2 (ROLE-AC-3, ROLE-UI-1/2): explicit descriptor feature roles are called authoritative but the inspector ORs in the hint. Specify precedence across inspector, eligibility and generator, including legacy records and ineligible text identifier rows. MAJOR T4 (REMOTE-UI-2/3): define the missing label contract and guard descriptor URL publication, errors and retries against stale modal requests. MAJOR T5 (TARGET-UI-2): preserve and test row-header associations when restyling the name cells. MAJOR T6 (SIDE-FIX-2): route-scoped dataset resources do not hydrate the sidebar display name on a cold /results visit. Specify route-independent hydration or narrow the criterion and test the chosen scope. MINOR T3/T6/T8: add direct browser assertions for the builder width and first-model styling, and preserve the unclaimed Cancel Training latency item in ui-fixes.md. |

## Change log

| When (UTC)           | Change                           | Reason                                                                                                                                                                           |
| -------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-11-28T18:45:40Z | Initial draft                    | Column `role` inference/warnings, UI polish fixes, Delete Project, and Sidebar Step 3 fix requested by user.                                                                     |
| 2026-11-28T18:48:11Z | Invalidated approval             | Fix T7 Must not touch field to path-only grammar                                                                                                                                 |
| 2026-11-29T06:53:29Z | Revised after independent review | Define bounded identifier inference and unified eligibility, guarded descriptor hydration, native table semantics, and atomic project reset with split persistence and UI tasks. |
