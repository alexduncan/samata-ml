# Column Role Inference, UI Polish, and Project Reset

**Status:** draft | **Updated:** 2026-11-29T01:44:18Z
**Authors:** Google Antigravity (Gemini 4 Hydrogen High) | **Created:** 2026-11-28T18:45:40Z
**Verified by:** — | **Verified:** — | **Verification:** changes-requested
**Verified hash:** —
**Implementation verified by:** — | **Implementation verified:** —

## Goal

**Current behaviour:**

1. Integer identifier columns in curated sample datasets (`ID` in `breast-cancer-wisconsin` and `credit-card-default`, `id` in `compas-recidivism`) are overridden to `dataType: 'text'` in their descriptors rather than inferred as `numeric` with a semantic `role`. Meanwhile, `DatasetProfiler` (`src/common/storage/profiler.ts`) only sets `identifierHint` on strictly `+1` numeric sequences and abandons distinctness tracking above `MAX_TRACKED_DISTINCT = 500` rows, `ColumnStats` (`src/types/dataset.ts`) has no `role` property, and `<app-column-details>` (`src/features/data/app-column-details.ts`) ignores sample descriptor `role` and only renders a quiet badge on `numeric`/`text` `identifierHint`.
2. Several UI polish and workflow defects exist: `dialog.modal` uses `1.5rem` block-start padding with `inset-block-start: -1.5rem` on `.modal-header`; `.step-value` wraps instead of truncating; remote dataset notices sit on `/data` cards instead of inside the Datasheet modal; `.workflow-dot-burst` scales from `1` up to `30` over `2000ms` (causing WebKit pixelation); Set Target uses `<th scope="row">`, raw `row.name`, un-grouped missing counts, `<span>` notes, and standard-sized buttons; `.train-model` has no `max-inline-size`; `.step-train-new` in the sidebar lacks `.step-model-link` styling; and the sidebar `.project` card has no **Delete Project** action.

**Target behaviour:**

1. Columns are inferred by their actual value type (`numeric` for integer IDs, `text` only for string values), carry a `role: 'feature' | 'identifier'` property in `ColumnStats` (from descriptor `role` or profiler uniqueness heuristics that work beyond 500 rows and non-sequential integers), and display clear identifier warnings in the Data Preview column-details sidebar, Set Target, and Select Features.
2. Content modals pin `.modal-header` at `inset-block-start: 0` with `padding-block-start: 1.5rem` inside a `padding: 0 1.5rem 1.5rem 1.5rem` dialog; `.step-value` truncates with ellipsis and displays `{displayName} {name}` for sample targets; remote dataset download notices appear as `.notification.notification-info` inside the Datasheet modal linking to `remoteSource.url`; `.workflow-dot-burst` scales `0.05 → 1` on a `12.5rem` element over `1500ms`; Set Target uses `<td>` with `<strong>{displayName}</strong> {name}`, `.btn.btn-small` in centred action cells, `<small>` notes, and comma-grouped missing counts; `.train-model` is capped at `max-inline-size: 65rem`; sidebar Step 3 renders full `.step-model-link` styling on `a.step-train-new`; and `.project` includes a Delete Project button with confirmation that empties IndexedDB and clears `localStorage` while preserving `welcomeDismissed` and `betaTelemetryAccepted`, then navigates to `/data`.

**Why:** Separate physical/value `ColumnType` from semantic `role` so numeric identifiers keep their true data type and statistics while consistently warning learners across every workflow surface, and resolve accumulated layout, WebKit rendering, and workspace-reset UX issues.

## Scope

**In scope**

- Add `ColumnRole = 'feature' | 'identifier'` to `src/types/state.ts` and `role?: ColumnRole` to `BaseColumnStats` in `src/types/dataset.ts`; persist `role` from `DatasetProfiler` (`ProfileOptions.roles` or inferred uniqueness) in `pipeline.ts`.
- Extend `DatasetProfiler` with bounded-memory distinctness estimation (`Uint8Array` HyperLogLog on `distinctValues` overflow past 500) so non-sequential unique integers and >500-row unique columns infer `identifierHint: true` and `role: 'identifier'`.
- Update `breast-cancer-wisconsin`, `credit-card-default`, and `compas-recidivism` descriptors and datasheets so integer ID columns use `dataType: 'numeric', role: 'identifier'`.
- Pass `role` to `<app-column-details>` and display an identifier warning across Data Preview inspector, Set Target, and Select Features.
- Shared primitive CSS updates (`dialog.styles.ts`, `button.styles.ts`, `notification.styles.ts`, `train-model.styles.ts`, `workflow-dot.styles.ts`).
- Remote dataset notice moved from `/data` cards to `<app-datasheet-dialog>`.
- Set Target table formatting (`<td>`, `displayName`, `.btn-small`, centred Action column, `<small>` notes, grouped counts).
- Sidebar fixes (`.step-value` ellipsis and target `{displayName} {name}`, Step 3 `.step-train-new` styling, and **Delete Project** button, confirmation dialog, and full IndexedDB/`localStorage` reset).

**Out of scope**

- Editing column `role` or `dataType` interactively in the UI (`specification/sample-datasets.md` §7 future work).
- Hover menu / Edit Project Name / Download Project as Zip (`specification/notes/ui-fixes.md` unclaimed future features).
- Unrelated items in `specification/plans/shell-verification-follow-ups.md` or `specification/HUMAN.md` (such as `.page-body` `max-width: 60rem` or contrast findings outside changed components).
- `web-ml` library changes (all changes sit within `samata-ml`'s UI, ingestion profiler, descriptors, and storage layers).

**Constraints and invariants**

- **Repository boundary:** No ML training/preprocessing computation added here (`AGENTS.md`); `IndexedDBDatasetProvider` behaviour stays unchanged.
- **Backward compatibility:** Existing IndexedDB `ColumnStats` records lacking `role` must continue to work via fallback to `identifierHint` / `descriptor?.columns`.
- **Tokens & CSS rules:** Only closed `css/root.css` tokens with no fallbacks (`COMPONENTS.md` §6.1, `TOK-2`); logical CSS properties only (`COMPONENTS.md` §6.3, `TOK-5`); animations inside `@media (prefers-reduced-motion: no-preference)`.
- **Accessibility:** WCAG 2.2 AA; native `<dialog>` confirmations with Cancel first (`autofocus`), plain-text body, and `closedby` / remote-training lock safety; `>= 24px` interactive targets (`2.5.8`); `>= 4.5:1` text contrast (`1.4.3`); no `role` / `aria-modal` / manual focus traps on native `<dialog>`.
- **Shadow DOM SVG sprites:** `<use href="#delete">` inside `app-sidebar` requires `<symbol id="delete">` inside `app-sidebar`'s own shadow root.

## Required reading

- `AGENTS.md` — Verification Commands, Repository boundary, Git workflow, British English and TSDoc rules.
- `specification/COMPONENTS.md` §3–§10 — Closed public API, Lit standard decorators (`accessor`), i18n (`@nanostores/i18n`), logical CSS, tokens, stories, and Playwright testing rules (required for all Lit tasks: `T2`, `T4`, `T5`, `T6`, `T7`).
- `specification/data-ingestion.md` §3, §5 — Profiler thresholds, overflow rules, and `ColumnStats` metadata contract (`T1`).
- `specification/sample-datasets.md` §2–§4 — Descriptor contract, generator validation, and datasheet rules (`T1`).
- `specification/components/dialog.md` — Shared dialog layout, `observeDialogHeader`, and confirmation dialog contract (`T3`, `T4`, `T7`).
- `specification/components/button.md` — Button primitive variants and accessibility checks (`T3`, `T5`, `T7`).
- `specification/components/sidepanel.md` — `<app-column-details>` closed API and inspector rules (`T2`).
- `specification/components/sidebar.md` — `<app-sidebar>` closed API, Step 3 states, workflow dot, and visual parity (`T3`, `T6`, `T7`).
- `specification/preview-dataset.md` and `specification/workflow-steps.md` §1–§3 — Data preview, Datasheet, Set Target, and Select Features behaviour (`T2`, `T4`, `T5`, `T6`).

## Codebase context

Facts verified by `codebase-scout`, so downstream agents need not re-sweep the tree.

- **Relevant specifications:**
  - `specification/data-ingestion.md`, `specification/sample-datasets.md`, `specification/state-and-storage.md` — `ColumnType`, profiler heuristics (`MAX_TRACKED_DISTINCT = 500`, `identifierHint`), and `PersistedAppState` (`onboarding.welcomeDismissed`, `onboarding.betaTelemetryAccepted`).
  - `specification/workflow-steps.md`, `specification/app-state-and-navigation.md`, `specification/visual-design.md`, `specification/components/{button,dialog,sidebar,sidepanel,card}.md` — UI contracts and deviation registers.
  - `specification/notes/ui-fixes.md` — Source note containing unclaimed UI fix requests claimed by this plan.
- **Relevant implementation:**
  - `src/types/state.ts` (L1–120, L436–457), `src/types/dataset.ts` (L1–159), `src/types/sample-dataset.ts` (L35–111) — `ColumnType`, `ColumnStats`, `AuthoredColumn.role`, `SampleDatasetDescriptor`, `INITIAL_APP_STATE`.
  - `src/common/storage/profiler.ts` (L19–109, L225–242, L429–537, L613–637) — `DatasetProfiler`, `electColumn`, `distinctValues` cap (`500`), numeric `+1` sequence check.
  - `src/features/data/ingestion/pipeline.ts` (L41–48, L140–245, L247–326) — passes `overrides` and `implicitMissing` to `DatasetProfiler`, constructs `ColumnStats`.
  - `scripts/generate-datasets.ts` (L178–326) — validates descriptors against profiler output and datasheets.
  - `content/datasets/{breast-cancer-wisconsin,credit-card-default,compas-recidivism}/{descriptor.ts,datasheet.md}` — integer IDs currently typed `text` with `role: 'identifier'`.
  - `src/features/data/{app-data-view.ts,app-column-details.ts,app-datasheet-dialog.ts,sample-datasets.ts}` — `.remote-notice` in `app-data-view.ts` (L186–192, L801–806), `openDatasheet` (L549–573), `AppColumnDetails` (L215–317, L481–492).
  - `src/features/target/{target-eligibility.ts,app-target-view.ts}` — `ADVISORY_IDENTIFIER` (`L177–186`), `renderNotes` (`L405–427`), `renderTableRow` (`L429–453`).
  - `src/features/models/{feature-eligibility.ts,app-model-builder-view.ts}` — `IDENTIFIER` (`L157–164`), `renderSelectFeaturesSection` (`L1456–1645`).
  - `src/styles/{dialog,button,notification,train-model,workflow-dot}.styles.ts` — shared primitives (`notification.styles.ts` currently has `.notification-alert` only; `button.styles.ts` lacks `.btn-small`; `train-model.styles.ts` lacks `max-inline-size`; `workflow-dot.styles.ts` animates `0.625rem` `scale(1) → scale(30)` over `2000ms`).
  - `src/features/shell/app-sidebar.ts` (L103–283, L355–569) & `src/stores/sidebar.store.ts` (L108–151) — `.project` lacks delete button, `.step-value` wraps, `.step-train-new` lacks `.step-model-link` styling, `$sidebarState` reads `[$appState, $route]` without `$datasetResources`.
  - `src/stores/{app.store.ts,persister.ts,dataset.store.ts,scroll.store.ts,training.store.ts}` & `src/features/models/training/training-service.ts` & `src/common/storage/db.ts` (`deleteDatasetsExcept`) — protected state locks, IndexedDB cleanup, and persistence.
- **Tests and commands:**
  - `bun run check`, `bun run lint`, `bun run content:check`, `bun run build`, `bun run test:stories`, `bun run test:e2e`, `bun run plans:check` (`AGENTS.md`).
  - Affected tests: `tests/profiler.test.ts`, `tests/ingestion-pipeline.test.ts`, `tests/sample-datasets-content.test.ts`, `tests/target-eligibility.test.ts`, `tests/feature-eligibility.test.ts`, `tests/sidebar-state.test.ts`, `tests/state-and-storage.test.ts`, `tests/styles-and-primitives.test.ts`, `tests/style-tokens.test.ts`, `tests/data-selection.e2e.ts`, `tests/data-preview.e2e.ts`, `tests/target-selection.e2e.ts`, `tests/models-setup.e2e.ts`, `tests/content-dialog.e2e.ts`, `tests/app-shell.e2e.ts`, `tests/sidebar-acceptance.e2e.ts`, `tests/visual-parity.e2e.ts`, `tests/visual-parity/map.ts`.
- **Web guidance:** `dialog` and `single-line-overflow` (`modern-web-guidance`):
  - `dialog`: Use native `<dialog>` with `showModal()`, `aria-labelledby`, `autofocus` on the safe Cancel action in destructive confirmations, `closedby` progressive enhancement + pointer-down/up fallback, `dialog.returnValue = ''` reset on close, and `overscroll-behavior: contain` on dialog and backdrop (`::backdrop` `overflow: hidden`).
  - `single-line-overflow`: Truncate single-line labels with `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` while keeping the full string in the DOM for screen readers and find-in-page, and ensure grid/flex ancestors allow shrinking (`min-inline-size: 0`).
- **Visual reference:**
  - `specification/mockups/00_first-load.html` (`css/modal.css`, `css/sidebar.css`, `css/steps.css`) — `dialog.modal` padding shifts intentionally (`visual-design.md` §5.3 deviation; `tests/visual-parity/map.ts` `modal-dialog` updated).
  - `specification/mockups/01-1_remote-sample-notice.html` / `01-2_dataset-card.html` (`css/notifications.css`) — `.notification-info` reuses existing `--blue-100`, `--blue-700`, `--stone-800` tokens instead of mockup hex literals `#e5f1ff`/`#0050b3`.
  - `specification/mockups/02-1_set-target.html` / `02-2_target-set.html` (`css/button.css` `.btn-small`).
  - `specification/mockups/03-7_train-models-5-results.html` (SVG `<symbol id="delete">`, `.project-settings`).
- **Domain skills:** `lit-component-implementer` for `T2`, `T4`, `T5`, `T6`, `T7`.
- **Assumptions requiring verification:** `compas-recidivism` `id` column is verified as non-contiguous integers (`1, 3, 4, ...`) in the local remote-dataset cache; `bun run build` / `bun test tests/sample-datasets-content.test.ts` in `T1` will re-verify all 11 descriptors against their CSVs.

## Technical decisions

| Decision                                      | Chosen approach and rationale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Rejected alternative / trade-off                                                                                                                                                                                                                                                 |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identifier modelling (`ColumnType` vs `role`) | Keep `ColumnType` strictly as the value/storage type (`numeric`, `text`, etc.) and add `role?: ColumnRole` (`'feature' \| 'identifier'`) on `BaseColumnStats` (`src/types/dataset.ts`), propagated by `DatasetProfiler` and `pipeline.ts`.                                                                                                                                                                                                                                                                                                                                                                                       | Adding `'unique-id'` or `'primary-key'` to `ColumnType`: loses numeric/text parsing and alignment semantics, touches every storage/provider switch, and prevents learners from deliberately testing numeric ID overfitting in Decision Trees.                                    |
| Bounded distinctness past 500 rows            | Keep `MAX_TRACKED_DISTINCT = 500` for `distinctValues` and categorical eligibility unchanged; on overflow, allocate a 4 KiB HyperLogLog (`Uint8Array(4096)`, `p = 12`, FNV-1a 64-bit hash) per overflowing column to estimate `distinctRatio` (`hllEstimate / values`).                                                                                                                                                                                                                                                                                                                                                          | Raising `MAX_TRACKED_DISTINCT` or storing unbounded `Set<string>`: high memory risk on wide CSVs up to 200 MiB / 200 columns. HLL `p = 12` gives ~1.6% standard error at constant 4 KiB per overflowing column and 0 B when `distinct <= 500`.                                   |
| Integer & text identifier inference           | Infer `identifierHint: true` (and `role: 'identifier'`) when `numeric` has `allNumericIntegers && invalidCount === 0 && (strictPlusOneSequence \|\| distinctRatio > 0.98)`, or `text` has `!textHasWhitespace && distinctRatio > 0.98`. Sample descriptors override `role` authoritatively via `ProfileOptions.roles`.                                                                                                                                                                                                                                                                                                           | Keeping strictly `+1` sequence only: misses non-sequential integer IDs like Breast Cancer Wisconsin (`842302, 842517, ...`) and COMPAS `id` (`1, 3, 4, ...`). Including floats in uniqueness check: falsely flags continuous measurements like `area1`.                          |
| Sample ID descriptors                         | Update `breast-cancer-wisconsin` (`ID`), `credit-card-default` (`ID`), and `compas-recidivism` (`id`) from `dataType: 'text'` to `dataType: 'numeric', role: 'identifier'` (and sync their `datasheet.md` tables). Keep string IDs (`c_case_number`, `name`, etc.) as `text`.                                                                                                                                                                                                                                                                                                                                                    | Leaving integer IDs overridden to `text`: contradicts the rule that IDs are only `text` when values are text, and breaks datasheet guidance about Decision Trees splitting on `ID`.                                                                                              |
| Column Details warning                        | Pass `role` into `<app-column-details>` and render a `.notification.notification-alert` warning whenever `role === 'identifier' \|\| identifierHint` across all column types (replacing the quiet `.badge`).                                                                                                                                                                                                                                                                                                                                                                                                                     | Keeping `.badge` only on `numeric`/`text` `identifierHint`: misses sample `role: 'identifier'` columns and under-communicates the modelling trap.                                                                                                                                |
| Remote notice in Datasheet modal              | Render `<div class="notification notification-info">` inside `<app-datasheet-dialog>` when `remoteSourceUrl` is a valid `https:` URL, showing `"When loaded, this dataset will be downloaded from <a ...>{hostname}</a>."` and tokenising `.notification-info` with `--blue-100`, `--blue-700`, `--stone-800` (all >= 4.5:1 contrast).                                                                                                                                                                                                                                                                                           | Keeping `.remote-notice` on cards, linking `provenance.sourceRepositoryUrl`, or adding new hex tokens to `css/root.css`. `remoteSource.url` is the exact CSV URL fetched by the browser, and closed tokens preserve `TOK-2`.                                                     |
| `.workflow-dot-burst` WebKit fix              | Size `.workflow-dot-burst` to `12.5rem × 12.5rem` (matching `0.625rem / 0.05`) and animate `transform: translate(-50%, -50%) scale(0.05)` (`opacity: 1`) to `transform: translate(-50%, -50%) scale(1)` (`opacity: 0`) over `1500ms`.                                                                                                                                                                                                                                                                                                                                                                                            | Scaling `0.625rem` up to `scale(30)` (causes WebKit to rasterise at 10×10 px and blur/pixelate) or splitting `translate` and `transform` (risks WebKit compositing offset).                                                                                                      |
| Set Target formatting                         | Use `<td><strong>{displayName}</strong> {name}</td>` when `displayName && displayName !== name` (else `<td><strong>{name}</strong></td>`), `.btn.btn-small` in centred `.target-action-col` cells, `<small>` around notes, and `$format.get().number(count, { useGrouping: true })` for missing/invalid counts.                                                                                                                                                                                                                                                                                                                  | Repeating identical names (`Diagnosis Diagnosis`), modifying global `table.styles.ts`, or wrapping `<ul>` inside `<small>` (invalid HTML; wrap each `<li>` text in `<small>` instead).                                                                                           |
| Delete Project & reset scope                  | Add `.btn-icon.project-settings` with in-shadow `<symbol id="delete">` in `app-sidebar.ts`, opening a native `dialog.confirm-dialog` (`Cancel` autofocused first, `.btn.btn-red` `"Delete Project"`). Confirmation calls `getTrainingService().resetProject()`, emptying dataset/raw/result records in IndexedDB (`deleteDatasetsExcept(db, null)` while retaining the `TRAINING_DOMAIN_KEY` checkpoint for cross-tab safety), clearing `samata-ml:scroll`, resetting `samata-ml:state` to `INITIAL_APP_STATE` while preserving `onboarding.welcomeDismissed` and `onboarding.betaTelemetryAccepted`, and navigating to `/data`. | Clearing `betaTelemetryAccepted` alongside project data (would leave beta consent false while `welcomeDismissed` hides the consent modal) or deleting the entire `samata-db` database (would break active multi-tab `trainingDomainGeneration` / `INGESTION_LOCK` coordination). |

### Interfaces and behaviour

1. **Types (`src/types/state.ts`, `src/types/dataset.ts`):**
   - `export type ColumnRole = 'feature' | 'identifier';` in `src/types/state.ts`.
   - `BaseColumnStats` in `src/types/dataset.ts` adds `role?: ColumnRole;` (always populated by `pipeline.ts` on new ingestions; optional on the read interface so pre-existing IndexedDB records decode safely).
2. **Profiler (`src/common/storage/profiler.ts`) & Ingestion (`src/features/data/ingestion/pipeline.ts`):**
   - `ProfileOptions` adds `roles?: Record<string, ColumnRole>;`.
   - `ElectedColumn` adds `role: ColumnRole;`.
   - `IngestionSampleDescriptor.columns` adds `role?: ColumnRole;`; `resolveSource` builds `roles` from `descriptor.columns` and passes it in `ProfileOptions`; `makeColumnStats` sets `role: elected.role`.
3. **`<app-column-details>` (`src/features/data/app-column-details.ts`, Tier 2 presentational):**
   - Closed API addition: `@property() accessor role: ColumnRole = 'feature';` (attribute `'role'`).
   - `ColumnDetailsLabels` adds `identifierWarning?: string;` (default fallback `'Identifier column: likely identifies individual records and should usually be excluded from targets and model features.'`).
   - Imports `notificationStyles`; when `this.role === 'identifier' || ('identifierHint' in col && col.identifierHint)`, renders `<div class="notification notification-alert" role="note"><p class="notification-text">${this.labels.identifierWarning || ...}</p></div>`.
4. **`<app-datasheet-dialog>` (`src/features/data/app-datasheet-dialog.ts`, Tier 2 presentational):**
   - Closed API addition: `@property({ attribute: 'remote-source-url' }) accessor remoteSourceUrl: string | null = null;`.
   - `DatasheetDialogLabels` adds optional `remoteNoticeBefore?: string;` (default `'When loaded, this dataset will be downloaded from '`) and `remoteNoticeAfter?: string;` (default `'.'`).
   - Validates `remoteSourceUrl` via `new URL(url)` allowing `https:` only; renders `<div class="notification notification-info"><p class="notification-text">${before}<a href=${parsed.href} target="_blank" rel="noopener noreferrer">${parsed.hostname}</a>${after}</p></div>`.
   - No new custom events, slots, parts, or CSS custom properties.
5. **Style primitives (`src/styles/`):**
   - `dialog.styles.ts`: `dialog.modal` uses `padding-block: 0 1.5rem; padding-inline: 1.5rem;`; `.modal-header` adds `padding-block-start: 1.5rem;`; `dialog.modal:not([data-header-unpinned]) > .modal-header` uses `inset-block-start: 0;`.
   - `button.styles.ts`: `.btn.btn-small` adds `padding-block: 0.25rem; padding-inline: 0.5rem; font-size: 0.875rem;`.
   - `notification.styles.ts`: `.notification.notification-info` adds `border: 2px solid var(--blue-700); background-color: var(--blue-100); color: var(--stone-800);` (with `a` coloured `--blue-700`, `--blue-800` on hover).
   - `train-model.styles.ts`: `.train-model` adds `max-inline-size: 65rem;`.
   - `workflow-dot.styles.ts`: `.workflow-dot-burst` uses `inline-size: 12.5rem; block-size: 12.5rem; transform: translate(-50%, -50%) scale(0.05);` and `animation: workflow-dot-arrival 1500ms ease-out;` animating `transform: translate(-50%, -50%) scale(0.05); opacity: 1` → `transform: translate(-50%, -50%) scale(1); opacity: 0`.
6. **Sidebar (`src/stores/sidebar.store.ts`, `src/features/shell/app-sidebar.ts`, Tier 3 connected):**
   - Closed tag-only public API unchanged (`sidebar.md` §3).
   - `$sidebarState` reads `[$appState, $route, $datasetResources]` and exposes `targetDisplayName: string | null`.
   - `.step-value` has `overflow: hidden; white-space: nowrap; text-overflow: ellipsis; min-inline-size: 0;`.
   - `.step-train-new` shares `.step-model-link` styling rules (`flex`, border, surface/stone colours, padding, hover, `aria-current`).
   - `.project` preserves `<h2>` (`SEM-02`) and renders `<button type="button" class="btn-icon project-settings" aria-label=${t.deleteProject}>` with in-shadow `<symbol id="delete">` and a confirmation `<dialog class="confirm-dialog">`.
   - `TrainingService.resetProject()` cancels local ops, checks `INGESTION_LOCK`, empties `metadata`/`raw_records`/result entries via `deleteDatasetsExcept(db, null)`, clears `SCROLL_STORAGE_KEY`, publishes fresh `INITIAL_APP_STATE` preserving `onboarding.welcomeDismissed` and `onboarding.betaTelemetryAccepted`, clears `$datasetResources` and `$trainingSession`, and `app-sidebar` calls `navigate('/data', { replace: true })` upon confirmation success.

## Specification changes

- [ ] `specification/state-and-storage.md` §3, §10 — Document `ColumnRole` and `role` on `ColumnStats` (note `welcomeDismissed` and `betaTelemetryAccepted` preservation on project deletion); status remains `draft`.
- [ ] `specification/data-ingestion.md` §3, §5 — Document HLL overflow distinctness check for `identifierHint` / `role` inference on numeric integers and text columns, and descriptor `roles` propagation; status remains `implemented`.
- [ ] `specification/sample-datasets.md` §2–§3 — Note `role` propagation from descriptors into dataset metadata; status remains `implemented`.
- [ ] `specification/preview-dataset.md` — Update column inspector summary to include `role` identifier warnings (`role === 'identifier'` or `identifierHint`); status remains `implemented`.
- [ ] `specification/components/sidepanel.md` §2–§3 — Add `role` property, `labels.identifierWarning`, and identifier warning `.notification-alert` behaviour; status remains `implemented`.
- [ ] `specification/components/dialog.md` §5, §8 — Update `dialog.modal` (`padding: 0 1.5rem 1.5rem 1.5rem`) and `.modal-header` (`inset-block-start: 0; padding-block-start: 1.5rem`); status remains `implemented`.
- [ ] `specification/components/button.md` §3, §5, §8, §11 — Add `.btn.btn-small` modifier (`0.25rem 0.5rem`, `0.875rem`) and update non-goals/stories; status remains `draft`.
- [ ] `specification/components/sidebar.md` §4–§8 — Document `.step-value` ellipsis truncation, target `{displayName} {name}`, `.step-train-new` styling, `1500ms` `scale(0.05) → scale(1)` `.workflow-dot-burst`, and Delete Project icon button + reset confirmation; status remains `implemented`.
- [ ] `specification/workflow-steps.md` §1–§3 — Move remote notice from cards to Datasheet modal, update Set Target table (`<td>`, `<strong>{displayName}</strong> {name}`, `.btn-small`, centred Action column, `<small>` notes, grouped missing counts); status remains `partial`.
- [ ] `specification/app-state-and-navigation.md` §6.1–§6.2, §10 — Update Set Target row markup (`<td>`) and add `resetProject` / Delete Project action; status remains `draft`.
- [ ] `specification/visual-design.md` §3, §5.3 — Register `dialog.modal` top-padding shift (`DLG-UI-01`), `.notification-info` tokenisation, `.train-model` `max-inline-size: 65rem`, and `.btn-small`; status remains `partial`.
- [ ] `specification/notes/ui-fixes.md` — Remove the claimed sections (`Train Models Step`, `Move Remote Dataset Notices`, `Sidebar Improvements`, `Add Delete Button to Project`, and Delete link item under `Sidebar`), keeping unclaimed items intact.

## Implementation tasks

### T1 — Infer column `role` and identifier hints accurately; update sample descriptors

- **Depends on:** None
- **Risk:** needs care — backward compatibility for stored IndexedDB metadata lacking `role`, bounded-memory distinctness past 500 rows, and strict descriptor/datasheet validation.
- **Likely files:** `src/types/state.ts`, `src/types/dataset.ts`, `src/common/storage/profiler.ts`, `src/features/data/ingestion/pipeline.ts`, `content/datasets/breast-cancer-wisconsin/descriptor.ts`, `content/datasets/breast-cancer-wisconsin/datasheet.md`, `content/datasets/credit-card-default/descriptor.ts`, `content/datasets/credit-card-default/datasheet.md`, `content/datasets/compas-recidivism/descriptor.ts`, `content/datasets/compas-recidivism/datasheet.md`, `tests/profiler.test.ts`, `tests/ingestion-pipeline.test.ts`, `tests/sample-datasets-content.test.ts`
- **Must not touch:** `src/common/storage/indexeddb-dataset-provider.ts` — `role` is UI/eligibility metadata only; `content/datasets/*/data.csv` — never edit sample CSVs.
- **Implementation:**
  - Export `ColumnRole = 'feature' | 'identifier'` in `src/types/state.ts` and add `role?: ColumnRole` on `BaseColumnStats` in `src/types/dataset.ts`.
  - Add `roles?: Record<string, ColumnRole>` to `ProfileOptions` and `role: ColumnRole` to `ElectedColumn` in `src/common/storage/profiler.ts`.
  - In `DatasetProfiler`, when `distinctValues` overflows `MAX_TRACKED_DISTINCT` (`500`), retain `distinctOverflow = true` (leaving `distinctCount: null` and `categoricalEligible` false) and initialise a fixed 4 KiB HyperLogLog (`Uint8Array(4096)`, `p = 12`) using a 64-bit FNV-1a + splitmix64 mix on every tracked value (re-seeding from the 500 keys upon overflow, then updating per subsequent non-missing cell).
  - Compute `distinctRatio = !profile.distinctOverflow ? profile.distinctValues.size / profile.values : estimateHll(profile.hll) / profile.values`.
  - Set `identifierHint`:
    - For `numeric`: `profile.allNumericIntegers && invalidCount === 0 && ((profile.numericSequence && profile.numericSequenceCount === profile.values) || distinctRatio > 0.98)`.
    - For `text`: `!profile.textHasWhitespace && distinctRatio > 0.98`.
  - Set `role = overrideRole ?? (identifierHint ? 'identifier' : 'feature')`.
  - In `pipeline.ts`, accept optional `role?: ColumnRole` on `IngestionSampleDescriptor.columns`, pass `roles` into `DatasetProfiler`, and assign `role: elected.role` in `makeColumnStats`.
  - Update `ID` in `breast-cancer-wisconsin` and `credit-card-default` and `id` in `compas-recidivism` to `dataType: 'numeric', role: 'identifier'`, and sync the corresponding `datasheet.md` tables (plus `breast-cancer-wisconsin/datasheet.md` §4 prose if needed). Keep string identifiers (`c_case_number`, `name`, etc.) as `text`.
  - Add unit tests in `tests/profiler.test.ts` and `tests/ingestion-pipeline.test.ts` covering Breast Cancer-like non-sequential integer IDs (>500 rows), >500-row no-whitespace text IDs, continuous floats not flagged as identifiers, sample descriptor `roles` override (including non-unique `fnlwgt`-style `role: 'identifier'`), and existing `distinctOverflow` (`distinctCount: null`).
- **Acceptance criteria:**
  - [ ] `ROLE-AC-1`: `Breast Cancer Wisconsin` `ID` (both sample and unannotated upload) profiles as `type: 'numeric'`, `identifierHint: true`, `role: 'identifier'`.
  - [ ] `ROLE-AC-2`: Columns with >500 unique non-sequential integers or >500 unique no-whitespace strings infer `identifierHint: true` and `role: 'identifier'` while keeping `distinctCount: null` and never turning `categorical`; continuous floats stay `role: 'feature'`.
  - [ ] `ROLE-AC-3`: Sample descriptors with `role: 'identifier'` (including `adult-census` `fnlwgt`) write `role: 'identifier'` onto `ColumnStats`.
  - [ ] `ROLE-AC-4`: `bun run check`, `bun run content:check`, and `bun run build` pass across all sample descriptors.
- **Verification:** `bun test tests/profiler.test.ts tests/ingestion-pipeline.test.ts tests/sample-datasets-content.test.ts`, `bun run check`, `bun run content:check`, `bun run build`
- **Progress:** [ ] Not started

### T2 — Surface `role` identifier warnings in Column Details, Set Target, and Select Features

- **Depends on:** T1
- **Risk:** routine
- **Likely files:** `src/features/data/app-column-details.ts`, `src/features/data/app-column-details.stories.ts`, `src/features/data/app-data-view.ts`, `src/features/target/target-eligibility.ts`, `src/features/models/feature-eligibility.ts`, `tests/target-eligibility.test.ts`, `tests/feature-eligibility.test.ts`, `tests/data-preview.e2e.ts`, `tests/target-selection.e2e.ts`, `tests/models-setup.e2e.ts`
- **Must not touch:** `src/features/data/preview-columns.ts` — numeric identifier columns remain supported-with-warning rather than marked unsupported in the preview table.
- **Implementation:**
  - Add `@property() accessor role: ColumnRole = 'feature';` to `AppColumnDetails` (`src/features/data/app-column-details.ts`), import `notificationStyles`, and add `identifierWarning` to `ColumnDetailsLabels` (default `'Identifier column: likely identifies individual records and should usually be excluded from targets and model features.'`).
  - Pass `role=${selectedColumnStats?.role ?? selectedDescriptorColumn?.role ?? 'feature'}` from `app-data-view.ts` to `<app-column-details>`.
  - In `<app-column-details>`, replace the numeric/text `.badge` with a single warning check `isIdentifier = this.role === 'identifier' || ('identifierHint' in col && col.identifierHint)` rendering `<div class="notification notification-alert" role="note"><p class="notification-text">${this.labels.identifierWarning || ...}</p></div>` for any column type.
  - Update `target-eligibility.ts` and `feature-eligibility.ts` to check `stats.role === 'identifier'` (alongside existing `identifierHint` and `descriptor?.columns` fallback for legacy stored metadata lacking `role`).
  - Update `app-column-details.stories.ts` (including Numeric Identifier, Categorical/Text Identifier, Long label, RTL, and usage Do/Don't docs), unit tests (`target-eligibility.test.ts`, `feature-eligibility.test.ts`), and E2E tests (`data-preview.e2e.ts`, `target-selection.e2e.ts`, `models-setup.e2e.ts`) verifying `Breast Cancer Wisconsin` `ID` shows `Numeric` with identifier warnings across preview inspector, Set Target, and Select Features (unchecked by default).
- **Acceptance criteria:**
  - [ ] `ROLE-UI-1`: Column details inspector shows the identifier warning for any column with `role === 'identifier'` or `identifierHint === true`, across all column types.
  - [ ] `ROLE-UI-2`: Set Target shows `ADVISORY_IDENTIFIER` on `role: 'identifier'` columns for both samples and uploaded CSVs.
  - [ ] `ROLE-UI-3`: Select Features leaves numeric `role: 'identifier'` columns unchecked by default (`initiallySelected: false`) with `IDENTIFIER`, while keeping them selectable.
  - [ ] `ROLE-UI-4`: Co-located stories pass `bun run test:stories` with zero axe findings across variants, Long label, and RTL.
- **Verification:** `bun test tests/target-eligibility.test.ts tests/feature-eligibility.test.ts`, `bun run test:stories`, `bun run test:e2e tests/data-preview.e2e.ts tests/target-selection.e2e.ts tests/models-setup.e2e.ts`
- **Progress:** [ ] Not started

### T3 — Shared CSS fixes: `dialog.modal`, `.btn-small`, `.notification-info`, `.train-model`, and `.workflow-dot-burst`

- **Depends on:** None
- **Risk:** needs care — touches shared dialog padding parity (`modal-dialog`), WebKit `.workflow-dot-burst` animation, and token/contrast checks.
- **Likely files:** `src/styles/dialog.styles.ts`, `src/styles/dialog.stories.ts`, `src/styles/button.styles.ts`, `src/styles/button.stories.ts`, `src/styles/notification.styles.ts`, `src/styles/train-model.styles.ts`, `src/styles/workflow-dot.styles.ts`, `src/styles/workflow-dot.stories.ts`, `tests/content-dialog.e2e.ts`, `tests/visual-parity/map.ts`, `tests/styles-and-primitives.test.ts`, `tests/app-shell.e2e.ts`, `tests/sidebar-acceptance.e2e.ts`
- **Must not touch:** `css/root.css` — token vocabulary remains closed; `specification/mockups/css/*.css` — human-owned.
- **Implementation:**
  - `src/styles/dialog.styles.ts`: move `dialog.modal` padding to `padding-block: 0 1.5rem; padding-inline: 1.5rem;`, give `.modal-header` `padding-block-start: 1.5rem;`, and change `dialog.modal:not([data-header-unpinned]) > .modal-header` to `inset-block-start: 0;`. Verify `observeDialogHeader` (`scroll-padding-block-start`) and `DLG-STICKY-1` (`tests/content-dialog.e2e.ts`); update `modal-dialog` in `tests/visual-parity/map.ts` to drop `'padding-top'` (or check `padding-bottom`, `padding-left`, `padding-right`) matching the registered `DLG-UI-01` deviation.
  - `src/styles/button.styles.ts`: add `&.btn-small { padding-block: 0.25rem; padding-inline: 0.5rem; font-size: 0.875rem; }` inside `.btn`. Add a `Small` story in `src/styles/button.stories.ts` and assert `>= 24px` height and expected computed padding/font-size.
  - `src/styles/notification.styles.ts`: add `.notification-info` (`border: 2px solid var(--blue-700); background-color: var(--blue-100); color: var(--stone-800);`, and `a` styled `--blue-700`, `--blue-800` on hover). Verify contrast in `tests/styles-and-primitives.test.ts`.
  - `src/styles/train-model.styles.ts`: add `max-inline-size: 65rem;` to `.train-model`.
  - `src/styles/workflow-dot.styles.ts`: update `.workflow-dot-burst` to `inline-size: 12.5rem; block-size: 12.5rem; transform: translate(-50%, -50%) scale(0.05);` (remove separate `translate: -50% -50%`), set `animation: workflow-dot-arrival 1500ms ease-out;` inside `@media (prefers-reduced-motion: no-preference)`, and update `@keyframes workflow-dot-arrival` to `from { transform: translate(-50%, -50%) scale(0.05); opacity: 1; } to { transform: translate(-50%, -50%) scale(1); opacity: 0; }`. Update `DOT-AC-5` in `tests/sidebar-acceptance.e2e.ts` for `1500ms` / `12.5rem`.
- **Acceptance criteria:**
  - [ ] `UI-PRIM-1`: `dialog.modal` computes `0 24px 24px 24px` padding and `.modal-header` stays pinned at `inset-block-start: 0` with `24px` block-start padding while scrolling (`DLG-STICKY-1`).
  - [ ] `UI-PRIM-2`: `.btn.btn-small` renders `0.25rem 0.5rem` padding, `0.875rem` font size, and `>= 24px` target height.
  - [ ] `UI-PRIM-3`: `.notification.notification-info` uses only closed `css/root.css` tokens and meets `>= 4.5:1` text contrast.
  - [ ] `UI-PRIM-4`: `.train-model` never exceeds `65rem` (`1040px` at default root size).
  - [ ] `UI-PRIM-5`: `.workflow-dot-burst` uses `12.5rem` box size and animates `scale(0.05) → scale(1)` (`opacity: 1 → 0`) over `1500ms` with centred `translate(-50%, -50%)`.
- **Verification:** `bun test tests/styles-and-primitives.test.ts tests/style-tokens.test.ts`, `bun run test:stories`, `bun run test:e2e tests/content-dialog.e2e.ts tests/app-shell.e2e.ts tests/sidebar-acceptance.e2e.ts`
- **Progress:** [ ] Not started

### T4 — Move remote dataset download notice into Datasheet modal

- **Depends on:** T3
- **Risk:** routine
- **Likely files:** `src/features/data/app-data-view.ts`, `src/features/data/app-datasheet-dialog.ts`, `src/features/data/app-data-view.stories.ts`, `tests/data-selection.e2e.ts`, `tests/data-preview.e2e.ts`
- **Must not touch:** `src/features/data/app-dataset-card.ts` — card public API stays closed.
- **Implementation:**
  - Remove `<p class="remote-notice">` and `.remote-notice` CSS from `src/features/data/app-data-view.ts`.
  - Add `@property({ attribute: 'remote-source-url' }) accessor remoteSourceUrl: string | null = null;` to `AppDatasheetDialog` (`src/features/data/app-datasheet-dialog.ts`), extend `DatasheetDialogLabels` with `remoteNoticeBefore?: string` and `remoteNoticeAfter?: string`, and import `notificationStyles`.
  - Inside `app-datasheet-dialog.ts`, validate `remoteSourceUrl` with `new URL(...)` (`protocol === 'https:'`) and render `<div class="notification notification-info"><p class="notification-text">${before}<a href=${parsed.href} target="_blank" rel="noopener noreferrer">${parsed.hostname}</a>${after}</p></div>` at the top of `.modal-content` when `status === 'ready'` (or while loading once descriptor resolves).
  - In `app-data-view.ts`, pass `remoteSourceUrl` from `loadSampleDescriptor(datasetId)` (`descriptor.files.csvOrigin === 'remote' ? descriptor.remoteSource?.url ?? null : null`) when opening the Datasheet modal from either `/data` selection cards or Dataset Preview.
  - Update `tests/data-selection.e2e.ts` (`DSP-AC-6`) and `tests/data-preview.e2e.ts` to verify `.remote-notice` is gone from cards and `.notification.notification-info` appears in remote Datasheet modals with the hostname link (`target="_blank"`, `rel="noopener noreferrer"`) and is absent for bundled datasets.
- **Acceptance criteria:**
  - [ ] `REMOTE-UI-1`: Selection cards on `/data` render zero `.remote-notice` elements.
  - [ ] `REMOTE-UI-2`: Remote sample Datasheet modals (from selection or preview) show `<div class="notification notification-info">` containing `"When loaded, this dataset will be downloaded from {hostname}."` linked to `remoteSource.url`.
  - [ ] `REMOTE-UI-3`: Bundled sample Datasheet modals omit `.notification-info`.
- **Verification:** `bun run check`, `bun run test:e2e tests/data-selection.e2e.ts tests/data-preview.e2e.ts`
- **Progress:** [ ] Not started

### T5 — Set Target table formatting (`<td>`, `displayName`, `.btn-small`, centred Action column, `<small>` notes, grouped counts)

- **Depends on:** T1, T2, T3
- **Risk:** routine
- **Likely files:** `src/features/target/app-target-view.ts`, `src/features/target/target-eligibility.ts`, `src/features/target/app-target-view.stories.ts`, `tests/target-eligibility.test.ts`, `tests/target-selection.e2e.ts`
- **Must not touch:** `src/styles/table.styles.ts` — keep generic table primitive unchanged; scope target action centring to `app-target-view.ts`.
- **Implementation:**
  - In `app-target-view.ts` `renderTableRow`:
    - Replace `<th scope="row">${row.name}</th>` with `<td>`.
    - Resolve `displayName` from `resources.descriptor?.columns.find((c) => c.name === row.name)?.displayName?.trim()`; render `<strong>${displayName}</strong> ${row.name}` when `displayName && displayName !== row.name`, else `<strong>${row.name}</strong>`.
    - Add `btn-small` to both `.btn` buttons (`Current Target` and `Set as Target`).
    - Add `target-action-col` class to both the Action `<th>` and `<td>` with `text-align: center;`.
  - In `app-target-view.ts` `renderNotes` / `getNoteParams`:
    - Format `ADVISORY_MISSING_VALUES` count as `$format.get().number(count, { useGrouping: true })` (passing `formattedCount` or formatting in `app-target-view.ts` / `target-eligibility.ts` while keeping `formatTargetNote` unit-testable with number or formatted string).
    - Wrap single-note output in `<small>...</small>` (replacing `<span>...</span>`) and wrap each `<li>` note text in `<small>...</small>` inside `<ul class="notes-list">` so every note renders in `<small>`.
  - Update `src/features/target/app-target-view.stories.ts` and `tests/target-selection.e2e.ts` / `tests/target-eligibility.test.ts` (including sample `displayName` vs equal name, uploaded CSV, grouped missing count >= 1,000, `<small>` notes, `.btn-small`, centred Action cells, Long label, RTL).
- **Acceptance criteria:**
  - [ ] `TARGET-UI-2`: Column Name cells in `tbody` are `<td>` (zero `tbody th`), rendering `<strong>{displayName}</strong> {name}` when `displayName` differs from `name` and `<strong>{name}</strong>` otherwise.
  - [ ] `TARGET-UI-3`: Action header and cells have `text-align: center` and buttons carry `.btn.btn-small`.
  - [ ] `TARGET-UI-4`: All Notes cells render their text inside `<small>` (no `<span>`) and `ADVISORY_MISSING_VALUES` displays grouped counts with commas (e.g. `1,234 missing or invalid values.`).
- **Verification:** `bun run check`, `bun run test:stories`, `bun run test:e2e tests/target-selection.e2e.ts`
- **Progress:** [ ] Not started

### T6 — Sidebar fixes: `.step-value` ellipsis, target `{displayName} {name}`, and Step 3 `.step-train-new` styling

- **Depends on:** T3
- **Risk:** needs care — updates `$sidebarState` dependencies and Step 3 visual appearance (verify against `tests/visual-parity.e2e.ts` and `tests/sidebar-acceptance.e2e.ts`).
- **Likely files:** `src/stores/sidebar.store.ts`, `src/features/shell/app-sidebar.ts`, `src/features/shell/app-sidebar.stories.ts`, `tests/sidebar-state.test.ts`, `tests/sidebar-acceptance.e2e.ts`, `tests/visual-parity.e2e.ts`, `tests/visual-parity/map.ts`
- **Must not touch:** `specification/plans/shell-verification-follow-ups.md` — keep separate stub plan untouched.
- **Implementation:**
  - In `src/stores/sidebar.store.ts`: subscribe `$sidebarState` to `[$appState, $route, $datasetResources]` and project `targetDisplayName`: when `state.dataset && state.target && resources.datasetId === state.dataset.id`, look up `resources.descriptor?.columns.find((c) => c.name === state.target)?.displayName?.trim() ?? null`.
  - In `src/features/shell/app-sidebar.ts`:
    - Format Step 2 `.step-value` target name as `${targetDisplayName} ${target.name}` when `targetDisplayName && targetDisplayName !== target.name`, else `${target.name}`.
    - Add `overflow: hidden; white-space: nowrap; text-overflow: ellipsis;` (with `min-inline-size: 0;`) on `.step-value`, keeping full text in the DOM (`single-line-overflow`).
    - Apply `.step-model-link` layout, border, background, padding, text, and `[aria-current]` styling to `.step-train-new` alongside `.step-model-link` so Step 3 renders full button styling on `<a class="step-train-new" href="/models/new">` after a target is set.
  - Update `tests/sidebar-state.test.ts`, `app-sidebar.stories.ts`, `tests/sidebar-acceptance.e2e.ts`, and `tests/visual-parity.e2e.ts` (if Step 3 screenshot baselines change intentionally with `.step-train-new` styling; verify paired reference comparison).
- **Acceptance criteria:**
  - [ ] `SIDE-FIX-1`: `.step-value` truncates long values on a single line with ellipsis (`white-space: nowrap; overflow: hidden; text-overflow: ellipsis`) without expanding the sidebar.
  - [ ] `SIDE-FIX-2`: Step 2 `.step-value` displays `{displayName} {name}` for sample targets when `displayName !== name`, and `{name}` when equal or for uploads.
  - [ ] `SIDE-FIX-3`: Step 3 renders `a.step-link` before target selection and `div.step-link.step-model-navigation` with `a.step-link-small` and styled `ul.step-models > li.step-model > a.step-train-new` after target selection (`MW-MODEL-1` and `SIDE-AC-5` pass).
- **Verification:** `bun test tests/sidebar-state.test.ts`, `bun run test:stories`, `bun run test:e2e tests/sidebar-acceptance.e2e.ts tests/visual-parity.e2e.ts`
- **Progress:** [ ] Not started

### T7 — Delete Project action, confirmation modal, and full state/IndexedDB reset

- **Depends on:** T3, T6
- **Risk:** needs care — coordinates training locks, IndexedDB cleanup, `localStorage` reset preserving `welcomeDismissed` and `betaTelemetryAccepted`, and `/data` navigation.
- **Likely files:** `src/stores/app.store.ts`, `src/stores/persister.ts`, `src/stores/training.store.ts`, `src/features/models/training/training-service.ts`, `src/features/shell/app-sidebar.ts`, `src/features/shell/app-sidebar.stories.ts`, `tests/state-and-storage.test.ts`, `tests/app-shell.e2e.ts`, `tests/sidebar-acceptance.e2e.ts`, `tests/visual-parity/map.ts`, `tests/visual-parity.e2e.ts`
- **Must not touch:** `src/common/storage/db.ts` — preserve the checkpoint row contract while using `deleteDatasetsExcept(db, null)` to empty dataset, raw-row, and result records.
- **Implementation:**
  - Add `resetTrainingSession()` (or equivalent store reset helper) in `src/stores/training.store.ts`.
  - Add `resetProject()` to `TrainingService` (`src/features/models/training/training-service.ts`): cancel local training/ingestion attempts, acquire `INGESTION_LOCK` (rejecting with remote-training busy status if another tab is training), run `deleteDatasetsExcept(db, null)` to empty `metadata`, `raw_records`, and model result entries in IndexedDB, clear `SCROLL_STORAGE_KEY` (`clearScroll` / `localStorage.removeItem`), and commit a fresh `INITIAL_APP_STATE` preserving only `onboarding: { welcomeDismissed, betaTelemetryAccepted }` via protected snapshot publication (`persister.ts`), then clear `$datasetResources` and training session state.
  - In `src/features/shell/app-sidebar.ts`:
    - Add `<svg class="symbols" aria-hidden="true">` containing `<symbol id="delete" ...>` (from `03-7_train-models-5-results.html`) inside the sidebar shadow root.
    - Inside `<section class="project">` (retaining `<h2>` per `SEM-02`), add `<button type="button" class="btn-icon project-settings" aria-label=${t.deleteProject} @click=${this.handleDeleteProjectOpen}>` with `<svg class="icon" aria-hidden="true" focusable="false"><use href="#delete"></use></svg>`, styled in `grid-area: button; align-self: center; justify-self: center;`.
    - Add native `<dialog class="confirm-dialog" aria-labelledby="delete-project-title" closedby=${busy ? 'none' : 'closerequest'}>` (reusing `dialogStyles` + `buttonStyles`): Cancel first (`autofocus`), `.btn.btn-red` `"Delete Project"`, plain-text body explaining that all loaded data, target selection, and trained models will be permanently deleted and cannot be undone, plus remote-training / retry-saving alert handling.
    - On confirmation success, close the dialog and call `navigate('/data', { replace: true })` (if current route is not `/data`).
  - Add unit tests in `tests/state-and-storage.test.ts` and E2E coverage in `tests/app-shell.e2e.ts` / `tests/sidebar-acceptance.e2e.ts` covering Cancel, Escape, busy remote-training guard, IndexedDB emptiness, `localStorage` reset preserving `welcomeDismissed` and `betaTelemetryAccepted`, `/data` navigation, and reload persistence without re-opening the welcome modal. Check `sidebar-project` visual parity in `tests/visual-parity/map.ts` and `tests/visual-parity.e2e.ts`.
- **Acceptance criteria:**
  - [ ] `PROJ-DEL-1`: Sidebar `.project` renders `<button type="button" class="btn-icon project-settings" aria-label="Delete Project">` with the `#delete` icon.
  - [ ] `PROJ-DEL-2`: Activating it opens `dialog.confirm-dialog` with Cancel focused first and `"Delete Project"` (`.btn.btn-red`); Cancel or Escape closes it leaving state and IndexedDB untouched.
  - [ ] `PROJ-DEL-3`: Confirming `"Delete Project"` empties IndexedDB dataset/row/result stores, clears `samata-ml:scroll`, resets `samata-ml:state` to initial defaults preserving `onboarding.welcomeDismissed` and `onboarding.betaTelemetryAccepted`, and navigates to `/data` selection mode.
  - [ ] `PROJ-DEL-4`: Reloading after project deletion retains the clean initial `/data` state and does not show the welcome modal when `welcomeDismissed` was `true`.
- **Verification:** `bun test tests/state-and-storage.test.ts`, `bun run check`, `bun run test:stories`, `bun run test:e2e tests/app-shell.e2e.ts tests/sidebar-acceptance.e2e.ts tests/visual-parity.e2e.ts`
- **Progress:** [ ] Not started

### T8 — Sync specifications and `specification/notes/ui-fixes.md`

- **Depends on:** T1, T2, T3, T4, T5, T6, T7
- **Risk:** routine
- **Likely files:** `specification/state-and-storage.md`, `specification/data-ingestion.md`, `specification/sample-datasets.md`, `specification/preview-dataset.md`, `specification/components/sidepanel.md`, `specification/components/dialog.md`, `specification/components/button.md`, `specification/components/sidebar.md`, `specification/workflow-steps.md`, `specification/app-state-and-navigation.md`, `specification/visual-design.md`, `specification/notes/ui-fixes.md`, `specification/HUMAN.md`
- **Must not touch:** `src/`, `tests/`, `content/`, `css/`
- **Implementation:** Update every specification listed under `## Specification changes` to describe the implemented rules in present tense (keeping status alignment with `specification/README.md`), remove claimed items from `specification/notes/ui-fixes.md`, and update `specification/HUMAN.md` if any UI-fix note reference changes.
- **Acceptance criteria:**
  - [ ] `SPEC-SYNC-1`: All items in `## Specification changes` are ticked and consistent with `specification/README.md`.
  - [ ] `SPEC-SYNC-2`: `bun run plans:check` and all repository checks pass.
- **Verification:** `bun run plans:check`, `bun run check`, `bun run lint`, `bun run content:check`, `bun run build`, `bun run test:stories`, `bun run test:e2e:blocking`
- **Progress:** [ ] Not started

## Verification and definition of done

- [ ] All task acceptance criteria met (`ROLE-AC-1..4`, `ROLE-UI-1..4`, `UI-PRIM-1..5`, `REMOTE-UI-1..3`, `TARGET-UI-2..4`, `SIDE-FIX-1..3`, `PROJ-DEL-1..4`, `SPEC-SYNC-1..2`).
- [ ] `bun run check`, `bun run lint`, `bun run content:check`, `bun run build`, `bun run test:stories`, `bun run test:e2e:blocking`, and `bun run test:e2e:advisory` pass cleanly (or any advisory chromium contrast findings outside changed files match existing `tests/a11y-feature-findings.ts`).
- [ ] Token check (`tests/style-tokens.test.ts`), WCAG 2.2 AA (`>= 24px` target size, `>= 4.5:1` contrast, keyboard/Escape focus return, reduced motion, RTL), and parity mappings verified.
- [ ] Every item under _Specification changes_ is ticked, and specifications match the implemented code.
- [ ] No unintended changes outside the tasks' likely files.

## Risks and open questions

- **Blocking:** None
- **Non-blocking:**
  - `tests/visual-parity.e2e.ts` (`sidebar-*` screenshots and `modal-dialog` / `target-*` assertions): adding the `.project-settings` button in `.project`, fixing `.step-train-new` CSS, and shifting `dialog.modal` top padding to `.modal-header` intentionally alter rendered shell/modal boxes; verify paired screenshots and `tests/visual-parity/map.ts` in `T3`/`T6`/`T7`.
  - `compas-recidivism` is a remote dataset (`remoteSource`): build-time validation of `id: 'numeric'` relies on the cached CSV or network access on first build.
  - `lit-component-implementer` skill applies to `T2`, `T4`, `T5`, `T6`, and `T7`.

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

| When (UTC)           | Change               | Reason                                                                                                       |
| -------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------ |
| 2026-11-28T18:45:40Z | Initial draft        | Column `role` inference/warnings, UI polish fixes, Delete Project, and Sidebar Step 3 fix requested by user. |
| 2026-11-28T18:48:11Z | Invalidated approval | Fix T7 Must not touch field to path-only grammar                                                             |
