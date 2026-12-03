import type { ClassificationLabel, Classifier, FittedModelContext, FittedModelHook } from 'web-ml';
import {
	IMPORTANCE_BUDGET_MS,
	IMPORTANCE_SEED,
	REPEATS_DEFAULT,
	REPEATS_MIN
} from '../../../config/feature-importance';
import type { TrainingLogMessage } from '../../../types/model-result';
import type {
	StoredFeatureImportance,
	StoredImportancePartition
} from '../../../types/model-evaluation';
import type { PreparedClassification } from './types';

/** Everything the collector needs from the worker; each member is injectable for tests. */
export interface ImportanceCollectorDeps {
	readonly permutationImportance: typeof import('web-ml').permutationImportance;
	readonly prepared: Pick<PreparedClassification, 'targetCodes' | 'classLabels'>;
	/** Folds of the cross-validation request, or null for One-Shot. */
	readonly foldCount: number | null;
	readonly signal: AbortSignal;
	readonly now: () => number;
	readonly onNote: (note: TrainingLogMessage) => void;
}

/** The hook handed to `web-ml` and the reader of what it collected. */
export interface ImportanceCollector {
	readonly hook: FittedModelHook<Classifier>;
	/** Stored block for the run, or null when any partition could not be measured. */
	finish(): StoredFeatureImportance | null;
}

/** Unsigned 32-bit FNV-1a hash of a column name's UTF-8 bytes, used as its shuffle stream key. */
export function fnv1a32(text: string): number {
	let hash = 0x811c9dc5;
	for (const byte of new TextEncoder().encode(text)) {
		hash ^= byte;
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

function isAbort(error: unknown): boolean {
	return error instanceof DOMException && error.name === 'AbortError';
}

/** Raw columns in first-appearance order, each with its strictly ascending encoded indices. */
function rawGroups(
	context: Exclude<FittedModelContext, { kind: 'refit' }>
): Map<string, number[]> | null {
	const preprocessing = context.preprocessing;
	if (!preprocessing) return null;
	const { outputColumns, featureNamesOut } = preprocessing;
	if (outputColumns.length === 0 || outputColumns.length !== featureNamesOut.length) return null;
	const groups = new Map<string, number[]>();
	for (let index = 0; index < outputColumns.length; index++) {
		const source = outputColumns[index]!.source;
		if (typeof source !== 'string' || source === '') return null;
		const indices = groups.get(source);
		if (indices) indices.push(index);
		else groups.set(source, [index]);
	}
	return groups;
}

function disjoint(first: Uint32Array, second: Uint32Array): boolean {
	const seen = new Set(first);
	for (const index of second) if (seen.has(index)) return false;
	return true;
}

/**
 * Measures held-out permutation importance for each raw column from inside the library's
 * awaited `onModel` hook. The hook never throws: a defect marks the run unmeasurable, emits
 * one note and lets training continue.
 */
export function createImportanceCollector(deps: ImportanceCollectorDeps): ImportanceCollector {
	const { foldCount, prepared, signal } = deps;
	const slots = foldCount === null ? 1 : foldCount;
	const stored: (StoredImportancePartition | undefined)[] = Array.from({ length: slots });
	let features: readonly string[] | null = null;
	let groupKeys: readonly number[] = [];
	let failed = false;
	let startNoteSent = false;
	let unavailableNoteSent = false;
	let firstElapsedMs: number | null = null;

	function fail(): void {
		failed = true;
		if (unavailableNoteSent) return;
		unavailableNoteSent = true;
		deps.onNote({ key: 'importance-unavailable' });
	}

	function repeats(): number {
		if (foldCount === null || firstElapsedMs === null) return REPEATS_DEFAULT;
		return firstElapsedMs * (foldCount - 1) > IMPORTANCE_BUDGET_MS
			? REPEATS_MIN
			: REPEATS_DEFAULT;
	}

	async function measure(model: Classifier, context: FittedModelContext): Promise<void> {
		if (context.kind === 'refit' || failed) return;
		const k = context.kind === 'fold' ? context.foldIndex : 0;
		const validationFeatures = context.preprocessing?.validationFeatures;
		const validSlot =
			context.kind === 'holdout'
				? foldCount === null
				: foldCount !== null && Number.isInteger(k) && k >= 0 && k < foldCount;
		if (
			!validationFeatures ||
			!validSlot ||
			stored[k] !== undefined ||
			!disjoint(context.trainingIndices, context.validationIndices)
		) {
			return fail();
		}
		const foldGroups = rawGroups(context);
		if (!foldGroups) return fail();
		let featureGroups: number[][];
		if (features === null) {
			features = Array.from(foldGroups.keys());
			groupKeys = features.map(fnv1a32);
			featureGroups = Array.from(foldGroups.values());
		} else {
			if (
				foldGroups.size !== features.length ||
				!features.every((feature) => foldGroups.has(feature))
			) {
				return fail();
			}
			featureGroups = features.map((feature) => foldGroups.get(feature)!);
		}
		const targets: ClassificationLabel[] = [];
		for (const row of context.validationIndices) {
			const label = prepared.classLabels[prepared.targetCodes[row]!];
			if (label === undefined) return fail();
			targets.push(label);
		}
		const randomState = (IMPORTANCE_SEED ^ Math.imul(k + 1, 0x85ebca6b)) >>> 0;
		const nRepeats = repeats();
		if (!startNoteSent) {
			startNoteSent = true;
			deps.onNote({ key: 'importance-start' });
		}
		const started = deps.now();
		const result = await deps.permutationImportance(
			model,
			{ features: validationFeatures, targets },
			{
				scoring: 'balanced-accuracy',
				nRepeats,
				randomState,
				classLabels: prepared.classLabels,
				featureGroups,
				groupKeys,
				signal
			}
		);
		if (
			result.groupCount !== features.length ||
			result.nRepeats !== nRepeats ||
			result.importances.length !== features.length * nRepeats ||
			!Number.isFinite(result.baselineScore) ||
			result.baselineScore < 0 ||
			result.baselineScore > 1 ||
			result.importances.some((drop) => !Number.isFinite(drop))
		) {
			return fail();
		}
		if (firstElapsedMs === null) firstElapsedMs = deps.now() - started;
		stored[k] = {
			nRepeats,
			baselineScore: result.baselineScore,
			importances: new Float64Array(result.importances)
		};
	}

	const hook: FittedModelHook<Classifier> = async (model, context) => {
		try {
			await measure(model, context);
		} catch (error) {
			if (signal.aborted || isAbort(error)) failed = true;
			else fail();
		}
	};

	return {
		hook,
		finish() {
			if (failed || features === null) return null;
			const partitions: StoredImportancePartition[] = [];
			for (const slot of stored) {
				if (!slot) return null;
				partitions.push(slot);
			}
			return {
				scoring: 'balanced-accuracy',
				seed: IMPORTANCE_SEED,
				nRepeatsRequested: REPEATS_DEFAULT,
				features,
				partitions
			};
		}
	};
}
