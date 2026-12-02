import { describe, expect, it, beforeEach } from 'bun:test';
import {
	comparisonOwner,
	migrateComparisonResults,
	ownedComparisonResults,
	reconcileSavedRunComparisonUi,
	ropeFractionToPoints,
	ropePointsToFraction
} from '../src/stores/comparison-preferences';
import {
	chooseSavedRunComparisonModels,
	prepareSavedRunComparison
} from '../src/stores/comparison.store';
import type { ModelResultsResource } from '../src/stores/model-results.store';
import {
	$appState,
	chooseModel,
	createModel,
	completeSection,
	reopenSection,
	setFeatures,
	initialiseFeatureSelection,
	startTraining,
	updateTrainingProgress,
	trainingSucceeded,
	trainingFailed,
	cancelTraining,
	confirmDiscardModels,
	loadDatasetSucceeded,
	setTarget,
	setDataMode,
	setSelectedColumn,
	dismissWelcome,
	acceptBetaTelemetry,
	setResumePath,
	toggleFeature,
	setModelOptions,
	setMulticlassStrategy,
	setHyperparameters,
	setTrainingSetup,
	setModelResultsUi,
	setComparisonUi,
	setTrainingLogOpen,
	recoverInterrupted
} from '../src/stores/app.store';
import {
	$hasDataset,
	$hasTarget,
	$trainedModels,
	$canCompare,
	blockedReason
} from '../src/stores/predicates';
import {
	adoptStoredBetaAcceptance,
	initPersister,
	stopPersister,
	flushNow,
	MemoryStorage,
	mergeOnboarding,
	readAppSnapshot,
	readPersistedState,
	publishNewerTrainingSnapshot,
	TRAINING_STATE_LOCK,
	type StorageAdapter
} from '../src/stores/persister';
import { installFakeIndexedDB } from './helpers/fake-indexeddb';
import { createTrainingTestLocks } from './helpers/training-locks';
import { reconcileStartupState, type IndexedDBAdapter } from '../src/stores/reconciler';
import { $scrollState } from '../src/stores/scroll.store';
import {
	DEFAULT_ONE_SHOT_SETUP,
	INITIAL_APP_STATE,
	INITIAL_SCROLL_STATE,
	SCROLL_STORAGE_KEY,
	STATE_STORAGE_KEY,
	STORAGE_VERSION,
	type DatasetSummary,
	type ModelRecord,
	type PersistedAppState,
	type ScrollSnapshot,
	type ValidationMethodology
} from '../src/types/state';
import type { TrainingRunIdentity } from '../src/types/model-result';
import { irisCrossValidation } from './fixtures/results/evaluations';

function trainingIdentity(modelNum: number) {
	const state = $appState.get();
	return {
		datasetId: state.dataset?.id ?? 'no-dataset',
		target: state.target ?? 'no-target',
		modelNum,
		modelCreatedAt: state.models.find((model) => model.num === modelNum)?.createdAt ?? 0,
		configurationKey: 'test-configuration',
		runId: 'test-run-' + modelNum
	};
}

const sampleDataset: DatasetSummary = {
	id: 'dataset-123',
	name: 'Iris Flower Dataset',
	source: 'sample',
	rowCount: 150,
	columns: [
		{ name: 'sepal_length', type: 'numeric', missingCount: 0 },
		{ name: 'sepal_width', type: 'numeric', missingCount: 0 },
		{ name: 'petal_length', type: 'numeric', missingCount: 0 },
		{ name: 'species', type: 'categorical', missingCount: 0 },
		{ name: 'notes', type: 'text', missingCount: 0 }
	]
};

type HistoricalTrainingState = Omit<PersistedAppState, 'models'> & {
	models: (Omit<ModelRecord, 'trainingSetup'> & {
		trainingSetup: { type: 'k_fold_cv'; folds: number };
	})[];
};

const fiveFolds = {
	type: 'nested_cv',
	outerFolds: 5,
	innerFolds: 5,
	randomState: 42
} satisfies ValidationMethodology;

describe('comparison preference ownership', () => {
	beforeEach(() => {
		stopPersister();
		$appState.set({ ...INITIAL_APP_STATE });
		loadDatasetSucceeded(sampleDataset);
		setTarget('species');
		createModel();
		createModel();
	});

	it('MCR-01: preserves owned legacy choices, including empty and partial selections', () => {
		const state = $appState.get();
		const models = state.models.map((model) => ({
			...model,
			status: 'trained' as const,
			modelId: 'logistic-regression'
		}));
		const owner = comparisonOwner(state)!;
		const { seenModelNums: _seenModelNums, ...legacyDefaults } = state.results.ui;
		const ui = {
			...legacyDefaults,
			fingerprint: 'a'.repeat(64),
			sort: { column: 'accuracy' as const, direction: 'ascending' as const },
			ropeWidth: 0.02,
			classFilter: 2,
			importanceSort: 'disagreement' as const,
			importanceShare: true,
			importanceShowAll: true
		};
		const owned = { ...state, models, results: { owner, ui } };
		const migrated = migrateComparisonResults(owned);
		expect(migrated.ui).toEqual({
			selected: [],
			seenModelNums: [1, 2],
			pairA: null,
			pairB: null,
			ropeWidth: 0.02,
			classFilter: 2,
			importanceSort: 'disagreement',
			importanceShare: true,
			importanceShowAll: true
		});
		const partial = {
			...owned,
			results: { owner, ui: { ...ui, fingerprint: null, selected: [2, 99, 2] } }
		};
		expect(migrateComparisonResults(partial).ui).toMatchObject({
			selected: [2],
			seenModelNums: [1, 2]
		});
		const untouched = { ...owned, results: { owner, ui: { ...ui, fingerprint: null } } };
		const pending = migrateComparisonResults(untouched);
		expect(pending.ui).toMatchObject({ seenModelNums: null, ropeWidth: 0.02, classFilter: 2 });
		const candidates = [
			{ num: 2, status: 'ready' },
			{ num: 1, status: 'legacy' }
		] as const;
		expect(reconcileSavedRunComparisonUi(pending.ui, candidates).selected).toEqual([2]);
		expect(reconcileSavedRunComparisonUi(migrated.ui, candidates)).toBe(migrated.ui);
		expect(
			ownedComparisonResults({ ...owned, results: migrated }, { ...owned, target: 'notes' })
		).toMatchObject({
			owner: null,
			ui: { seenModelNums: null, selected: [], ropeWidth: 0.01, classFilter: null }
		});
		expect(
			ownedComparisonResults(
				{ ...owned, results: migrated },
				{
					...owned,
					comparisonContextEpoch: owner.epoch + 1
				}
			).owner
		).toBeNull();
	});

	it('MCR-01: fills slots after a batch settles, remembers capacity and prunes deleted numbers on reload', () => {
		const state = $appState.get();
		const owner = comparisonOwner(state)!;
		const initial = ownedComparisonResults(state, state).ui;
		const candidates = Array.from({ length: 10 }, (_, index) => ({
			num: 10 - index,
			status: 'ready' as const
		}));
		expect(reconcileSavedRunComparisonUi(initial, [{ num: 1, status: 'lost' }])).toBe(initial);
		expect(
			reconcileSavedRunComparisonUi(initial, [...candidates, { num: 11, status: 'loading' }])
		).toBe(initial);
		const full = reconcileSavedRunComparisonUi(initial, candidates);
		expect(full.selected).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
		expect(full.seenModelNums).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
		const deselected = { ...full, selected: [1, 2, 3, 4, 5, 6, 8], pairA: 8, pairB: 1 };
		const models = Array.from({ length: 11 }, (_, i) => ({ ...state.models[0]!, num: i + 1 }));
		const snapshot = { ...state, models, results: { owner, ui: deselected } };
		const restored = migrateComparisonResults(JSON.parse(JSON.stringify(snapshot)));
		expect(restored.ui).toEqual(deselected);
		expect(reconcileSavedRunComparisonUi(restored.ui, candidates)).toBe(restored.ui);
		const grown = reconcileSavedRunComparisonUi(restored.ui, [
			...candidates,
			{ num: 11, status: 'ready' }
		]);
		expect(grown.selected).toEqual([1, 2, 3, 4, 5, 6, 8, 11]);
		const afterDeletion = ownedComparisonResults(snapshot, {
			...snapshot,
			models: models.filter(({ num }) => num !== 8)
		});
		expect(afterDeletion.ui.selected).toEqual([1, 2, 3, 4, 5, 6]);
		expect(afterDeletion.ui.seenModelNums).toEqual([1, 2, 3, 4, 5, 6, 7, 9, 10]);
		expect(afterDeletion.ui.pairA).toBeNull();
		expect(afterDeletion.ui.pairB).toBeNull();
	});

	it('MCR-01/03: keeps choices across retries and retraining and carries distinct run identities', () => {
		const state = $appState.get();
		const owner = comparisonOwner(state)!;
		const models = Array.from({ length: 5 }, (_, i) => ({
			...state.models[0]!,
			num: i + 1,
			status: 'trained' as const,
			modelId: 'logistic-regression',
			resultRevision: `run-${i + 1}`
		}));
		const identity = (num: number): TrainingRunIdentity => ({
			...trainingIdentity(num),
			modelCreatedAt: models[num - 1]!.createdAt,
			runId: models[num - 1]!.resultRevision
		});
		const evaluation = irisCrossValidation();
		const resource = (
			num: number,
			status: ModelResultsResource['status']
		): ModelResultsResource => ({
			identity: identity(num),
			status,
			evaluation: status === 'ready' ? evaluation : null,
			error: ''
		});
		const snapshot = { ...state, models };
		const resources = {
			1: resource(1, 'ready'),
			2: resource(2, 'ready'),
			3: resource(3, 'legacy'),
			4: resource(4, 'lost'),
			5: resource(5, 'error')
		};
		const initial = prepareSavedRunComparison(owner, snapshot, resources, identity)!;
		expect(initial.candidates.slice(2)).toMatchObject([
			{ num: 3, status: 'legacy', recovery: 'retrain' },
			{ num: 4, status: 'lost', recovery: 'retry' },
			{ num: 5, status: 'error', recovery: 'retry' }
		]);
		expect(initial.selectedModels.map(({ label }) => label)).toEqual([
			initial.selectedModels[0]!.label,
			initial.selectedModels[0]!.label
		]);
		expect(initial.selectedModels.map(({ num, identity }) => [num, identity.runId])).toEqual([
			[1, 'run-1'],
			[2, 'run-2']
		]);
		expect(initial.pair?.map(({ num }) => num)).toEqual([1, 2]);
		const reversed = { ...initial.preferences.ui, pairA: 2, pairB: 1 };
		const saved = { ...snapshot, results: { owner, ui: reversed } };
		expect(
			prepareSavedRunComparison(owner, saved, resources, identity)?.pair?.map(
				({ num }) => num
			)
		).toEqual([2, 1]);
		const retrying = prepareSavedRunComparison(
			owner,
			saved,
			{ ...resources, 2: resource(2, 'loading') },
			identity
		)!;
		expect(retrying.preferences.ui.selected).toEqual([1, 2]);
		expect(retrying.selectedModels.map(({ num }) => num)).toEqual([1]);
		expect(retrying.pair).toBeNull();
		expect(chooseSavedRunComparisonModels(retrying, []).selected).toEqual([2]);
		const deselected = chooseSavedRunComparisonModels(initial, []);
		expect(
			prepareSavedRunComparison(
				owner,
				{ ...snapshot, results: { owner, ui: deselected } },
				resources,
				identity
			)?.preferences.ui.selected
		).toEqual([]);
		const retrained = {
			...snapshot,
			models: models.map((model) =>
				model.num === 2 ? { ...model, resultRevision: 'retry-2' } : model
			),
			results: { owner, ui: chooseSavedRunComparisonModels(initial, [1]) }
		};
		const activeIdentity = (num: number) =>
			num === 2 ? { ...identity(num), runId: 'retry-2' } : identity(num);
		expect(
			prepareSavedRunComparison(owner, retrained, resources, activeIdentity)?.candidates[1]
				?.status
		).toBe('loading');
		const retrainedResources = {
			...resources,
			2: { ...resources[2], identity: activeIdentity(2) }
		};
		expect(
			prepareSavedRunComparison(owner, retrained, retrainedResources, activeIdentity)
				?.preferences.ui.selected
		).toEqual([1]);
		expect(
			prepareSavedRunComparison(
				owner,
				{
					...retrained,
					comparisonContextEpoch: owner.epoch + 1
				},
				retrainedResources,
				activeIdentity
			)
		).toBeNull();
	});

	it('SCROLL-LEFT-1: round trips an inline offset, accepts a legacy snapshot and rejects a non-finite left', () => {
		const storage = new MemoryStorage();
		initPersister(storage);
		const withLeft: ScrollSnapshot = {
			viewportWidth: 1024,
			top: 10,
			left: -40,
			savedAt: 1
		};
		const legacy: ScrollSnapshot = { viewportWidth: 1024, top: 20, savedAt: 2 };
		$scrollState.set({
			version: STORAGE_VERSION,
			snapshots: { 'data:preview': withLeft, target: legacy }
		});
		flushNow();
		const read = readPersistedState(storage);
		expect(read.scroll.snapshots['data:preview']).toEqual(withLeft);
		expect(read.scroll.snapshots.target).toEqual(legacy);
		expect(read.scroll.snapshots.target?.left).toBeUndefined();
		stopPersister();

		const invalid = new MemoryStorage();
		invalid.setItem(
			SCROLL_STORAGE_KEY,
			JSON.stringify({
				version: STORAGE_VERSION,
				snapshots: { 'data:preview': { ...withLeft, left: 'wide' } }
			})
		);
		expect(readPersistedState(invalid).scroll.snapshots).toEqual({});
	});

	it('WML-P5-STATE-1: round trips owned choices and sanitises invalid values', async () => {
		const storage = new MemoryStorage();
		initPersister(storage);
		const owner = comparisonOwner($appState.get())!;
		setComparisonUi(owner, {
			seenModelNums: [2, 1, 99],
			selected: [2, 1, 2, 99],
			ropeWidth: 0.5
		});
		flushNow();
		const read = await reconcileStartupState(storage);
		expect(read.results.owner).toEqual(owner);
		expect(read.results.ui.selected).toEqual([1, 2]);
		expect(read.results.ui.seenModelNums).toEqual([1, 2]);
		expect(read.results.ui.ropeWidth).toBe(0.01);
		stopPersister();
	});

	it('CFI-STATE-1: repairs invalid importance choices and round trips valid ones', async () => {
		const storage = new MemoryStorage();
		initPersister(storage);
		const owner = comparisonOwner($appState.get())!;
		setComparisonUi(owner, {
			importanceSort: 'sideways',
			importanceShare: 'yes',
			importanceShowAll: 1
		} as never);
		flushNow();
		let read = await reconcileStartupState(storage);
		expect(read.results.ui).toMatchObject({
			importanceSort: 'average',
			importanceShare: false,
			importanceShowAll: false
		});
		setComparisonUi(owner, {
			importanceSort: 'disagreement',
			importanceShare: true,
			importanceShowAll: true
		});
		flushNow();
		read = await reconcileStartupState(storage);
		expect(read.results.ui).toMatchObject({
			importanceSort: 'disagreement',
			importanceShare: true,
			importanceShowAll: true
		});
		stopPersister();
	});

	it('MCR-09: migrates an intentional empty choice on read and drops obsolete v1 fields on write', () => {
		const storage = new MemoryStorage();
		const state = $appState.get();
		const owner = comparisonOwner(state)!;
		const models = state.models.map((model) => ({
			...model,
			status: 'trained',
			modelId: model.num === 1 ? 'logistic-regression' : 'retired-model'
		}));
		const legacy = JSON.stringify({
			...state,
			models,
			results: {
				owner,
				ui: {
					fingerprint: 'a'.repeat(64),
					sort: { column: 'accuracy', direction: 'descending' },
					selected: [],
					ropeWidth: 0.02
				}
			}
		});
		storage.setItem(STATE_STORAGE_KEY, legacy);
		const snapshot = readAppSnapshot(storage);
		if (!snapshot.ok || !snapshot.state) throw new Error('Expected the v1 snapshot to decode');
		expect(snapshot.state.results).toMatchObject({
			owner,
			ui: { selected: [], seenModelNums: [1], ropeWidth: 0.02 }
		});
		expect(storage.getItem(STATE_STORAGE_KEY)).toBe(legacy);
		$appState.set(snapshot.state);
		initPersister(storage);
		setComparisonUi(owner, { ropeWidth: 0.025 });
		flushNow();
		const written = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
		expect(written.version).toBe(STORAGE_VERSION);
		expect(written.results.ui).toMatchObject({
			selected: [],
			seenModelNums: [1],
			ropeWidth: 0.025
		});
		expect(written.results.ui).not.toHaveProperty('fingerprint');
		expect(written.results.ui).not.toHaveProperty('sort');
		expect(readAppSnapshot(storage)).toMatchObject({
			ok: true,
			state: { results: { ui: { selected: [], seenModelNums: [1] } } }
		});
	});

	it('WML-P5-STATE-1: legacy preferences and invalid epochs recover without discarding the domain', () => {
		const storage = new MemoryStorage();
		const state = $appState.get();
		storage.setItem(STATE_STORAGE_KEY, JSON.stringify({ ...state, results: { ui: {} } }));
		let read = readAppSnapshot(storage);
		expect(read.ok && read.state).toMatchObject({
			dataset: { id: sampleDataset.id },
			models: [{ num: 1 }, { num: 2 }],
			results: { owner: null, ui: { seenModelNums: null } }
		});
		storage.setItem(
			STATE_STORAGE_KEY,
			JSON.stringify({ ...state, comparisonContextEpoch: -1 })
		);
		read = readAppSnapshot(storage);
		expect(read.ok && read.state).toMatchObject({
			comparisonContextEpoch: 0,
			dataset: { id: sampleDataset.id },
			results: { owner: null }
		});
	});

	it('WML-P5-STATE-2: rejects delayed choices after A to B to A', () => {
		const original = comparisonOwner($appState.get())!;
		setComparisonUi(original, {
			seenModelNums: [1, 2],
			selected: [1, 2],
			ropeWidth: 0.02
		});
		expect(setTarget('sepal_length')).toBe(false);
		confirmDiscardModels();
		setTarget('sepal_length');
		setTarget('species');
		createModel();
		createModel();
		setComparisonUi(original, {
			seenModelNums: [1, 2],
			selected: [1, 2],
			ropeWidth: 0.02
		});
		expect($appState.get().results.owner).toBeNull();
		expect($appState.get().results.ui.seenModelNums).toBeNull();
	});

	it('WML-P5-STATE-1: limits selections and keeps an intentional empty selection', () => {
		for (let i = 0; i < 8; i++) createModel();
		const owner = comparisonOwner($appState.get())!;
		setComparisonUi(owner, {
			seenModelNums: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
			selected: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
			pairA: 2,
			pairB: 1
		});
		expect($appState.get().results.ui.selected).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
		expect([$appState.get().results.ui.pairA, $appState.get().results.ui.pairB]).toEqual([
			2, 1
		]);
		setComparisonUi(owner, { selected: [] });
		expect($appState.get().results.ui).toMatchObject({
			seenModelNums: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
			selected: [],
			pairA: null,
			pairB: null
		});
	});

	it('WML-P5-STATE-3: a newer same-context publication preserves a dirty empty selection in memory', () => {
		const storage = new MemoryStorage();
		const owner = comparisonOwner($appState.get())!;
		setComparisonUi(owner, { seenModelNums: [1, 2], selected: [1, 2] });
		initPersister(storage);
		const saved = $appState.get();
		setComparisonUi(owner, { selected: [] });
		publishNewerTrainingSnapshot({
			...saved,
			trainingDomainGeneration: saved.trainingDomainGeneration + 1
		});
		expect($appState.get().results.ui.selected).toEqual([]);
		expect($appState.get().results.ui.seenModelNums).toEqual([1, 2]);
		stopPersister();
	});
});

describe('State & Persistence (NAV-AC-3 through NAV-AC-10)', () => {
	beforeEach(() => {
		stopPersister();
		$appState.set({ ...INITIAL_APP_STATE });
		$scrollState.set({ ...INITIAL_SCROLL_STATE });
	});

	describe('NAV-AC-3: Availability predicates and blockedReason', () => {
		it('computes correct boolean predicates across state transitions', () => {
			// Initially empty
			expect($hasDataset.get()).toBe(false);
			expect($hasTarget.get()).toBe(false);
			expect($canCompare.get()).toBe(false);
			expect($trainedModels.get()).toEqual([]);

			// Load dataset
			loadDatasetSucceeded(sampleDataset);
			expect($hasDataset.get()).toBe(true);
			expect($hasTarget.get()).toBe(false);

			// Set target
			setTarget('species');
			expect($hasTarget.get()).toBe(true);
			expect($canCompare.get()).toBe(false);

			// Create two models and mark them trained
			createModel();
			chooseModel(1, 'logreg');
			createModel();
			chooseModel(2, 'knn');
			completeSection(1, 'choose-model');
			setFeatures(1, ['sepal_length', 'sepal_width']);
			completeSection(1, 'select-features');
			completeSection(1, 'configure-model');
			setTrainingSetup(1, fiveFolds);
			startTraining(trainingIdentity(1));
			trainingSucceeded(trainingIdentity(1), 100);

			expect($trainedModels.get().length).toBe(1);
			expect($canCompare.get()).toBe(false);

			completeSection(2, 'choose-model');
			setFeatures(2, ['petal_length']);
			completeSection(2, 'select-features');
			completeSection(2, 'configure-model');
			setTrainingSetup(2, fiveFolds);
			startTraining(trainingIdentity(2));
			trainingSucceeded(trainingIdentity(2), 100);

			expect($trainedModels.get().length).toBe(2);
			expect($canCompare.get()).toBe(true);
		});

		it('returns accurate blockedReason for each route according to prerequisites (NAV-AC-3b)', () => {
			const emptyState = { ...INITIAL_APP_STATE };
			expect(blockedReason('/data', emptyState)).toBeNull();

			// Target blocked without dataset
			expect(blockedReason('/target', emptyState)).toBe('DATASET_REQUIRED');

			// Models blocked without dataset
			expect(blockedReason('/models', emptyState)).toBe('DATASET_REQUIRED');

			// /models/{num} returns MODEL_NOT_FOUND if nonexistent (even with no dataset/target per D5)
			expect(blockedReason('/models/99', emptyState)).toBe('MODEL_NOT_FOUND');

			// /results returns TWO_TRAINED_MODELS_REQUIRED (even with no dataset/target per D5)
			expect(blockedReason('/results', emptyState)).toBe('TWO_TRAINED_MODELS_REQUIRED');

			// State with dataset, no target
			const stateWithData: PersistedAppState = { ...emptyState, dataset: sampleDataset };
			expect(blockedReason('/data', stateWithData)).toBeNull();
			expect(blockedReason('/target', stateWithData)).toBeNull();
			expect(blockedReason('/models', stateWithData)).toBe('TARGET_REQUIRED');
			expect(blockedReason('/models/99', stateWithData)).toBe('MODEL_NOT_FOUND');
			expect(blockedReason('/results', stateWithData)).toBe('TWO_TRAINED_MODELS_REQUIRED');

			// State with dataset and target
			const stateWithTarget: PersistedAppState = { ...stateWithData, target: 'species' };
			expect(blockedReason('/data', stateWithTarget)).toBeNull();
			expect(blockedReason('/target', stateWithTarget)).toBeNull();
			expect(blockedReason('/models', stateWithTarget)).toBeNull();
			expect(blockedReason('/models/99', stateWithTarget)).toBe('MODEL_NOT_FOUND');
			expect(blockedReason('/results', stateWithTarget)).toBe('TWO_TRAINED_MODELS_REQUIRED');

			// With 1 model (draft)
			const mockModel1 = {
				num: 1,
				createdAt: Date.now(),
				status: 'draft' as const,
				completedSteps: [],
				modelId: 'logreg',
				features: ['sepal_length'],
				modelOptions: {},
				hyperparameters: { mode: 'manual' as const, values: {} },
				multiclass: null,
				trainingSetup: null,
				progress: null,
				resultRevision: null,
				error: null,
				timings: null,
				durationMs: null,
				metrics: null,
				ui: {}
			};
			const stateWithModel1: PersistedAppState = { ...stateWithTarget, models: [mockModel1] };
			expect(blockedReason('/models/1', stateWithModel1)).toBeNull();
			expect(blockedReason('/models/2', stateWithModel1)).toBe('MODEL_NOT_FOUND');
			expect(blockedReason('/results', stateWithModel1)).toBe('TWO_TRAINED_MODELS_REQUIRED');

			// With 1 trained model
			const trainedModel1 = { ...mockModel1, status: 'trained' as const };
			const stateWith1Trained: PersistedAppState = {
				...stateWithTarget,
				models: [trainedModel1]
			};
			expect(blockedReason('/models/1', stateWith1Trained)).toBeNull();
			expect(blockedReason('/results', stateWith1Trained)).toBe(
				'TWO_TRAINED_MODELS_REQUIRED'
			);

			// With 2 trained models
			const trainedModel2 = { ...mockModel1, num: 2, status: 'trained' as const };
			const stateWith2Trained: PersistedAppState = {
				...stateWithTarget,
				models: [trainedModel1, trainedModel2]
			};
			expect(blockedReason('/models/1', stateWith2Trained)).toBeNull();
			expect(blockedReason('/models/2', stateWith2Trained)).toBeNull();
			expect(blockedReason('/results', stateWith2Trained)).toBeNull();
		});
	});

	describe('NAV-AC-5: Dataset change reconciliation', () => {
		it('preserves downstream state when identical dataset schema is reloaded and sets data.mode to preview', () => {
			loadDatasetSucceeded(sampleDataset);
			setDataMode('select');
			setSelectedColumn('sepal_length');
			setTarget('species');
			createModel();
			expect($appState.get().models.length).toBe(1);
			expect($appState.get().target).toBe('species');

			const identicalDataset: DatasetSummary = {
				...sampleDataset,
				rowCount: 200 // Row count changed but schema and ID remain
			};
			loadDatasetSucceeded(identicalDataset);

			expect($appState.get().target).toBe('species');
			expect($appState.get().models.length).toBe(1);
			expect($appState.get().data.mode).toBe('preview');
			expect($appState.get().data.selectedColumn).toBeNull();
		});

		it('clears target and models and non-data scroll snapshots when a different dataset is loaded', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();

			const snap: ScrollSnapshot = { viewportWidth: 1024, top: 100, savedAt: Date.now() };
			$scrollState.set({
				version: STORAGE_VERSION,
				snapshots: {
					'data:select': snap,
					'data:preview': snap,
					target: snap,
					models: snap,
					'models/3': snap,
					results: snap
				}
			});

			const differentDataset: DatasetSummary = {
				id: 'dataset-456',
				name: 'Different Dataset',
				source: 'upload',
				rowCount: 50,
				columns: [{ name: 'feature_a', type: 'numeric', missingCount: 0 }]
			};
			loadDatasetSucceeded(differentDataset);

			expect($appState.get().dataset?.id).toBe('dataset-456');
			expect($appState.get().target).toBeNull();
			expect($appState.get().models).toEqual([]);
			expect($appState.get().nextModelNum).toBe(1);

			const snapshots = $scrollState.get().snapshots;
			expect(snapshots['data:select']).toBeDefined();
			expect(snapshots['data:preview']).toBeDefined();
			expect(snapshots['target']).toBeUndefined();
			expect(snapshots['models']).toBeUndefined();
			expect(snapshots['models/3']).toBeUndefined();
			expect(snapshots['results']).toBeUndefined();
		});
	});

	describe('NAV-AC-6: setTarget rejection with existing models', () => {
		it('rejects target change when models exist until confirmDiscardModels, clearing only model/results scroll', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();
			expect($appState.get().models.length).toBe(1);

			const snap: ScrollSnapshot = { viewportWidth: 1024, top: 100, savedAt: Date.now() };
			$scrollState.set({
				version: STORAGE_VERSION,
				snapshots: {
					target: snap,
					models: snap,
					'models/1': snap,
					'models/2': snap,
					results: snap
				}
			});

			// Attempt change without confirmation
			const rejected = setTarget('sepal_length');
			expect(rejected).toBe(false);
			expect($appState.get().target).toBe('species');
			expect($appState.get().models.length).toBe(1);

			// Confirm discard of models
			confirmDiscardModels();
			expect($appState.get().models).toEqual([]);
			expect($appState.get().nextModelNum).toBe(1);
			expect($appState.get().target).toBe('species');

			const snapshots = $scrollState.get().snapshots;
			expect(snapshots['target']).toBeDefined();
			expect(snapshots['models']).toBeUndefined();
			expect(snapshots['models/1']).toBeUndefined();
			expect(snapshots['models/2']).toBeUndefined();
			expect(snapshots['results']).toBeUndefined();

			// Now target change succeeds
			const confirmed = setTarget('sepal_length');
			expect(confirmed).toBe(true);
			expect($appState.get().target).toBe('sepal_length');
		});
	});

	describe('NAV-AC-7: Model lifecycle transition table', () => {
		it('transitions correctly through draft -> training -> trained lifecycle', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			const modelNum = createModel();
			expect(typeof modelNum).toBe('number');
			expect($appState.get().models[0]?.status).toBe('draft');

			// Cannot start training before completing sections 1–3 and choosing setup
			expect(startTraining(trainingIdentity(1))).toBe(false);

			completeSection(1, 'choose-model');
			setFeatures(1, ['sepal_length']);
			completeSection(1, 'select-features');

			// Sections 1-2 complete, but configure-model not complete and no setup
			expect(startTraining(trainingIdentity(1))).toBe(false);

			completeSection(1, 'configure-model');
			// Sections 1-3 complete, but trainingSetup is still null
			expect(startTraining(trainingIdentity(1))).toBe(false);

			// Set training setup
			setTrainingSetup(1, fiveFolds);

			// Now training can start and completes configure-training per D8
			expect(startTraining(trainingIdentity(1))).toBe(true);
			expect($appState.get().models[0]?.status).toBe('training');
			expect($appState.get().models[0]?.progress?.percent).toBeNull();
			expect($appState.get().models[0]?.completedSteps).toContain('configure-training');

			// Update progress
			updateTrainingProgress(trainingIdentity(1), {
				percent: 50,
				stage: 'fitting',
				phase: 'training',
				statusMessage: 'training'
			});
			expect($appState.get().models[0]?.progress?.percent).toBe(50);

			// Training success
			expect(trainingSucceeded({ ...trainingIdentity(1), runId: 'obsolete' }, 100)).toBe(
				false
			);
			expect($appState.get().models[0]?.status).toBe('training');
			trainingSucceeded(trainingIdentity(1), 100);
			const trainedModel = $appState.get().models[0];
			expect(trainedModel?.status).toBe('trained');
			expect(trainedModel?.progress).toBeNull();
			expect(trainedModel?.metrics).toBeNull();
			expect(trainedModel?.durationMs).toBe(100);
			expect(trainedModel?.resultRevision).toBe('test-run-1');
			expect(trainedModel?.completedSteps).toContain('training');
		});

		it('handles training failure, cancellation, and reload interruption transitions', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();
			completeSection(1, 'choose-model');
			setFeatures(1, ['sepal_length']);
			completeSection(1, 'select-features');
			completeSection(1, 'configure-model');
			setTrainingSetup(1, fiveFolds);

			// 1. Training failed re-opens configure-training
			startTraining(trainingIdentity(1));
			expect($appState.get().models[0]?.completedSteps).toContain('configure-training');
			trainingFailed(trainingIdentity(1), 'Matrix not positive definite');
			let m = $appState.get().models[0];
			expect(m?.status).toBe('draft');
			expect(m?.error?.code).toBe('TRAINING_FAILED');
			expect(m?.resultRevision).toBeNull();
			expect(m?.error?.message).toBe('Matrix not positive definite');
			expect(m?.completedSteps).not.toContain('configure-training');
			expect(m?.completedSteps).not.toContain('training');
			expect(m?.completedSteps).not.toContain('results');

			// 2. Cancellation re-opens configure-training
			startTraining(trainingIdentity(1));
			expect($appState.get().models[0]?.completedSteps).toContain('configure-training');
			cancelTraining(trainingIdentity(1));
			m = $appState.get().models[0];
			expect(m?.status).toBe('draft');
			expect(m?.error?.code).toBe('TRAINING_CANCELLED');
			expect(m?.completedSteps).not.toContain('configure-training');
			expect(m?.completedSteps).not.toContain('training');
			expect(m?.completedSteps).not.toContain('results');

			// 3. Reload interruption re-opens configure-training
			startTraining(trainingIdentity(1));
			expect($appState.get().models[0]?.completedSteps).toContain('configure-training');
			recoverInterrupted(trainingIdentity(1));
			m = $appState.get().models[0];
			expect(m?.status).toBe('draft');
			expect(m?.error?.code).toBe('TRAINING_INTERRUPTED_BY_RELOAD');
			expect(m?.completedSteps).not.toContain('configure-training');
			expect(m?.completedSteps).not.toContain('training');
			expect(m?.completedSteps).not.toContain('results');
		});
	});

	describe('NAV-AC-8: Re-opening and editing sections', () => {
		it('invalidates only downstream sections when an earlier section is reopened', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();
			completeSection(1, 'choose-model');
			setFeatures(1, ['sepal_length']);
			completeSection(1, 'select-features');
			completeSection(1, 'configure-model');
			completeSection(1, 'configure-training');

			expect($appState.get().models[0]?.completedSteps).toEqual([
				'choose-model',
				'select-features',
				'configure-model',
				'configure-training'
			]);

			// Re-open select-features (step 2)
			reopenSection(1, 'select-features');

			// choose-model remains completed; select-features and later are invalidated
			expect($appState.get().models[0]?.completedSteps).toEqual(['choose-model']);
		});

		it('setFeatures with same set in different order returns true without changing state reference', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();
			setFeatures(1, ['sepal_length', 'sepal_width']);

			const stateRefBefore = $appState.get();
			const result = setFeatures(1, ['sepal_width', 'sepal_length']);
			expect(result).toBe(true);
			expect($appState.get()).toBe(stateRefBefore);
		});

		it('changed setHyperparameters on model with sections 1-4 complete leaves sections 1-3 complete', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();
			completeSection(1, 'choose-model');
			setFeatures(1, ['sepal_length']);
			completeSection(1, 'select-features');
			completeSection(1, 'configure-model');
			completeSection(1, 'configure-training');

			expect($appState.get().models[0]?.completedSteps).toEqual([
				'choose-model',
				'select-features',
				'configure-model',
				'configure-training'
			]);

			setHyperparameters(1, { mode: 'manual', values: { C: 5.0 } });
			expect($appState.get().models[0]?.completedSteps).toEqual([
				'choose-model',
				'select-features',
				'configure-model'
			]);
		});

		it('chooseModel with different model resets options, hyperparameters and multiclass, and keeps features', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();
			chooseModel(1, 'logreg');
			setFeatures(1, ['sepal_length', 'sepal_width']);
			setModelOptions(1, { penalty: 'l2' });
			setHyperparameters(1, { mode: 'manual', values: { C: 1.0 } });
			setMulticlassStrategy(1, 'one-vs-rest');

			chooseModel(1, 'knn');
			const m = $appState.get().models[0]!;
			expect(m.modelId).toBe('knn');
			expect(m.features).toEqual(['sepal_length', 'sepal_width']);
			expect(m.modelOptions).toEqual({});
			expect(m.hyperparameters).toEqual({ mode: 'manual', values: {} });
			expect(m.multiclass).toBeNull();
		});
	});

	describe('SNC-6: validation in setFeatures and setSelectedColumn', () => {
		it('rejects invalid column selections in setFeatures without mutation', () => {
			const datasetWithDate: DatasetSummary = {
				...sampleDataset,
				columns: [
					...sampleDataset.columns,
					{ name: 'created_at', type: 'datetime', missingCount: 0 }
				]
			};
			loadDatasetSucceeded(datasetWithDate);
			setTarget('species');
			createModel();
			setFeatures(1, ['sepal_length']);

			const stateBefore = $appState.get();

			// 1. Unknown column
			expect(setFeatures(1, ['unknown_col'])).toBe(false);
			expect($appState.get()).toBe(stateBefore);

			// 2. Text column (notes)
			expect(setFeatures(1, ['notes'])).toBe(false);
			expect($appState.get()).toBe(stateBefore);

			// 3. Datetime column (created_at)
			expect(setFeatures(1, ['created_at'])).toBe(false);
			expect($appState.get()).toBe(stateBefore);

			// 4. Target column (species)
			expect(setFeatures(1, ['species'])).toBe(false);
			expect($appState.get()).toBe(stateBefore);

			// 5. Duplicate column
			expect(setFeatures(1, ['sepal_length', 'sepal_length'])).toBe(false);
			expect($appState.get()).toBe(stateBefore);
		});

		it('setSelectedColumn rejects non-existent column name with false', () => {
			loadDatasetSucceeded(sampleDataset);
			expect(setSelectedColumn('nope')).toBe(false);
			expect($appState.get().data.selectedColumn).toBeNull();
		});
	});

	describe('NAV-AC-9: Interrupted training recovery on hydrate', () => {
		it('recovers interrupted model to draft with TRAINING_INTERRUPTED_BY_RELOAD when lock acquired', async () => {
			const storage = new MemoryStorage();
			const stateWithTraining: HistoricalTrainingState = {
				...INITIAL_APP_STATE,
				dataset: sampleDataset,
				target: 'species',
				models: [
					{
						num: 1,
						createdAt: Date.now(),
						modelId: 'logreg',
						modelOptions: {},
						hyperparameters: { mode: 'manual', values: {} },
						features: ['sepal_length'],
						multiclass: 'native',
						trainingSetup: { type: 'k_fold_cv', folds: 5 },
						completedSteps: [
							'choose-model',
							'select-features',
							'configure-model',
							'configure-training',
							'training'
						],
						status: 'training',
						progress: {
							percent: 45,
							stage: 'fitting' as const,
							phase: null,
							statusMessage: 'Training...'
						},
						resultRevision: null,
						error: null,
						timings: null,
						durationMs: null,
						metrics: null,
						ui: {}
					}
				],
				nextModelNum: 2
			};
			storage.setItem(STATE_STORAGE_KEY, JSON.stringify(stateWithTraining));

			const mockIdb: IndexedDBAdapter = {
				async hasMetadata() {
					return true;
				},
				async deleteOrphanDatasets() {},
				async hasModelResults() {
					return false;
				}
			};

			const reconciled = await reconcileStartupState(storage, mockIdb);
			const recoveredModel = reconciled.models[0];

			expect(recoveredModel?.status).toBe('draft');
			expect(recoveredModel?.progress).toBeNull();
			expect(recoveredModel?.error?.code).toBe('TRAINING_INTERRUPTED_BY_RELOAD');
			expect(recoveredModel?.completedSteps).not.toContain('configure-training');
			expect(recoveredModel?.completedSteps).not.toContain('training');
			expect(recoveredModel?.completedSteps).not.toContain('results');
		});

		it('leaves model as training if another tab holds the Web Lock', async () => {
			const storage = new MemoryStorage();
			const stateWithTraining: HistoricalTrainingState = {
				...INITIAL_APP_STATE,
				dataset: sampleDataset,
				target: 'species',
				models: [
					{
						num: 1,
						createdAt: Date.now(),
						modelId: 'logreg',
						modelOptions: {},
						hyperparameters: { mode: 'manual', values: {} },
						features: ['sepal_length'],
						multiclass: 'native',
						trainingSetup: { type: 'k_fold_cv', folds: 5 },
						completedSteps: [
							'choose-model',
							'select-features',
							'configure-model',
							'configure-training',
							'training'
						],
						status: 'training',
						progress: {
							percent: 70,
							stage: 'fitting' as const,
							phase: null,
							statusMessage: 'Training...'
						},
						resultRevision: null,
						error: null,
						timings: null,
						durationMs: null,
						metrics: null,
						ui: {}
					}
				],
				nextModelNum: 2
			};
			storage.setItem(STATE_STORAGE_KEY, JSON.stringify(stateWithTraining));

			const mockIdb: IndexedDBAdapter = {
				async hasMetadata() {
					return true;
				},
				async deleteOrphanDatasets() {},
				async hasModelResults() {
					return false;
				}
			};

			// Simulate another tab holding the lock
			const releaseLock = (globalThis.navigator.locks as any)._holdLock(
				'samata-ml:training:1'
			);

			try {
				const reconciled = await reconcileStartupState(storage, mockIdb);
				const model = reconciled.models[0];
				expect(model?.status).toBe('training');
				expect(model?.progress?.percent).toBe(70);
			} finally {
				releaseLock();
			}
		});
	});

	describe('NAV-AC-10: Corrupt JSON, wrong shape, and unsupported version handling', () => {
		const mockIdb: IndexedDBAdapter = {
			async hasMetadata() {
				return true;
			},
			async deleteOrphanDatasets() {},
			async hasModelResults() {
				return true;
			}
		};

		it('cleanly recovers to defaults when storage has corrupt JSON', async () => {
			const storage = new MemoryStorage();
			storage.setItem(STATE_STORAGE_KEY, '{ invalid json syntax !!!');

			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled.version).toBe(STORAGE_VERSION);
			expect(reconciled.dataset).toBeNull();
			expect(reconciled.models).toEqual([]);
			expect(reconciled.resumePath).toBe('/data');
		});

		it('cleanly recovers to defaults when version is older than supported', async () => {
			const storage = new MemoryStorage();
			storage.setItem(
				STATE_STORAGE_KEY,
				JSON.stringify({ ...INITIAL_APP_STATE, version: 0 })
			);

			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled.version).toBe(STORAGE_VERSION);
			expect(reconciled.dataset).toBeNull();
		});

		it('cleanly recovers to defaults and enters read-only mode when version is newer than supported', async () => {
			const storage = new MemoryStorage();
			const newerBlob = JSON.stringify({ ...INITIAL_APP_STATE, version: 999 });
			storage.setItem(STATE_STORAGE_KEY, newerBlob);

			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled.version).toBe(STORAGE_VERSION);
			expect(reconciled.dataset).toBeNull();
			expect(storage.getItem(STATE_STORAGE_KEY)).toBe(newerBlob);

			initPersister(storage);
			dismissWelcome();
			flushNow();
			expect(storage.getItem(STATE_STORAGE_KEY)).toBe(newerBlob);
		});

		it('cleanly recovers to defaults when shape is malformed', async () => {
			const storage = new MemoryStorage();
			storage.setItem(
				STATE_STORAGE_KEY,
				JSON.stringify({ version: STORAGE_VERSION, models: 'not-an-array' })
			);

			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled.models).toEqual([]);
			expect(reconciled.data.mode).toBe('select');
		});

		it('initializes to defaults when storage is empty', async () => {
			const storage = new MemoryStorage();
			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled).toEqual(INITIAL_APP_STATE);
		});
	});

	describe('SNC-1: full defaults on single invalid field', () => {
		const mockIdb: IndexedDBAdapter = {
			async hasMetadata() {
				return true;
			},
			async deleteOrphanDatasets() {},
			async hasModelResults() {
				return true;
			}
		};

		it('yields full defaults when resumePath is not a workflow route', async () => {
			const storage = new MemoryStorage();
			storage.setItem(
				STATE_STORAGE_KEY,
				JSON.stringify({ ...INITIAL_APP_STATE, resumePath: '/about' })
			);
			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled).toEqual(INITIAL_APP_STATE);
		});

		it('yields full defaults when a model has invalid status', async () => {
			const storage = new MemoryStorage();
			const invalidModel = {
				num: 1,
				createdAt: Date.now(),
				status: 'done',
				completedSteps: [],
				modelId: null,
				features: [],
				modelOptions: {},
				hyperparameters: { mode: 'manual', values: {} },
				multiclass: null,
				trainingSetup: null,
				progress: null,
				resultRevision: null,
				error: null,
				timings: null,
				durationMs: null,
				metrics: null,
				ui: {}
			};
			storage.setItem(
				STATE_STORAGE_KEY,
				JSON.stringify({ ...INITIAL_APP_STATE, models: [invalidModel] })
			);
			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled).toEqual(INITIAL_APP_STATE);
		});

		it('yields full defaults when a column has invalid type', async () => {
			const storage = new MemoryStorage();
			const invalidDataset = {
				...sampleDataset,
				columns: [{ name: 'col1', type: 'duration', missingCount: 0 }]
			};
			storage.setItem(
				STATE_STORAGE_KEY,
				JSON.stringify({ ...INITIAL_APP_STATE, dataset: invalidDataset })
			);
			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled).toEqual(INITIAL_APP_STATE);
		});

		it('yields full defaults when nextModelNum is 0', async () => {
			const storage = new MemoryStorage();
			storage.setItem(
				STATE_STORAGE_KEY,
				JSON.stringify({ ...INITIAL_APP_STATE, nextModelNum: 0 })
			);
			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled).toEqual(INITIAL_APP_STATE);
		});
	});

	describe('SNC-2: reconciler performs no setItem other than through the persister', () => {
		it('calls setItem only through persister methods during reconcileStartupState', async () => {
			const calls: { method: string; key: string }[] = [];
			const recordingStorage: StorageAdapter = {
				getItem(key: string) {
					calls.push({ method: 'getItem', key });
					return null;
				},
				setItem(key: string, value: string) {
					calls.push({ method: 'setItem', key });
				},
				removeItem(key: string) {
					calls.push({ method: 'removeItem', key });
				}
			};

			const mockIdb: IndexedDBAdapter = {
				async hasMetadata() {
					return true;
				},
				async deleteOrphanDatasets() {},
				async hasModelResults() {
					return true;
				}
			};

			await reconcileStartupState(recordingStorage, mockIdb);
			const setCalls = calls.filter((c) => c.method === 'setItem');
			expect(setCalls).toEqual([
				{ method: 'setItem', key: STATE_STORAGE_KEY },
				{ method: 'setItem', key: 'samata-ml:scroll' }
			]);
		});
	});

	it('WML-P2-STATE-4: only changed draft setups invalidate later completions', () => {
		loadDatasetSucceeded(sampleDataset);
		setTarget('species');
		createModel();
		setTrainingSetup(1, fiveFolds);
		const trainingSetupSteps = [
			'choose-model',
			'select-features',
			'configure-model',
			'configure-training'
		] as const;

		for (const changedSetup of [
			{ ...fiveFolds, outerFolds: 4, innerFolds: 4 },
			DEFAULT_ONE_SHOT_SETUP
		]) {
			for (const step of [...trainingSetupSteps, 'training', 'results'] as const) {
				completeSection(1, step);
			}
			const before = $appState.get();
			const model = before.models[0]!;
			expect(setTrainingSetup(1, { ...model.trainingSetup! })).toBe(true);
			expect($appState.get()).toBe(before);
			expect($appState.get().models[0]).toBe(model);
			expect($appState.get().models[0]!.trainingSetup).toBe(model.trainingSetup);
			expect(model.completedSteps).toEqual([...trainingSetupSteps, 'training', 'results']);

			expect(setTrainingSetup(1, changedSetup)).toBe(true);
			expect($appState.get().models[0]?.completedSteps).toEqual([...trainingSetupSteps]);
			expect($appState.get().models[0]?.trainingSetup).toEqual(changedSetup);
		}

		for (const status of ['training', 'trained'] as const) {
			const state = $appState.get();
			const locked = { ...state, models: [{ ...state.models[0]!, status }] };
			$appState.set(locked);
			expect(setTrainingSetup(1, fiveFolds)).toBe(false);
			expect($appState.get()).toBe(locked);
		}
	});

	describe('SNC-3: discrete selections are synchronous', () => {
		it('synchronously persists toggleFeature, setMulticlassStrategy, hyperparameter mode change, and trainingSetup type change', () => {
			const storage = new MemoryStorage();
			initPersister(storage, { debounceFieldMs: 10_000 });

			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();

			// 1. toggleFeature
			toggleFeature(1, 'sepal_length');
			let stored = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
			expect(stored.models[0].features).toEqual(['sepal_length']);

			// 2. setMulticlassStrategy
			setMulticlassStrategy(1, 'one-vs-rest');
			stored = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
			expect(stored.models[0].multiclass).toBe('one-vs-rest');

			// 3. setHyperparameters that changes mode
			setHyperparameters(1, { mode: 'tuning', values: {} });
			stored = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
			expect(stored.models[0].hyperparameters.mode).toBe('tuning');

			// 4. setTrainingSetup that changes type
			setTrainingSetup(1, fiveFolds);
			stored = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
			expect(stored.models[0].trainingSetup).toEqual(fiveFolds);
		});
	});

	describe('SNC-4: hyperparameters changing only values is debounced', () => {
		it('does not write before debounce and writes after debounce', async () => {
			const storage = new MemoryStorage();
			initPersister(storage, { debounceFieldMs: 50 });

			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();
			flushNow();

			const beforeCall = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
			expect(beforeCall.models[0].hyperparameters.values).toEqual({});

			// Change only values, mode remains manual
			setHyperparameters(1, { mode: 'manual', values: { C: 0.5 } });

			// Immediately after call: not yet written
			const immediately = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
			expect(immediately.models[0].hyperparameters.values).toEqual({});

			// After debounce
			await new Promise((resolve) => setTimeout(resolve, 80));
			const afterDebounce = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
			expect(afterDebounce.models[0].hyperparameters.values).toEqual({ C: 0.5 });
		});
	});

	describe('SNC-5: training progress is throttled', () => {
		it('throttles progress updates and stores the final tick', async () => {
			const storage = new MemoryStorage();
			initPersister(storage, { throttleProgressMs: 50, debounceFieldMs: 10_000 });

			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();
			chooseModel(1, 'logreg');
			setFeatures(1, ['sepal_length', 'sepal_width']);
			completeSection(1, 'choose-model');
			completeSection(1, 'select-features');
			completeSection(1, 'configure-model');
			setTrainingSetup(1, fiveFolds);
			startTraining(trainingIdentity(1));
			flushNow();

			// 10 calls 10 ms apart
			for (let i = 1; i <= 10; i++) {
				updateTrainingProgress(trainingIdentity(1), {
					percent: i * 8,
					stage: 'fitting',
					phase: 'training',
					statusMessage: `Step ${i}`
				});
				if (i === 5) {
					// After 5 calls (approx 50ms): wait to verify first write produced within 60ms
					await new Promise((resolve) => setTimeout(resolve, 20));
					const midState = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
					expect(midState.models[0].progress.percent).toBeGreaterThanOrEqual(10);
				} else {
					await new Promise((resolve) => setTimeout(resolve, 10));
				}
			}

			// Wait up to 50ms after final call
			await new Promise((resolve) => setTimeout(resolve, 60));
			const finalState = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
			expect(finalState.models[0].progress.percent).toBe(80);
			expect(finalState.models[0].progress.statusMessage).toBe('Step 10');
		});
	});

	describe('MOD-FEAT-2: initialiseFeatureSelection atomic and idempotent', () => {
		it('sets features and ui.featureSelectionInitialised atomically, and is idempotent', () => {
			loadDatasetSucceeded(sampleDataset);
			setTarget('species');
			createModel();

			const beforeModel = $appState.get().models[0]!;
			expect(beforeModel.ui.featureSelectionInitialised).toBeUndefined();
			expect(beforeModel.features).toEqual([]);

			// Initialise features
			const res1 = initialiseFeatureSelection(1, ['sepal_length', 'sepal_width']);
			expect(res1).toBe(true);

			const modelAfterFirst = $appState.get().models[0]!;
			expect(modelAfterFirst.ui.featureSelectionInitialised).toBe(true);
			expect(modelAfterFirst.features).toEqual(['sepal_length', 'sepal_width']);

			// Calling initialiseFeatureSelection again returns true without mutating even if new names provided
			const res2 = initialiseFeatureSelection(1, ['petal_length']);
			expect(res2).toBe(true);
			const modelAfterSecond = $appState.get().models[0]!;
			expect(modelAfterSecond.features).toEqual(['sepal_length', 'sepal_width']);

			// Deliberately empty feature selection survives reload / reopen and is not overwritten
			setFeatures(1, []);
			expect($appState.get().models[0]!.features).toEqual([]);
			const res3 = initialiseFeatureSelection(1, ['sepal_length']);
			expect(res3).toBe(true);
			expect($appState.get().models[0]!.features).toEqual([]);

			// Invalid inputs do not mutate state and return false
			expect(initialiseFeatureSelection(999, ['sepal_length'])).toBe(false);
			expect(initialiseFeatureSelection(1, ['non_existent_column'])).toBe(false);
			expect(initialiseFeatureSelection(1, ['species'])).toBe(false); // target column rejected
			expect(initialiseFeatureSelection(1, ['sepal_length', 'sepal_length'])).toBe(false); // duplicates rejected
		});
	});
});

describe('WML-P1-STATE-1: persisted hyperparameter value validation', () => {
	const mockIdb: IndexedDBAdapter = {
		async hasMetadata() {
			return true;
		},
		async deleteOrphanDatasets() {},
		async hasModelResults() {
			return true;
		}
	};

	beforeEach(() => {
		stopPersister();
		$appState.set({ ...INITIAL_APP_STATE });
		$scrollState.set({ ...INITIAL_SCROLL_STATE });
	});

	/** Serialises a state whose single model holds `values`, with `PLACEHOLDER` standing for raw JSON text. */
	function storageWithValues(values: Record<string, unknown>, raw?: string): MemoryStorage {
		const state: PersistedAppState = {
			...INITIAL_APP_STATE,
			dataset: sampleDataset,
			target: 'species',
			nextModelNum: 2,
			data: { mode: 'preview', selectedColumn: null },
			models: [
				{
					num: 1,
					createdAt: 1,
					status: 'draft',
					completedSteps: [],
					modelId: 'decision-tree-classifier',
					features: [],
					modelOptions: {},
					hyperparameters: { mode: 'manual', values: values as never },
					multiclass: null,
					trainingSetup: null,
					progress: null,
					resultRevision: null,
					error: null,
					timings: null,
					durationMs: null,
					metrics: null,
					ui: {}
				}
			]
		};
		let text = JSON.stringify(state);
		if (raw !== undefined) text = text.replace('"PLACEHOLDER"', raw);
		const storage = new MemoryStorage();
		storage.setItem(STATE_STORAGE_KEY, text);
		return storage;
	}

	it('WML-P1-STATE-1: keeps null, finite numbers, strings, booleans and number arrays unchanged', async () => {
		const values = {
			maxDepth: null,
			C: 0.5,
			solver: 'sgd',
			fitIntercept: false,
			hiddenLayerSizes: [64, 32]
		};
		const reconciled = await reconcileStartupState(storageWithValues(values), mockIdb);
		expect(reconciled.models).toHaveLength(1);
		expect(reconciled.models[0]?.hyperparameters.values).toEqual(values);
		expect(STORAGE_VERSION).toBe(1);
	});

	it('WML-P1-STATE-1: resets state for non-finite numbers, mixed arrays, objects and prototype keys', async () => {
		const cases: { values: Record<string, unknown>; raw: string }[] = [
			{ values: { a: 'PLACEHOLDER' }, raw: '1e999' },
			{ values: { a: 'PLACEHOLDER' }, raw: '-1e999' },
			{ values: { a: 'PLACEHOLDER' }, raw: '[1, 1e999]' },
			{ values: { a: 'PLACEHOLDER' }, raw: '[1, "2"]' },
			{ values: { a: 'PLACEHOLDER' }, raw: '{ "a": 1 }' },
			{ values: { __PROTO__: 'PLACEHOLDER' }, raw: '1' },
			{ values: { CONSTRUCTOR: 'PLACEHOLDER' }, raw: '1' },
			{ values: { PROTOTYPE: 'PLACEHOLDER' }, raw: '1' }
		];
		for (const { values, raw } of cases) {
			const storage = storageWithValues(values, raw);
			// Own prototype keys can only appear as raw JSON text
			storage.setItem(
				STATE_STORAGE_KEY,
				storage
					.getItem(STATE_STORAGE_KEY)!
					.replace('"__PROTO__"', '"__proto__"')
					.replace('"CONSTRUCTOR"', '"constructor"')
					.replace('"PROTOTYPE"', '"prototype"')
			);
			const reconciled = await reconcileStartupState(storage, mockIdb);
			expect(reconciled.models).toEqual([]);
		}
	});
});

describe('WML-P4-STATE-1: model results display preferences', () => {
	const mockIdb: IndexedDBAdapter = {
		async hasMetadata() {
			return true;
		},
		async deleteOrphanDatasets() {},
		async hasModelResults() {
			return true;
		}
	};

	class CountingStorage extends MemoryStorage {
		writes = 0;
		override setItem(key: string, value: string): void {
			this.writes += 1;
			super.setItem(key, value);
		}
	}

	beforeEach(() => {
		stopPersister();
		$appState.set({ ...INITIAL_APP_STATE });
		$scrollState.set({ ...INITIAL_SCROLL_STATE });
	});

	function withModel(storage: StorageAdapter): void {
		initPersister(storage, { debounceFieldMs: 10_000 });
		loadDatasetSucceeded(sampleDataset);
		setTarget('species');
		createModel();
	}

	function storageWithResultsUi(results: unknown): MemoryStorage {
		const state: PersistedAppState = {
			...INITIAL_APP_STATE,
			dataset: sampleDataset,
			target: 'species',
			nextModelNum: 2,
			data: { mode: 'preview', selectedColumn: null },
			models: [
				{
					num: 1,
					createdAt: 1,
					status: 'draft',
					completedSteps: [],
					modelId: 'decision-tree-classifier',
					features: [],
					modelOptions: {},
					hyperparameters: { mode: 'manual', values: {} },
					multiclass: null,
					trainingSetup: null,
					progress: null,
					resultRevision: null,
					error: null,
					timings: null,
					durationMs: null,
					metrics: null,
					ui: { results: results as never, other: 'kept' }
				}
			]
		};
		const storage = new MemoryStorage();
		storage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
		return storage;
	}

	it('round-trips preferences through localStorage', async () => {
		const storage = new MemoryStorage();
		withModel(storage);
		expect(setModelResultsUi(1, { thresholdIndex: 70, classFilter: 3 })).toBe(true);
		expect(setModelResultsUi(1, { moreMetricsOpen: true })).toBe(true);
		flushNow();
		const stored = JSON.parse(storage.getItem(STATE_STORAGE_KEY)!);
		expect(stored.models[0].ui.results).toEqual({
			thresholdIndex: 70,
			classFilter: 3,
			moreMetricsOpen: true
		});
		stopPersister();
		const reconciled = await reconcileStartupState(storage, mockIdb);
		expect(reconciled.models[0]?.ui.results).toEqual({
			thresholdIndex: 70,
			classFilter: 3,
			moreMetricsOpen: true
		});
	});

	it('falls back to defaults per invalid field without discarding the model', async () => {
		const reconciled = await reconcileStartupState(
			storageWithResultsUi({ thresholdIndex: 101, classFilter: 2, moreMetricsOpen: 'yes' }),
			mockIdb
		);
		expect(reconciled.models).toHaveLength(1);
		expect(reconciled.models[0]?.ui).toEqual({ results: { classFilter: 2 }, other: 'kept' });

		for (const invalid of [
			{ thresholdIndex: -1, classFilter: -1, moreMetricsOpen: 1 },
			{ thresholdIndex: 1.5, classFilter: 0.5 },
			'text',
			[1, 2],
			null
		]) {
			const next = await reconcileStartupState(storageWithResultsUi(invalid), mockIdb);
			expect(next.models).toHaveLength(1);
			expect(next.models[0]?.ui).toEqual({ other: 'kept' });
		}
	});

	it('rejects invalid patches and writes nothing for a no-op patch', () => {
		const storage = new CountingStorage();
		withModel(storage);
		flushNow();
		const before = $appState.get();
		const writes = storage.writes;
		for (const patch of [
			{},
			{ thresholdIndex: 101 },
			{ thresholdIndex: -1 },
			{ thresholdIndex: 0.5 },
			{ classFilter: -1 },
			{ classFilter: 1.5 },
			{ moreMetricsOpen: 'true' as never },
			{ thresholdIndex: 10, moreMetricsOpen: 'x' as never }
		]) {
			expect(setModelResultsUi(1, patch)).toBe(false);
		}
		expect(setModelResultsUi(99, { thresholdIndex: 10 })).toBe(false);
		// Patches equal to the defaults change nothing.
		setModelResultsUi(1, { thresholdIndex: 50, classFilter: null, moreMetricsOpen: false });
		flushNow();
		expect($appState.get()).toBe(before);
		expect(storage.writes).toBe(writes);
	});

	it('keeps other UI keys when preferences change', () => {
		withModel(new MemoryStorage());
		setTrainingLogOpen(1, true);
		setModelResultsUi(1, { moreMetricsOpen: true });
		expect($appState.get().models[0]?.ui).toEqual({
			trainingLogOpen: true,
			results: { moreMetricsOpen: true }
		});
	});

	it('REL-UI-2: normalises legacy v1 onboarding blobs, rejects invalid flags, merges monotonically and adopts stored acceptance', async () => {
		const mockIdb: IndexedDBAdapter = {
			async hasMetadata() {
				return true;
			},
			async deleteOrphanDatasets() {},
			async hasModelResults() {
				return false;
			}
		};

		// 1. Legacy v1 blob with welcomeDismissed: true and absent betaTelemetryAccepted normalises to false
		const legacyStorage = new MemoryStorage();
		const legacyState = {
			...INITIAL_APP_STATE,
			resumePath: '/target',
			onboarding: { welcomeDismissed: true }
		};
		legacyStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(legacyState));
		const reconciled = await reconcileStartupState(legacyStorage, mockIdb);
		expect(reconciled.resumePath).toBe('/target');
		expect(reconciled.onboarding).toEqual({
			welcomeDismissed: true,
			betaTelemetryAccepted: false
		});

		// 2. Present non-boolean betaTelemetryAccepted is invalid
		const invalidStorage = new MemoryStorage();
		invalidStorage.setItem(
			STATE_STORAGE_KEY,
			JSON.stringify({
				...INITIAL_APP_STATE,
				onboarding: { welcomeDismissed: true, betaTelemetryAccepted: 'yes' }
			})
		);
		expect(readAppSnapshot(invalidStorage)).toEqual({ ok: false, reason: 'unavailable' });

		// 3. dismissWelcome never implies acceptance; acceptBetaTelemetry sets both and persists immediately
		const counting = new CountingStorage();
		initPersister(counting);
		dismissWelcome();
		expect($appState.get().onboarding).toEqual({
			welcomeDismissed: true,
			betaTelemetryAccepted: false
		});
		const writesAfterDismiss = counting.writes;
		acceptBetaTelemetry();
		expect($appState.get().onboarding).toEqual({
			welcomeDismissed: true,
			betaTelemetryAccepted: true
		});
		expect(counting.writes).toBe(writesAfterDismiss + 1);

		// 4. mergeOnboarding keeps welcomeDismissed per-tab while propagating betaTelemetryAccepted
		expect(
			mergeOnboarding(
				{ welcomeDismissed: false, betaTelemetryAccepted: false },
				{ welcomeDismissed: true, betaTelemetryAccepted: false }
			)
		).toEqual({ welcomeDismissed: false, betaTelemetryAccepted: false });
		expect(
			mergeOnboarding(
				{ welcomeDismissed: false, betaTelemetryAccepted: false },
				{ welcomeDismissed: true, betaTelemetryAccepted: true }
			)
		).toEqual({ welcomeDismissed: true, betaTelemetryAccepted: true });
		expect(
			mergeOnboarding(
				{ welcomeDismissed: true, betaTelemetryAccepted: true },
				{ welcomeDismissed: false, betaTelemetryAccepted: false }
			)
		).toEqual({ welcomeDismissed: true, betaTelemetryAccepted: true });

		// publishNewerTrainingSnapshot applies mergeOnboarding
		$appState.set({
			...INITIAL_APP_STATE,
			trainingDomainGeneration: 0,
			onboarding: { welcomeDismissed: false, betaTelemetryAccepted: false }
		});
		publishNewerTrainingSnapshot({
			...INITIAL_APP_STATE,
			trainingDomainGeneration: 1,
			onboarding: { welcomeDismissed: true, betaTelemetryAccepted: true }
		});
		expect($appState.get().onboarding).toEqual({
			welcomeDismissed: true,
			betaTelemetryAccepted: true
		});

		// 5. Ordinary write from a second tab never clears stored acceptance (mergeOrdinaryState)
		const restoreIndexedDB = installFakeIndexedDB();
		try {
			const locks = createTrainingTestLocks();
			const tabTwoStorage = new CountingStorage();
			$appState.set({
				...INITIAL_APP_STATE,
				onboarding: { welcomeDismissed: false, betaTelemetryAccepted: false }
			});
			initPersister(tabTwoStorage, {
				trainingPersistence: {
					withStateLock: (operation) => locks.request(TRAINING_STATE_LOCK, operation)
				}
			});
			tabTwoStorage.setItem(
				STATE_STORAGE_KEY,
				JSON.stringify({
					...INITIAL_APP_STATE,
					onboarding: { welcomeDismissed: true, betaTelemetryAccepted: true }
				})
			);
			setResumePath('/models');
			flushNow();
			await locks.request(TRAINING_STATE_LOCK, () => {});
			const storedAfterTabTwoWrite = JSON.parse(
				tabTwoStorage.getItem(STATE_STORAGE_KEY)!
			) as {
				onboarding: { welcomeDismissed: boolean; betaTelemetryAccepted: boolean };
				resumePath: string;
			};
			expect(storedAfterTabTwoWrite.resumePath).toBe('/models');
			expect(storedAfterTabTwoWrite.onboarding).toEqual({
				welcomeDismissed: true,
				betaTelemetryAccepted: true
			});
		} finally {
			stopPersister();
			restoreIndexedDB();
		}

		// 6. adoptStoredBetaAcceptance sets both local flags without writing back to storage
		const adoptStorage = new CountingStorage();
		$appState.set({
			...INITIAL_APP_STATE,
			onboarding: { welcomeDismissed: false, betaTelemetryAccepted: false }
		});
		initPersister(adoptStorage);
		const writesBeforeAdopt = adoptStorage.writes;
		adoptStorage.setItem(
			STATE_STORAGE_KEY,
			JSON.stringify({
				...INITIAL_APP_STATE,
				onboarding: { welcomeDismissed: true, betaTelemetryAccepted: true }
			})
		);
		const writesAfterExternalSeed = adoptStorage.writes;
		adoptStoredBetaAcceptance(adoptStorage);
		expect($appState.get().onboarding).toEqual({
			welcomeDismissed: true,
			betaTelemetryAccepted: true
		});
		expect(adoptStorage.writes).toBe(writesAfterExternalSeed);
		expect(writesBeforeAdopt).toBeGreaterThanOrEqual(0);
	});
});
it('CHT-MODEL-3: converts percentage points and rejects invalid inputs', () => {
	for (const [points, fraction] of [
		[0.1, 0.001],
		[1, 0.01],
		[10, 0.1]
	] as const) {
		expect(ropePointsToFraction(points)).toBe(fraction);
		expect(ropeFractionToPoints(fraction)).toBe(points);
	}
	for (const points of [0, 10.1, 0.15, NaN, Infinity])
		expect(ropePointsToFraction(points)).toBeNull();
});
