import { atom, computed } from 'nanostores';
import { AnalysisClient } from '../features/results/analysis-client';
import type { RopeRequest, RopeView } from '../features/results/analysis-protocol';
import {
	savedComparisonOperations,
	type ComparisonModel,
	type SavedComparisonModel
} from '../features/results/comparison-model';
import { sameTrainingRun } from '../features/models/training/result-validation';
import { $appState, modelSwatchAssignments, setComparisonUi } from './app.store';
import { SUPERVISED_MODELS } from '../features/models/model-catalogue';
import {
	comparisonOwner,
	ownedComparisonResults,
	reconcileSavedRunComparisonUi,
	sameComparisonOwner,
	trainedComparisonModels
} from './comparison-preferences';
import type { TrainingRunIdentity } from '../types/model-result';
import type { ComparisonOwner, ComparisonUi, ModelRecord, PersistedAppState } from '../types/state';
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
	'dataset' | 'target' | 'comparisonContextEpoch' | 'models' | 'nextModelColorIndex' | 'results'
>;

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

/** Projects the owned comparison and any selection adjustments from current saved-run inputs. */
export function prepareSavedRunComparison(
	expectedOwner: ComparisonOwner,
	state: SavedComparisonSnapshot,
	resources: Readonly<Record<number, ModelResultsResource>>,
	resolveIdentity: (num: number) => TrainingRunIdentity | null
) {
	if (!sameComparisonOwner(expectedOwner, comparisonOwner(state))) return null;
	const colours = modelSwatchAssignments(state).colours;
	const candidates = trainedComparisonModels(state).map((model) => {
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
	const previous = ownedComparisonResults(state, state);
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
	const classCount = pair?.[0].evaluation.classLabels.length ?? 0;
	return {
		preferences: { owner: expectedOwner, ui },
		candidates,
		selectedModels,
		pair,
		classFilter:
			classCount > 20 && ui.classFilter !== null && ui.classFilter < classCount
				? ui.classFilter
				: null,
		operations: savedComparisonOperations(
			expectedOwner,
			selectedModels,
			pair,
			ui.selected.length
		)
	};
}

/** Live view of saved runs, their preferences and operation availability. */
export type SavedRunComparisonProjection = NonNullable<
	ReturnType<typeof prepareSavedRunComparison>
>;

/** Applies an explicit choice without dropping unavailable selections or truncating an over-limit choice. */
export function chooseSavedRunComparisonModels(
	projection: SavedRunComparisonProjection,
	numbers: readonly number[]
): ComparisonUi {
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

/** Saved-run comparison projection for the current dataset and target. */
export const $comparison = computed([$appState, $modelResults], (state, resources) => {
	const owner = comparisonOwner(state);
	return owner ? prepareSavedRunComparison(owner, state, resources, currentResultIdentity) : null;
});

/** Saves any settled first selection or newly eligible runs for the active owner. */
export function reconcileComparisonSelection(owner: ComparisonOwner): void {
	const comparison = $comparison.get();
	if (!comparison || !sameComparisonOwner(owner, comparison.preferences.owner)) return;
	const { ui } = comparison.preferences;
	if (ui.seenModelNums !== null) setComparisonUi(owner, ui);
}

/** Loads every trained classifier evaluation and reconciles the captured owner's selection. */
export async function loadComparisonResults(): Promise<void> {
	const state = $appState.get();
	const owner = comparisonOwner(state);
	if (!owner) return;
	await Promise.all(trainedComparisonModels(state).map(({ num }) => loadModelResults(num)));
	reconcileComparisonSelection(owner);
}

/** Retries reading a model's evaluation. */
export async function retryComparisonResults(num: number): Promise<void> {
	const owner = comparisonOwner($appState.get());
	await retryModelResults(num);
	if (owner) reconcileComparisonSelection(owner);
}

/** Updates selected models, retaining the ordered pair when it remains valid. */
export function selectComparisonModels(owner: ComparisonOwner, selected: number[]): void {
	const comparison = $comparison.get();
	if (!comparison || !sameComparisonOwner(owner, comparison.preferences.owner)) return;
	const updated = chooseSavedRunComparisonModels(comparison, selected);
	if (updated !== comparison.preferences.ui) setComparisonUi(owner, updated);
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
	if (!comparison?.pair || comparison.operations.practicalEquivalence !== null) {
		cancelAnalysis();
		lastInput = null;
		if ($ropeAnalysis.get().status !== 'unavailable') {
			$ropeAnalysis.set({ status: 'unavailable', key: null });
		}
		return;
	}
	const [a, b] = comparison.pair;
	const partsA = a.evaluation.partitions.toSorted((x, y) => x.index - y.index);
	const partsB = b.evaluation.partitions.toSorted((x, y) => x.index - y.index);
	const { owner, ui } = comparison.preferences;
	const width = ui.ropeWidth;
	const revision = typeof WEB_ML_RUNTIME_REVISION === 'undefined' ? '' : WEB_ML_RUNTIME_REVISION;
	const key = JSON.stringify([
		revision,
		owner,
		a.evaluation.partitionFingerprint,
		a.identity,
		b.identity,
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
