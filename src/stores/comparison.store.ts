import { atom, computed } from 'nanostores';
import { AnalysisClient } from '../features/results/analysis-client';
import type { RopeRequest, RopeView } from '../features/results/analysis-protocol';
import {
	agreementCounts,
	classErrorRows,
	comparisonBaselines,
	comparisonConfusionView,
	comparisonTableRow,
	confusionDelta,
	groupComparisons,
	savedComparisonOperations,
	sortComparisonRows,
	type ComparisonModel,
	type SavedComparisonModel
} from '../features/results/comparison-model';
import { sameTrainingRun } from '../features/models/training/result-validation';
import { $appState, modelSwatchAssignments, setComparisonUi } from './app.store';
import { isClassifierId, SUPERVISED_MODELS } from '../features/models/model-catalogue';
import {
	comparisonOwner,
	ownedComparisonResults,
	ownedSavedRunComparisonResults,
	reconcileSavedRunComparisonUi,
	sameComparisonOwner
} from './comparison-preferences';
import type { TrainingRunIdentity } from '../types/model-result';
import type {
	ComparisonOwner,
	ModelRecord,
	PersistedAppState,
	SavedRunComparisonUi
} from '../types/state';
import {
	$modelResults,
	currentResultIdentity,
	loadModelResults,
	retryModelResults,
	type ModelResultsResource
} from './model-results.store';

function comparisonModelLabel(model: ModelRecord): string {
	return (
		model.modelLabel?.trim() ||
		SUPERVISED_MODELS.find(({ id }) => id === model.modelId)?.name ||
		model.modelId ||
		`Model ${model.num}`
	);
}

/** A candidate's current result, or the reason and recovery action for an unavailable result. */
export type SavedComparisonCandidate =
	| (SavedComparisonModel & { status: 'ready' })
	| (Omit<ComparisonModel, 'evaluation'> & {
			identity: TrainingRunIdentity | null;
			status: 'loading' | 'legacy' | 'lost' | 'error';
			recovery: 'retry' | 'retrain' | null;
	  });

type SavedComparisonSnapshot = Pick<
	PersistedAppState,
	'dataset' | 'target' | 'comparisonContextEpoch' | 'models' | 'nextModelColorIndex'
> & { results: { owner: ComparisonOwner | null; ui: unknown } };

function savedCandidate(
	run: Omit<ComparisonModel, 'evaluation'>,
	identity: TrainingRunIdentity | null,
	resource: ModelResultsResource | undefined
): SavedComparisonCandidate {
	if (!identity) return { ...run, identity, status: 'legacy', recovery: 'retrain' };
	if (!resource || !sameTrainingRun(identity, resource.identity) || resource.status === 'idle') {
		return { ...run, identity, status: 'loading', recovery: null };
	}
	if (resource.status === 'ready' && resource.evaluation) {
		return { ...run, identity, status: 'ready', evaluation: resource.evaluation };
	}
	if (resource.status === 'legacy')
		return { ...run, identity, status: 'legacy', recovery: 'retrain' };
	if (resource.status === 'loading')
		return { ...run, identity, status: 'loading', recovery: null };
	return {
		...run,
		identity,
		status: resource.status === 'lost' ? 'lost' : 'error',
		recovery: 'retry'
	};
}

function candidateRunIdentity(
	owner: ComparisonOwner,
	model: ModelRecord,
	identity: TrainingRunIdentity | null
): identity is TrainingRunIdentity {
	return (
		identity !== null &&
		identity.datasetId === owner.datasetId &&
		identity.target === owner.target &&
		identity.modelNum === model.num &&
		identity.modelCreatedAt === model.createdAt &&
		identity.runId === model.resultRevision
	);
}

/** Prepares owned preference changes and current saved-run inputs for the route switch. */
export function prepareSavedRunComparison(
	expectedOwner: ComparisonOwner,
	state: SavedComparisonSnapshot,
	resources: Readonly<Record<number, ModelResultsResource>>,
	resolveIdentity: (num: number) => TrainingRunIdentity | null
) {
	if (!sameComparisonOwner(expectedOwner, comparisonOwner(state))) return null;
	const colours = modelSwatchAssignments(state).colours;
	const trained = state.models
		.filter(
			(model) => model.status === 'trained' && model.modelId && isClassifierId(model.modelId)
		)
		.sort((a, b) => a.num - b.num);
	const candidates = trained.map((model) => {
		const run = {
			num: model.num,
			label: comparisonModelLabel(model),
			modelColor: colours.get(model.num)!
		};
		const identity = resolveIdentity(model.num);
		if (identity && !candidateRunIdentity(expectedOwner, model, identity)) {
			return { ...run, identity: null, status: 'loading', recovery: null } as const;
		}
		return savedCandidate(run, identity, resources[model.num]);
	});
	const previous = ownedSavedRunComparisonResults(
		state,
		state,
		trained.map(({ num }) => num)
	);
	const ui = reconcileSavedRunComparisonUi(previous.ui, candidates);
	const selectedModels = candidates.filter(
		(candidate): candidate is Extract<SavedComparisonCandidate, { status: 'ready' }> =>
			candidate.status === 'ready' && ui.selected.includes(candidate.num)
	);
	const pairA = selectedModels.find(({ num }) => num === ui.pairA);
	const pairB = selectedModels.find(({ num }) => num === ui.pairB);
	const pair: readonly [SavedComparisonModel, SavedComparisonModel] | null =
		pairA && pairB
			? [pairA, pairB]
			: selectedModels.length >= 2
				? [selectedModels[0]!, selectedModels[1]!]
				: null;
	return {
		preferences: { owner: expectedOwner, ui },
		candidates,
		selectedModels,
		pair,
		operations: savedComparisonOperations(
			expectedOwner,
			selectedModels,
			pair,
			ui.selected.length
		)
	};
}

/** Applies an explicit choice without dropping unavailable selections or truncating an over-limit choice. */
export function chooseSavedRunComparisonModels(
	projection: NonNullable<ReturnType<typeof prepareSavedRunComparison>>,
	numbers: readonly number[]
): SavedRunComparisonUi {
	const {
		candidates,
		preferences: { ui }
	} = projection;
	const selectable = candidates.filter(({ status }) => status === 'ready').map(({ num }) => num);
	const selectableNumbers = new Set(selectable);
	const selected = [
		...new Set([
			...ui.selected.filter((num) => !selectableNumbers.has(num)),
			...numbers.filter((num) => selectableNumbers.has(num))
		])
	].sort((a, b) => a - b);
	if (selected.length > 8) return ui;
	const pairIsValid =
		ui.pairA !== null &&
		ui.pairB !== null &&
		selected.includes(ui.pairA) &&
		selected.includes(ui.pairB);
	return {
		...ui,
		selected,
		seenModelNums: [...new Set([...(ui.seenModelNums ?? []), ...selectable])].sort(
			(a, b) => a - b
		),
		pairA: pairIsValid ? ui.pairA : null,
		pairB: pairIsValid ? ui.pairB : null
	};
}

/** Comparison groups and unavailable resources for the current trained models. */
export const $comparison = computed([$appState, $modelResults], (state, resources) => {
	const models: ComparisonModel[] = [];
	const colours = modelSwatchAssignments(state).colours;
	const unavailableModels: { num: number; reason: 'loading' | 'legacy' | 'lost' | 'error' }[] =
		[];
	for (const model of state.models.filter((entry) => entry.status === 'trained')) {
		const identity = currentResultIdentity(model.num);
		const resource = resources[model.num];
		if (
			!identity ||
			!resource ||
			!sameTrainingRun(identity, resource.identity) ||
			resource.status === 'idle' ||
			resource.status === 'loading'
		) {
			unavailableModels.push({ num: model.num, reason: 'loading' });
		} else if (resource.status === 'ready' && resource.evaluation) {
			models.push({
				num: model.num,
				label: comparisonModelLabel(model),
				modelColor: colours.get(model.num)!,
				evaluation: resource.evaluation
			});
		} else {
			unavailableModels.push({
				num: model.num,
				reason: resource.status === 'ready' ? 'error' : resource.status
			});
		}
	}
	const groups = groupComparisons(models);
	const ui = ownedComparisonResults(state, state).ui;
	const activeGroup =
		groups.find((group) => group.fingerprint === ui.fingerprint && !group.disabled) ??
		(unavailableModels.some((model) => model.reason === 'loading')
			? null
			: (groups.find((group) => !group.disabled) ?? null));
	const selected = activeGroup
		? activeGroup.fingerprint === ui.fingerprint
			? ui.selected.filter((num) => activeGroup.models.some((model) => model.num === num))
			: activeGroup.models.slice(0, 8).map((model) => model.num)
		: [];
	const selectedModels =
		activeGroup?.models.filter((model) => selected.includes(model.num)) ?? [];
	const pairA =
		selectedModels.length < 2
			? null
			: (selectedModels.find((model) => model.num === ui.pairA) ?? selectedModels[0] ?? null);
	const pairB = pairA
		? (selectedModels.find((model) => model.num === ui.pairB && model.num !== pairA.num) ??
			selectedModels.find((model) => model.num !== pairA.num) ??
			null)
		: null;
	const comparable = selectedModels.length >= 2;
	return {
		groups,
		activeGroup,
		selected,
		unavailableModels,
		pairA,
		pairB,
		classFilter:
			activeGroup &&
			activeGroup.models[0]!.evaluation.classLabels.length > 20 &&
			ui.classFilter !== null &&
			ui.classFilter < activeGroup.models[0]!.evaluation.classLabels.length
				? ui.classFilter
				: null,
		tableRows: comparable
			? sortComparisonRows(selectedModels.map(comparisonTableRow), ui.sort)
			: [],
		baselines: comparable ? comparisonBaselines(selectedModels) : { rows: [], mismatched: [] },
		classErrors: comparable ? classErrorRows(selectedModels) : [],
		agreement: comparable ? agreementCounts(selectedModels) : [],
		confusionDelta: pairA && pairB ? confusionDelta(pairA, pairB) : null,
		confusionView: pairA && pairB ? comparisonConfusionView(pairA, pairB, ui.classFilter) : null
	};
});

$comparison.listen((comparison) => {
	const state = $appState.get();
	const owner = comparisonOwner(state);
	if (
		owner &&
		comparison.activeGroup?.fingerprint === state.results.ui.fingerprint &&
		state.results.ui.classFilter !== comparison.classFilter
	) {
		setComparisonUi(owner, { classFilter: comparison.classFilter });
	}
});

/** Loads all trained model evaluations for comparison. */
export async function loadComparisonResults(): Promise<void> {
	await Promise.all(
		$appState
			.get()
			.models.filter((model) => model.status === 'trained')
			.map((model) => loadModelResults(model.num))
	);
}

/** Retries reading a model's evaluation. */
export async function retryComparisonResults(num: number): Promise<void> {
	await retryModelResults(num);
}

/** Selects a comparable group and its default models in one owned update. */
export function selectComparisonGroup(owner: ComparisonOwner, fingerprint: string): void {
	const group = $comparison
		.get()
		.groups.find((entry) => entry.fingerprint === fingerprint && !entry.disabled);
	if (!group) return;
	const selected = group.models.slice(0, 8).map((model) => model.num);
	setComparisonUi(owner, {
		fingerprint,
		selected,
		pairA: selected[0] ?? null,
		pairB: selected[1] ?? null,
		classFilter: null
	});
}

/** Updates selected models, retaining the ordered pair when it remains valid. */
export function selectComparisonModels(owner: ComparisonOwner, selected: number[]): void {
	const active = $comparison.get().activeGroup;
	if (!active) return;
	const valid = new Set(active.models.map((model) => model.num));
	setComparisonUi(owner, {
		fingerprint: active.fingerprint,
		selected: selected.filter((num) => valid.has(num))
	});
}

declare const WEB_ML_RUNTIME_REVISION: string;

/** Current asynchronous posterior resource. */
export type RopeAnalysis =
	| { status: 'idle' | 'loading' | 'unavailable' | 'error'; key: string | null }
	| { status: 'ready'; key: string; result: RopeView };

/** Posterior for the current ordered pair and committed width. */
export const $ropeAnalysis = atom<RopeAnalysis>({ status: 'idle', key: null });
let analysisClient: AnalysisClient | null = null;
let analysisTimer: ReturnType<typeof setTimeout> | null = null;
let analysisAbort: AbortController | null = null;
let analysisSequence = 0;
let lastInput: { key: string; request: Omit<RopeRequest, 'id' | 'type'> } | null = null;

function cancelAnalysis(): void {
	if (analysisTimer !== null) clearTimeout(analysisTimer);
	analysisTimer = null;
	analysisAbort?.abort();
	analysisAbort = null;
	analysisSequence++;
}

/** Clears a pending or displayed result when the comparison route is left. */
export function clearRopeAnalysis(): void {
	cancelAnalysis();
	lastInput = null;
	analysisClient?.dispose();
	analysisClient = null;
	$ropeAnalysis.set({ status: 'idle', key: null });
}

/** Schedules the current eligible ordered pair, replacing superseded work. */
export function requestComparisonAnalysis(): void {
	const comparison = $comparison.get();
	const a = comparison.pairA,
		b = comparison.pairB;
	const identityA = a && currentResultIdentity(a.num);
	const identityB = b && currentResultIdentity(b.num);
	if (
		!a ||
		!b ||
		!identityA ||
		!identityB ||
		a.evaluation.protocol.kind !== 'cross_validation' ||
		b.evaluation.protocol.kind !== 'cross_validation'
	) {
		cancelAnalysis();
		lastInput = null;
		$ropeAnalysis.set({ status: 'unavailable', key: null });
		return;
	}
	const partsA = a.evaluation.partitions.toSorted((x, y) => x.index - y.index);
	const partsB = b.evaluation.partitions.toSorted((x, y) => x.index - y.index);
	if (
		partsA.length < 2 ||
		partsA.length !== partsB.length ||
		partsA.some((part, index) => part.index !== partsB[index]?.index)
	) {
		cancelAnalysis();
		lastInput = null;
		$ropeAnalysis.set({ status: 'unavailable', key: null });
		return;
	}
	const width = ownedComparisonResults($appState.get(), $appState.get()).ui.ropeWidth;
	const revision = typeof WEB_ML_RUNTIME_REVISION === 'undefined' ? '' : WEB_ML_RUNTIME_REVISION;
	const key = JSON.stringify([
		revision,
		a.evaluation.partitionFingerprint,
		identityA,
		identityB,
		width
	]);
	const current = $ropeAnalysis.get();
	if (current.status === 'ready' && current.key === key) return;
	if (current.status === 'loading' && current.key === key) return;
	if (current.status === 'error' && current.key === key) return;
	cancelAnalysis();
	const request = {
		scoresA: partsA.map((part) => part.test.balancedAccuracy),
		scoresB: partsB.map((part) => part.test.balancedAccuracy),
		rope: width,
		testFraction: 1 / partsA.length
	};
	lastInput = { key, request };
	scheduleAnalysis(key, request);
}

function scheduleAnalysis(key: string, request: Omit<RopeRequest, 'id' | 'type'>): void {
	const sequence = analysisSequence;
	$ropeAnalysis.set({ status: 'loading', key });
	analysisTimer = setTimeout(() => {
		analysisTimer = null;
		const controller = new AbortController();
		analysisAbort = controller;
		analysisClient ??= new AnalysisClient();
		void analysisClient.requestRope(request, controller.signal).then(
			(result) => {
				if (sequence === analysisSequence)
					$ropeAnalysis.set({ status: 'ready', key, result });
			},
			() => {
				if (sequence === analysisSequence) $ropeAnalysis.set({ status: 'error', key });
			}
		);
	}, 250);
}

/** Retries the current failed analysis using a fresh request. */
export function retryComparisonAnalysis(): void {
	if (!lastInput) return;
	cancelAnalysis();
	scheduleAnalysis(lastInput.key, lastInput.request);
}

$comparison.listen(() => {
	if ($ropeAnalysis.get().status !== 'idle') requestComparisonAnalysis();
});
