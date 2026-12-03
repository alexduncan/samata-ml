import { isClassifierId } from '../features/models/classifier-ids';
import {
	DEFAULT_COMPARISON_UI,
	type ComparisonOwner,
	type ComparisonUi,
	type PersistedAppState
} from '../types/state';

/** Converts a stored fraction to percentage points. */
export function ropeFractionToPoints(fraction: number): number {
	return Math.round(fraction * 1000) / 10;
}

/** Converts valid tenth-point input to its stored fraction. */
export function ropePointsToFraction(points: number): number | null {
	if (
		!Number.isFinite(points) ||
		points < 0.1 ||
		points > 10 ||
		Math.abs(points * 10 - Math.round(points * 10)) >= 1e-9
	)
		return null;
	return Math.round(points * 10) / 1000;
}

/** Returns a fresh unowned set of comparison defaults. */
export function emptyComparisonResults(): PersistedAppState['results'] {
	return { owner: null, ui: { ...DEFAULT_COMPARISON_UI, selected: [] } };
}

/** Returns the protected context that owns comparison choices, if present. */
export function comparisonOwner(
	state: Pick<PersistedAppState, 'dataset' | 'target' | 'comparisonContextEpoch'>
): ComparisonOwner | null {
	return state.dataset && state.target !== null
		? { datasetId: state.dataset.id, target: state.target, epoch: state.comparisonContextEpoch }
		: null;
}

/** Compares two context identities. */
export function sameComparisonOwner(a: ComparisonOwner | null, b: ComparisonOwner | null): boolean {
	return (
		a !== null &&
		b !== null &&
		a.datasetId === b.datasetId &&
		a.target === b.target &&
		a.epoch === b.epoch
	);
}

function object(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validModelNumbers(value: unknown, modelNumbers: readonly number[]): number[] {
	const knownNumbers = new Set(modelNumbers);
	if (!Array.isArray(value)) return [];
	return [
		...new Set(
			value.filter(
				(num): num is number =>
					Number.isSafeInteger(num) && num > 0 && knownNumbers.has(num)
			)
		)
	].sort((a, b) => a - b);
}

/** Validates and normalises comparison choices, pruning deleted model numbers. */
export function sanitiseComparisonUi(
	value: unknown,
	modelNumbers: readonly number[]
): ComparisonUi {
	const source = object(value) ? value : {};
	const selected = validModelNumbers(source.selected, modelNumbers).slice(0, 8);
	const pair = (n: unknown): number | null =>
		typeof n === 'number' && selected.includes(n) ? n : null;
	const width = source.ropeWidth;
	const ropeWidth =
		typeof width === 'number' &&
		Number.isFinite(width) &&
		width >= 0.001 &&
		width <= 0.1 &&
		Math.abs(width * 1000 - Math.round(width * 1000)) < 1e-9
			? width
			: 0.01;
	const pairA = pair(source.pairA);
	const pairB = pair(source.pairB);
	const validPair = pairA !== null && pairB !== null && pairA !== pairB;
	return {
		seenModelNums: Array.isArray(source.seenModelNums)
			? validModelNumbers(source.seenModelNums, modelNumbers)
			: null,
		selected,
		pairA: validPair ? pairA : null,
		pairB: validPair ? pairB : null,
		ropeWidth,
		classFilter:
			typeof source.classFilter === 'number' &&
			Number.isSafeInteger(source.classFilter) &&
			source.classFilter >= 0
				? source.classFilter
				: null,
		importanceSort:
			source.importanceSort === 'disagreement' || source.importanceSort === 'alphabetical'
				? source.importanceSort
				: 'average',
		importanceShare: source.importanceShare === true,
		importanceShowAll: source.importanceShowAll === true
	};
}

type ComparisonContext = Pick<
	PersistedAppState,
	'dataset' | 'target' | 'comparisonContextEpoch' | 'models'
>;

/** Current load outcome of a candidate saved run. */
export type SavedRunCandidateStatus = 'loading' | 'ready' | 'legacy' | 'lost' | 'error';

/** Returns the trained classifier candidates in model-number order. */
export function trainedComparisonModels(state: Pick<PersistedAppState, 'models'>) {
	return state.models
		.filter(({ status, modelId }) => status === 'trained' && modelId && isClassifierId(modelId))
		.sort((a, b) => a.num - b.num);
}

function readOwnedComparisonResults(
	source: ComparisonContext & { results: { owner: ComparisonOwner | null; ui: unknown } },
	destination: ComparisonContext
): PersistedAppState['results'] {
	const owner = source.results?.owner ?? null;
	if (
		!sameComparisonOwner(owner, comparisonOwner(source)) ||
		!sameComparisonOwner(owner, comparisonOwner(destination))
	) {
		return emptyComparisonResults();
	}
	return {
		owner,
		ui: sanitiseComparisonUi(
			source.results.ui,
			destination.models.map(({ num }) => num)
		)
	};
}

/** Retains current choices only when the owner matches both snapshots. */
export function ownedComparisonResults(
	source: ComparisonContext & Pick<PersistedAppState, 'results'>,
	destination: ComparisonContext
): PersistedAppState['results'] {
	return readOwnedComparisonResults(source, destination);
}

/** Decodes canonical and legacy comparison choices when reading a version 1 snapshot. */
export function migrateComparisonResults(
	source: ComparisonContext & { results: { owner: ComparisonOwner | null; ui: unknown } }
): PersistedAppState['results'] {
	const results = readOwnedComparisonResults(source, source);
	const previous = source.results.ui;
	if (
		results.owner &&
		object(previous) &&
		!Object.hasOwn(previous, 'seenModelNums') &&
		((typeof previous.fingerprint === 'string' &&
			/^[0-9a-f]{64}$/.test(previous.fingerprint)) ||
			(Array.isArray(previous.selected) && previous.selected.length > 0))
	) {
		results.ui.seenModelNums = trainedComparisonModels(source).map(({ num }) => num);
	}
	return results;
}

/** Fills available slots with unseen ready runs after the entire candidate batch settles. */
export function reconcileSavedRunComparisonUi(
	ui: ComparisonUi,
	candidates: readonly { num: number; status: SavedRunCandidateStatus }[]
): ComparisonUi {
	if (candidates.some(({ status }) => status === 'loading')) return ui;
	const seen = new Set(ui.seenModelNums);
	const newcomers = candidates
		.filter(({ num, status }) => status === 'ready' && !seen.has(num))
		.map(({ num }) => num)
		.sort((a, b) => a - b);
	if (newcomers.length === 0) return ui;
	const selected = new Set(ui.selected);
	for (const num of newcomers) {
		if (selected.size === 8) break;
		selected.add(num);
	}
	return {
		...ui,
		selected: [...selected].sort((a, b) => a - b),
		seenModelNums: [...new Set([...seen, ...newcomers])].sort((a, b) => a - b)
	};
}
