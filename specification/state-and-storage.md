# Application State Persistence

**Status:** draft — schema, ordinary persistence, acknowledged protected commits, startup reconciliation, cross-tab training coordination and project reset recovery are implemented. General multi-tab preferences and future migrations remain target. See [Known gap 14](README.md#known-gaps).

> **Source of truth:** [workflow-steps.md](workflow-steps.md). Navigation, routing, step behaviour and scroll memory are specified in [app-state-and-navigation.md](app-state-and-navigation.md) (now the hybrid router + store design). This document specifies **how state is stored**: keys, schema, write scheduling, IndexedDB reconciliation, multi-tab behaviour, versioning.
>
> Formerly `plans/store-pipline-state.md`; moved here 2026-11-12. Still a draft until the open questions in [§11](#11-open-questions) are answered.

## 1. Purpose

Persisted state exists so that **reloading the tab, or opening the base URL in a new tab, shows exactly the UI the user last saw** (app-state-and-navigation.md goal G3), without keeping dataset rows in reactive application memory.

It stores _what the user has done and chosen_. _Where the user is_ comes from the URL; the one exception is `resumePath`, which is what `/` resolves to.

## 2. Storage Split

| Data                                                           | Where                                                                           | Why                                                                                                     |
| :------------------------------------------------------------- | :------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------ |
| Workflow state, UI selections, model records, headline metrics | `localStorage` key `samata-ml:state`                                            | Small, needed synchronously at startup before first render and before routing                           |
| Scroll snapshots                                               | `localStorage` key `samata-ml:scroll`                                           | Written far more often than the rest; separate key keeps writes small and lets multi-tab sync ignore it |
| Dataset rows                                                   | IndexedDB `samata-db` → `raw_records`                                           | Large, streamed in slices ([data-ingestion.md](data-ingestion.md))                                      |
| Column statistics (histograms, category counts, median)        | IndexedDB `samata-db` → `metadata`                                              | Unbounded (up to 100 bins × columns, arbitrary category counts)                                         |
| Detailed classification results and completed training logs    | IndexedDB `samata-db` → `model_results`, key `[datasetId, modelNum]`            | Large and read on demand for Section 5 and later results views                                          |
| Training domain checkpoint                                     | IndexedDB `samata-db` → `model_results`, key `["samata-ml:training-domain", 0]` | Retained generation and pending protected publication                                                   |

`localStorage` is synchronous and quota-limited (~5 MB); it MUST NOT hold dataset rows, column statistics or per-row results. A `localStorage` write failure MUST NOT break the app (§4.3).

## 3. Persisted Schema

```typescript
export const STATE_STORAGE_KEY = 'samata-ml:state';
export const SCROLL_STORAGE_KEY = 'samata-ml:scroll';
export const STORAGE_VERSION = 1;

/** Canonical column vocabulary for UI and state; inference details live in data-ingestion.md. */
export type ColumnType =
	| 'numeric'
	| 'categorical'
	| 'boolean'
	| 'date'
	| 'time'
	| 'datetime'
	| 'text';

export interface ColumnSummary {
	name: string;
	type: ColumnType;
	missingCount: number;
}

export type ColumnRole = 'feature' | 'identifier';

/** Lightweight dataset identity. Rows and statistics live in IndexedDB. */
export interface DatasetSummary {
	id: string;
	name: string;
	source: 'sample' | 'upload';
	/** Catalogue id for a sample dataset; uploads omit this property. */
	sampleId?: string;
	rowCount: number;
	columns: ColumnSummary[];
}

export type WorkflowPath =
	| '/data'
	| '/target'
	| '/models'
	| '/models/new'
	| `/models/${number}`
	| '/results';

export type ModelSectionId =
	| 'choose-model'
	| 'select-features'
	| 'configure-model'
	| 'configure-training'
	| 'training'
	| 'results';

export type HyperparameterValue = number | string | boolean | number[] | null;

export interface HyperparameterConfig {
	mode: 'manual' | 'tuning';
	/** Sparse canonical overrides: only options that differ from the default; inactive ones are kept. */
	values: Record<string, HyperparameterValue>;
	tuningSearchSpace?: Record<string, HyperparameterValue[]>;
}

/** Canonical training setup in memory. The two CV fold counts are equal. */
export type ValidationMethodology =
	| { type: 'one_shot'; testRatio: 0.2; randomState: 42 }
	| { type: 'nested_cv'; outerFolds: number; innerFolds: number; randomState: 42 };

export type MulticlassStrategy = 'native' | 'one-vs-rest' | 'one-vs-one';

export type TrainingStage =
	| 'preparing'
	| 'fitting'
	| 'cross-validation'
	| 'refitting'
	| 'evaluating'
	| 'saving';

export interface TrainingProgress {
	percent: number | null;
	stage: TrainingStage;
	phase: string | null;
	statusMessage: string;
}

export interface TrainingError {
	code: 'TRAINING_FAILED' | 'TRAINING_CANCELLED' | 'TRAINING_INTERRUPTED_BY_RELOAD';
	message: string;
	timestamp: number;
	details?: string;
}

export interface TrainingTimings {
	/** Per-step rows for nested CV / hyperparameter tuning, plus a total. */
	steps: { label: string; durationMs: number }[];
	totalMs: number;
}

export type ModelStatus = 'draft' | 'training' | 'trained';

export type ModelColor =
	| 'amber'
	| 'blue'
	| 'teal'
	| 'purple'
	| 'red'
	| 'green'
	| 'pink'
	| 'sky'
	| 'olive'
	| 'neutral';

/** One entry per model; `num` is the `{num}` in `/models/{num}`. */
export interface ModelRecord {
	num: number;
	createdAt: number;
	status: ModelStatus;
	completedSteps: ModelSectionId[];

	/** Section 1 – Choose Model. `web-ml` model id. */
	modelId: string | null;
	/** Section 2 – Select Features. Never contains the target. */
	features: string[];
	/** Section 2 – model-specific extras, e.g. one-hot encoding, regularisation. */
	modelOptions: Record<string, HyperparameterValue>;
	/** Section 3 – Configure Model. */
	hyperparameters: HyperparameterConfig;
	multiclass: MulticlassStrategy | null;
	/** Section 4 – Training Setup. */
	trainingSetup: ValidationMethodology | null;

	/** Section 5 – Training. */
	progress: TrainingProgress | null;
	resultRevision: string | null; // Current run ID while training or trained.
	provisionalCompletedRunId?: string | null;
	modelLabel?: string | null;
	modelColor?: ModelColor;
	error: TrainingError | null;
	timings: TrainingTimings | null;
	durationMs: number | null;

	/**
	 * Headline metrics for the /models table and /results; full results live in IndexedDB.
	 * `{ balancedAccuracy, accuracy, macroF1 }` from the pooled held-out report, plus
	 * `balancedAccuracySd` when there are at least two partitions. Null for a model that is
	 * not trained or whose saved result is a Phase 3 (version 1) result.
	 */
	metrics: Record<string, number> | null;

	/**
	 * Per-model UI selections (e.g. `featureSelectionInitialised: boolean`, `trainingLogOpen`).
	 * `featureSelectionInitialised` tracks whether initial eligible features were populated once
	 * on Choose Model completion, ensuring intentional user toggles (including empty selections)
	 * survive reload and reopening. `results` holds the numbered-result preferences below.
	 */
	ui: Record<string, unknown> & { results?: Partial<ModelResultsUi> };
}

/** Numbered-result display preferences. Absent fields use the defaults shown. */
export interface ModelResultsUi {
	/** Index into the 101 stored threshold cutoffs; default 50 (0.50). */
	thresholdIndex: number;
	/** Selected true-class index for more than 20 classes; default null (the twenty largest). */
	classFilter: number | null;
	/** Legacy More metrics preference. Decoded for compatibility and ignored on the numbered route. */
	moreMetricsOpen: boolean;
}

/** Cross-model comparison preferences, owned by dataset, target and context epoch. */
export type ComparisonColumn =
	| 'balancedAccuracy'
	| 'macroF1'
	| 'mcc'
	| 'accuracy'
	| 'rocAuc'
	| 'averagePrecision'
	| 'logLoss'
	| 'brier'
	| 'ece'
	| 'gap'
	| 'sd'
	| 'iqr'
	| 'falsePositives'
	| 'falseNegatives'
	| 'errors'
	| 'fitDuration';
export interface ComparisonOwner {
	datasetId: string;
	target: string;
	epoch: number;
}
export interface ComparisonUi {
	seenModelNums: number[] | null;
	selected: number[];
	pairA: number | null;
	pairB: number | null;
	ropeWidth: number;
	classFilter: number | null;
	importanceSort: 'average' | 'disagreement' | 'alphabetical'; // default 'average'
	importanceShare: boolean; // default false
	importanceShowAll: boolean; // default false
}

export interface PersistedAppState {
	version: typeof STORAGE_VERSION;
	updatedAt: number;

	onboarding: { welcomeDismissed: boolean; betaTelemetryAccepted: boolean };

	/** What `/` resolves to. Always a workflow path, never a reserved path. */
	resumePath: WorkflowPath;

	dataset: DatasetSummary | null;
	data: {
		/** Picker or preview on /data. A stored value, not derived. */
		mode: 'select' | 'preview';
		/** Column whose details <aside> is open. */
		selectedColumn: string | null;
	};

	/** Target column name. Meaningful only when `dataset !== null`. */
	target: string | null;

	models: ModelRecord[];
	/** Next `num` to allocate. Monotonic; numbers are never reused. */
	nextModelNum: number;
	/** Current unfinished provisional model. */
	newModelNum: number | null;
	/** Next swatch palette position in the active dataset and target context. */
	nextModelColorIndex: number;
	trainingDomainGeneration: number; // Zero for legacy v1 state.
	lastProjectResetGeneration: number; // Absent or invalid on the wire reads as zero.
	comparisonContextEpoch: number; // Zero for legacy v1 state.

	/** UI selections owned by the active dataset and target context. */
	results: { owner: ComparisonOwner | null; ui: ComparisonUi };
}

export interface ScrollSnapshot {
	/** window.innerWidth (CSS px) when saved. */
	viewportWidth: number;
	/** Document block scroll offset. */
	top: number;
	/** Document inline scroll offset (`scrollX`, raw so RTL negatives round-trip); absent in older snapshots. */
	left?: number;
	regions?: Record<string, { top: number; left: number }>;
	savedAt: number;
}

export interface PersistedScroll {
	version: typeof STORAGE_VERSION;
	/** Keys: `data:select`, `data:preview`, `target`, `models`, `models/{num}`, `results`. */
	snapshots: Record<string, ScrollSnapshot>;
}
```

Defaults on first load: `welcomeDismissed: false`, `resumePath: '/data'`, `dataset: null`, `data: { mode: 'select', selectedColumn: null }`, `target: null`, `models: []`, `nextModelNum: 1`, `newModelNum: null`, `nextModelColorIndex: 0`, `trainingDomainGeneration: 0`, `comparisonContextEpoch: 0`, unowned comparison defaults and no scroll snapshots. Comparison defaults are null `seenModelNums`, empty selection, null pair, width 0.01 and null class filter.

The v1 wire and protected domain accept older snapshots with no provisional pointer, swatch cursor, run pin or presentation fields. Invalid pointers, blank or invalid pins and labels read as absent. An absent or invalid cursor starts at zero. An invalid colour is treated as missing. The optional `ResultEnvelopeV2.modelLabel` owns the saved label and the model record mirrors it. The catalogue name is the display fallback. These fields do not enter worker requests, training fingerprints or partition hashes.

Full IndexedDB column statistics have an optional `role: ColumnRole`; the lightweight summary omits it. New ingestion writes the role. On read, the effective role is the first valid value from stored statistics and the authored sample descriptor. If neither supplies a valid role, a legacy numeric or text identifier hint resolves to `identifier` and all other columns resolve to `feature`. Legacy data needs no rewrite to use this rule.

### Training Setup on the v1 wire

| In memory                                                              | JSON written to v1                                              |
| :--------------------------------------------------------------------- | :-------------------------------------------------------------- |
| `null`                                                                 | `null` (unset)                                                  |
| `{ type: 'one_shot', testRatio: 0.2, randomState: 42 }`                | `{ type: 'train_test_split', testRatio: 0.2, randomState: 42 }` |
| `{ type: 'nested_cv', outerFolds: n, innerFolds: n, randomState: 42 }` | The same `nested_cv` fields                                     |

A private codec produces fresh canonical objects on read. It supplies seed 42 for seedless historical forms and upgrades legacy `k_fold_cv` with `folds: n` to equal inner and outer counts. It accepts historical `train_test_split` only at ratio 0.2 and historical `nested_cv` only with equal counts. Counts must be finite integers from 2 through 10. Required fields must be own properties of a plain record. A supplied seed other than 42, unsafe own keys (`__proto__`, `constructor`, `prototype`), an unknown tag, or a missing or invalid shape records a malformed outcome for the owning model. Explicit `null` records an unset outcome. Both read as `null` in memory and are distinguished during reconciliation (§6).

## 4. Write Scheduling

The persister encodes v1 state and coordinates normal browser writes with the protected journal. The training service and startup reconciliation use acknowledged persistence for lifecycle operations. Ordinary changes update in-memory state immediately. Their writer merges eligible changes under the state lock against the latest published generation and retains the protected dataset pointer, target, model membership and lifecycle.

### 4.1 Triggers

| Change                                                                                                                                                                     | Persistence                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Dataset publication and discard, target changes, provisional allocation and abandonment, wizard step completion, training entry and exit, View Results and startup repairs | Acknowledged protected commit                                           |
| Resume path, onboarding, UI selections and interactive draft edits                                                                                                         | Prompt best-effort write                                                |
| Fold-count and free-form hyperparameter edits                                                                                                                              | Debounced about 300 ms                                                  |
| Compact training progress                                                                                                                                                  | Throttled to at most one write per second                               |
| Log disclosure                                                                                                                                                             | Best-effort immediate flush                                             |
| Scroll snapshots                                                                                                                                                           | Debounced about 150 ms, with navigation and document visibility flushes |

The persister requests a flush on `pagehide` and when the document becomes hidden. A form submission is checked against the persisted draft and can acknowledge the captured eligible edit before starting the protected attempt.

### 4.2 Protected commits

The protected writer uses `samata-ml:training-state` to validate the current generation, publish already committed recovery work and serialise each new operation. It stages the next protected domain and increments the generation in IndexedDB. Result insertion and resource deletion join the same transaction as the pending journal row. After the transaction commits, the persister writes the candidate v1 snapshot with that generation and clears the exact pending entry. The checkpoint row retains the generation even after publication. The state write and journal clear acknowledge the operation before normal workflow progression.

The reserved result-store checkpoint carries the operation ID, kind and protected domain snapshot when pending. Result lookup, dataset deletion and orphan cleanup exclude the reservation. Readers accept v1 and v2. The first project reset atomically promotes the checkpoint to v2. A v2 header's positive safe-integer `lastProjectResetGeneration` cannot exceed its generation. Its non-negative safe-integer `comparisonContextEpoch` also matches the pending domain's epoch, when present. Subsequent protected mutations retain v2 and the reset watermark, update the epoch monotonically, and keep both fields after acknowledgement.

Provisional allocation and abandonment validate the captured dataset, target, epoch, model creation identity and current pointer as applicable. Abandonment removes the one matching unfinished draft and clears its pointer before acknowledging, without reusing its number. A concurrent successful finish retains the trained result. Ordinary state merges protect the pointer, cursor, result pin and saved presentation fields.

Steps 1–3 publish eligible edited values and completion in one guarded checkpoint. The acknowledged generation and latest eligible draft must match the captured base. The committed candidate includes `featureSelectionInitialised` when choosing a model. Eligible newer unrelated edits and UI preferences survive publication. A committed recovery uses the same operation ID and candidate. Step 4 uses the acknowledged training start and saved setup.

The first successful provisional finish clears `newModelNum` and records `provisionalCompletedRunId` with the matching result in the same transaction. Reconciliation and later historical numeric reruns preserve the pin. First acknowledged finishes assign colours in the listed palette order and advance the independent cursor modulo ten. Historical trained models lacking a colour get deterministic positions in ascending number order from the decoded cursor. The next finish persists those positions before assigning its own. Replay retains an existing assignment. Dataset and target resets start a fresh palette sequence.

#### Delete Project

The confirmation captures the dataset, target and comparison epoch. A guarded preflight validates that capture and reads the scroll wire before cancelling matching local loads and training. Local attempts settle before the reset requests the non-waiting exclusive resource lock. The reset intent gates new local loads and training starts. Remote work holding the lock returns busy. Under the resource and state locks, the reset rechecks the capture and scroll wire and settles pending publication before committing.

The reset advances the protected generation and comparison epoch, empties the domain including the model numbering and comparison preferences, clears datasets and row data, and deletes result rows on both sides of the reserved checkpoint key. All resource deletion and the pending `reset-project` candidate join one IndexedDB transaction. Publication writes the v1 app snapshot at that generation with `resumePath: '/data'`, preserves the initiating welcome-dismissal and beta-consent flags with monotonic beta acceptance, writes the empty v1 scroll snapshot, and clears the exact pending entry last. A replay finishes both writes even if the state write already succeeded. It neither repeats deletion nor advances counters again.

### 4.3 Failure handling

Ordinary edits continue in memory when `localStorage` throws. The persister shows a save-failure notice and can reclaim scroll snapshots before retrying a quota failure. Protected operations surface an explicit response for an unavailable read, a conflicting generation, a read-only version or a failed write. A failure before the IndexedDB commit leaves the prior published resources and domain intact. An unavailable read provides no evidence of missing data.

After the IndexedDB commit, failures retain the pending candidate in the durable checkpoint. Further protected mutations wait on successful publication. Retry saving and startup replay the same operation and generation. A saving session retains its last measured percentage until publication acknowledges 100%. A committed discard keeps the confirmation in recovery. The app shell withholds unreconciled workflow views until saved work can be restored.

An unavailable scroll read or transient write failure can be retried. A confirmed newer scroll version leaves its bytes intact and latches the scroll writer read-only for the document, including quota recovery and later reads of supported bytes. Reset preflight and replay then report `reload-required`. **Reload** starts a new document, which can recover if the wire is absent or supported. If it is still newer, the shell explains that saved work requires a compatible app version. A committed owner may use **Check save status** to adopt an exact acknowledgement in memory. It verifies the operation's generation against the cleared v2 checkpoint, reset watermark and app snapshot, without publishing through the read-only writer. Later protected work supersedes the token.

## 5. UI State Persistence Rule

> Any user-controlled UI state that is not a transient overlay MUST be persisted, and MUST live in a store with an action, not in a component's private `@state`.

This is what makes "exact same UI" enforceable as the app grows. Each new feature spec MUST add its UI state to the registry below or state why it is transient.

| UI state                                                                     | Persisted as                                         | Notes                                                                                                                                                                                |
| :--------------------------------------------------------------------------- | :--------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Welcome modal dismissed                                                      | `onboarding.welcomeDismissed`                        |                                                                                                                                                                                      |
| Beta analytics notice accepted                                               | `onboarding.betaTelemetryAccepted`                   | Monotonic cross-tab acceptance (`false \|\|` stored); `dismissWelcome` leaves it `false`; `acceptBetaTelemetry` sets both flags                                                      |
| `/data` picker vs preview                                                    | `data.mode`                                          |                                                                                                                                                                                      |
| Open column-details aside                                                    | `data.selectedColumn`                                |                                                                                                                                                                                      |
| Preview table scroll offsets (document)                                      | `ScrollSnapshot.top` and `left` under `data:preview` |                                                                                                                                                                                      |
| Page scroll, per step                                                        | `PersistedScroll.snapshots[key]`                     | Ignored if viewport width differs                                                                                                                                                    |
| Per-model section completion                                                 | `ModelRecord.completedSteps`                         | Drives section selection and completion checks                                                                                                                                       |
| Feature initialisation state                                                 | `ModelRecord.ui.featureSelectionInitialised`         | Tracks one-time population on model continue                                                                                                                                         |
| Chosen model, features, options, hyperparameters, multiclass, training setup | `ModelRecord.*`                                      | Committed values                                                                                                                                                                     |
| Training log disclosure                                                      | `ModelRecord.ui.trainingLogOpen`                     | Boolean, defaults to closed when absent                                                                                                                                              |
| Numbered-result threshold and class filter                                   | `ModelRecord.ui.results`                             | `setModelResultsUi`. Invalid fields drop to defaults. Details, Training Details and the terms disclosure start closed on a fresh view. Legacy `moreMetricsOpen` is still decodable.  |
| Compare Results view                                                         | `results.ui`                                         | Seen model numbers, up to eight selected models, ordered pair, ROPE width, class filter and feature importance sort, share and show-all choices. Owned by dataset, target and epoch. |
| Location                                                                     | URL, plus `resumePath` for `/`                       |                                                                                                                                                                                      |

**Transient (never persisted):** reserved-route modals (including `/help/training-setup`; these are restored only because the URL says so), Datasheet, Upload, Model Description and Delete Project dialogs, the initiating reset token, focus, hover, uncommitted field text (including empty, out-of-range and native invalid fold drafts), fold errors and their live announcements, in-flight ingestion state, upload validation errors, live training progress between throttled writes. The committed reset candidate is durable independently of its dialog.

Presentational components MUST NOT import stores (COMPONENTS.md §2). They receive the value as a property and emit an event; a connected component calls the action.

### Compare Results preferences

The connected route reconciles choices for the acknowledged `results.owner` through the comparison store and `setComparisonUi`. The owner includes dataset ID, target and the comparison epoch. Only the current owner can commit changes. A context replacement clears the preference. Deletion prunes a model number and a pair that uses it. Retraining in the same model slot retains the saved choice, while full run identity protects each resource and analysis from stale replies.

`seenModelNums: null` means initial selection is pending. Wait until the trained classifier candidates have settled, then select the first eight usable numbers in ascending order. Keep the pending state while none is usable. For later batches, fill open slots with newly eligible numbers in order and mark the whole batch as seen, including numbers arriving at capacity. An intentionally empty selection survives reload. The selected list is unique, ascending and capped at eight. The seen list is unique and ascending with no eight-item cap. A temporarily unavailable run retains its selection preference and is excluded from joint work. Use the first two usable selected numbers when an ordered pair is absent or invalid.

The v1 reader migrates an owned legacy record with a valid 64-character hexadecimal group fingerprint or a non-empty saved selection. After model-number validation it preserves the selection, including zero or one, and marks the owner's existing trained classifier numbers as seen. An untouched legacy record and an unowned record initialise normally. Preserve valid pair, width, filter and importance preferences. The next preference write omits the former `fingerprint` and `sort` fields. The storage version remains v1.

Results expansion, an over-limit checkbox attempt, invalid width text, focus and tooltip visibility are transient. Valid width and other analysis choices are the persisted values.

## 6. IndexedDB Reconciliation

Startup reads v1 storage and the IndexedDB checkpoint under the state lock. It replays any pending committed operation before exposing workflow views. A storage access failure enters recovery. Available but missing or invalid dataset metadata or results are handled separately.

1. Validate the active dataset and eligible target. Confirmed resource loss clears the dependent state and scroll keys. Valid resources remain available when an unrelated record needs repair.
2. Validate model identifiers, features and counters. A trained model requires an envelope with the same dataset, target, model creation identity, effective configuration and result revision. Version 2 `StoredEvaluation` must agree with the retained rows, class axis and strategy. Recover the headline metrics from it as on first publication. A valid version 1 result stays trained with `metrics: null` and shows the legacy message. A missing or invalid envelope reopens the draft with a result-loss notice.

   The numbered result reads the envelope on demand through `$modelResults` (session-only and keyed by model number and full run identity). A result that goes missing after View Results shows the lost state until the next startup can reconcile it. A demoted historical numeric draft can recover the saved setup. A completed provisional visit with a missing or mismatched pin remains read-only and offers a Models link.

3. For a training model, probe the exclusive per-model lock. Preserve a live run owned in another tab. When no owner remains, acknowledge an interrupted draft with its setup retained and Section 4 open.
4. Apply model-local Training Setup decoding outcomes after result and lock checks. A malformed draft setup, or an unset setup with stale Section 4–6 markers, reopens Section 4. Keep the diagnostic created by result-loss or interruption recovery.
5. Publish any protected repair before orphan cleanup. Under the exclusive ingestion lock, reread the acknowledged pointer and journal, and clean unpublished or superseded data while retaining the active dataset, its result rows and the checkpoint. When the lock is busy or publication is unresolved, defer cleanup.

Ingestion stages rows and metadata under a fresh dataset ID. After ingestion, the replacement queues its exclusive hand-off, checks that the staged metadata still exists and publishes the new pointer before cleaning the previous dataset. If startup removes a staged upload before it has a replacement checkpoint, the hand-off rejects that upload with the current dataset preserved. A pending or acknowledged replacement is protected from orphan cleanup.

Guarded reads take the reset watermark from the v2 checkpoint. An acknowledged v2 checkpoint with a missing app snapshot starts from the empty project at that watermark, using one greater than the header's comparison epoch. A pending candidate replays its recorded epoch. Startup must finish replay before cleanup. Cleanup accepts an acknowledged v1 or v2 checkpoint and defers on a pending or unknown one.

## 7. Multi-Tab Behaviour

IndexedDB and the v1 state key are shared. Tabs keep their own URL, active view, focus and local workers. On a state storage event, a tab validates the generation under the state lock and applies newer acknowledged protected state in place, and also adopts `onboarding.betaTelemetryAccepted: true` into memory without writing back to storage. Ordinary writes merge `onboarding` monotonically so a second tab's `welcomeDismissed` stays local while `betaTelemetryAccepted: true` propagates (`local.betaTelemetryAccepted || stored.betaTelemetryAccepted`). The receiving tab keeps its local resume route and workflow focus. Scroll-key changes and general ordinary preference sync are outside this contract.

A reset adoption retains a receiving tab's URL, in-memory resume route and surviving focus. It drops retired project resources and stale scroll state. Ordinary app and scroll writes compare their captured reset watermark to the guarded current value under the state lock, including debounced, navigation, visibility and pagehide writes. Stale writes cannot restore removed data or an earlier durable resume path. A newer beta acceptance may still merge. A pending reset bars ordinary publication. The shell checks the checkpoint on focus, visibility and every five seconds while visible. This coalesced probe schedules guarded refresh only, covering an owner exit or an acknowledgement without a second app-state storage event. Failed live replay gates the affected view until recovery succeeds.

An unsaved training log disclosure edit stays visible during refresh and can still be saved after a generation advance when the dataset, target, model number and model creation time match. A saved edit stops participating in later merges. A replaced identity drops its pending edit. Checkpoint replay keeps an existing saved disclosure unless a matching local edit is pending.

Comparison preferences are guarded separately from the protected domain. Their owner must match both the source and final destination dataset, target and epoch before a saved or dirty candidate can be merged. Authoritative preferences survive unrelated protected updates; a valid dirty same-context edit can remain in memory for the next ordinary flush while the saved snapshot remains the acknowledgement baseline. A stale or malformed owner falls back to unowned defaults. Dataset or target replacement, confirmed full model discard and loss recovery advance the epoch and clear preferences atomically; replay retains the captured epoch and does not increment twice. Individual model removal prunes its number rather than resetting unrelated same-context choices.

Training takes the shared `samata-ml:ingestion` lock and the exclusive `samata-ml:training:{num}` lock through settlement. A confirmation cancels local attempts and waits for settlement before trying the exclusive ingestion lock. When another tab owns a shared training lock, keep the confirmation open with a remote-training notice. A different tab can replay a pending publication under the state lock. After that tab clears a finish checkpoint, the owning tab's **Retry saving** can adopt the guarded snapshot without waiting for a storage event. The owner verifies the original result and tries to save a matching unsaved disclosure before completing the session. The same recovery applies when a later storage event prompts the owner to load the result first. A denied preference write leaves the disclosure visible in memory with the save-failure notice.

For a committed worker failure or cancellation, **Retry saving** restores the guarded draft and settles the original stopped session. The owner checks the committed generation, captured dataset, target, model creation, configuration and safe error under the resource and state locks. Another tab can acknowledge the checkpoint, and an owner refresh may adopt it even when no later storage event arrives. Each committed stop remains recoverable by its exact run if another model advances the shared checkpoint. The matching local wizard retains the acknowledged safe reason even if an earlier command notice was present. It can retry the same setup or return to Step 4. A replaced or restarted model retires the older publication notice and partial progress.

## 8. Versioning & Validation

- Every persisted blob has `version`. `STORAGE_VERSION` starts at `1`; the earlier `ml_app_fsm_state_v1` key and the `Pipeline` proxy design were never implemented and need no migration.
- `STORAGE_VERSION` stays `1` for Phase 1: `HyperparameterValue` only gains `null`, and no earlier release wrote option values because Section 3 never rendered, so no persisted blob changes shape. A bump would discard every user's state, because no migration exists.
- Persisted `hyperparameters.values` are validated: numbers must be finite, values are `null`, string, boolean, number or finite number array, and prototype keys (`__proto__`, `constructor`, `prototype`) are rejected; a state that fails is discarded wholesale like any other shape failure.
- Reads use a hand-written runtime shape check. JSON that fails to parse, fails envelope validation, or has a version below current without a migration falls back to fresh defaults. Training Setup decoding is a model-local exception to envelope rejection (§3, §6). The v1 wire remains compatible with the previous reader.
- A version **higher** than the running code understands (a stale tab after a deploy) yields fresh defaults in memory and puts the persister into **read-only mode** for that key for the lifetime of the document: the tab runs from memory and never overwrites newer data.
- Phase 3 keeps localStorage at v1 and IndexedDB at v2. Missing generation, revision and disclosure fields use their historical defaults. A versioned result envelope is validated before reuse. An old key-only result is treated as unavailable for that model. The checkpoint is validated separately. Advanced version migrations remain target.
- Compare Results retains the v1 wire version. A missing comparison epoch defaults to zero. An invalid epoch resets comparison preferences, and an invalid explicit pending checkpoint epoch uses invalid-checkpoint handling. Validate the owned selection, seen list, pair, width and filter using the comparison preference rules in §5. Invalid importance sort, share and Show all choices default to `'average'`, `false` and `false`.
- Historical v1 blobs lacking `onboarding.betaTelemetryAccepted` normalise to `false`; if present and non-boolean, validation rejects the blob.
- Project reset keeps app and scroll storage at v1 and the database at its current schema. The dedicated checkpoint advances to v2 as described in §4. Older bundles reject the v2 checkpoint's guarded writes even after acknowledgement and require reload before persisting project, resume or scroll changes. Rows staged by an earlier worker cannot become the active dataset and are eligible for guarded orphan cleanup.

## 9. Design Rationale

**Why is the dataset not in `localStorage`?** Datasets can be large and `localStorage` is synchronous, size-limited and unsuitable for streaming or slice reads. Only a summary (id, name, size, column names/types/missing counts) is stored so the sidebar and blocked-state logic work at startup without touching IndexedDB.

**Why store `data.mode` instead of deriving it?** The old rule (`datasetId !== null && modelType === null`) conflated "dataset exists" with "user is looking at the preview". The new workflow lets the user have a dataset _and_ return to the picker, and a reload must show the same one.

**Why a separate scroll key?** Scroll updates are frequent and low-value; isolating them keeps the main blob small, avoids rewriting model data on every scroll tick, and lets multi-tab sync ignore them.

**Why store `status: 'training'` when it cannot be resumed?** It is needed to detect an interrupted run and to let a second tab know training is happening elsewhere. The old design excluded `trainingStatus` entirely, which made both impossible and meant a reload during training showed a normal-looking form with no explanation.

**Why hydrate before routing?** The router's blocked-state and resume logic must evaluate against hydrated state; otherwise a reloaded session would look empty and flash the wrong page.

**Why not a `Proxy`-based auto-persisting object?** It only observes top-level assignments, so deep edits (`models[2].features.push(...)`) would not persist, and it conflicts with the nanostores/immutable-action rule in COMPONENTS.md §5.

## 10. Inconsistencies Found and How They Are Resolved

| #  | Where                             | Inconsistency                                                                                                                                                          | Resolution                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| :- | :-------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1  | Old store plan                    | Persisted `currentStep`, global `modelType`/`hyperparameters`/`selectedFeatures`                                                                                       | URL replaces `currentStep`; per-model `ModelRecord` replaces globals (workflow-steps §3)                                                                                                                                                                                                                                                                                                                                                                |
| 2  | Old store plan                    | Route guards **redirect** a reloaded session to the first step                                                                                                         | Navigation is never blocked or redirected by state; pages that cannot display show a `.notification` (app-state-and-navigation.md §4)                                                                                                                                                                                                                                                                                                                   |
| 3  | Old store plan                    | `trainingStatus`, `resultsId` not persisted                                                                                                                            | Status is persisted so interruption is detectable; results are persisted in IndexedDB                                                                                                                                                                                                                                                                                                                                                                   |
| 4  | Column type vocabularies          | Earlier specifications used different vocabularies for workflow, inference and dataset metadata.                                                                       | `src/types/state.ts` defines the canonical `ColumnType`: `numeric \| categorical \| boolean \| date \| time \| datetime \| text`. Inference and persisted dataset metadata use the same union; the temporal subtype (`date`, `time` or `datetime`) is a type, while numeric integer-ness, date order, epoch unit and time precision are statistics, not separate types. Dataset sample metadata is defined in [sample-datasets.md](sample-datasets.md). |
| 5  | preview-dataset vs data-ingestion | Single active dataset, stores `dataset`/`metadata`, key `dataset_stats`, clear-on-upload **vs** `samata-db`, `metadata`/`raw_records`, compound `[datasetId,rowIndex]` | data-ingestion is canonical; "one _active_ dataset" is a policy enforced after a successful upload (§6)                                                                                                                                                                                                                                                                                                                                                 |
| 6  | Old store plan                    | `Pipeline.initialize()` singleton with `Proxy` state                                                                                                                   | Nanostores + actions + persister (§9)                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 7  | Old FSM plan                      | URL-paste dataset source                                                                                                                                               | Removed; workflow-steps has samples + upload only. (Sample datasets are still fetched by URL internally.)                                                                                                                                                                                                                                                                                                                                               |
| 8  | preview-dataset                   | Preview shown when `datasetId !== null && modelType === null`                                                                                                          | `data.mode` (§9)                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 9  | README / COMPONENTS               | `state-and-storage.md` was referenced but did not exist                                                                                                                | Resolved 2026-11-12: this file moved here                                                                                                                                                                                                                                                                                                                                                                                                               |

## 11. Open Questions

1. ~~Promote this file and rename the navigation spec~~ — done 2026-11-12.
2. Should upload content be identified by a content hash so re-uploading the same file keeps downstream state? (Currently each upload gets a new `id`, so it counts as a different dataset.)
