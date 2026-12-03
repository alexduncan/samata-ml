import { DISAGREEMENT_RANK_RANGE, TOP_N } from '../../config/feature-importance';
import type { ImportanceSort, ModelColor } from '../../types/state';
import type { ComparisonModel } from './comparison-model';

export type { ImportanceSort } from '../../types/state';

/** One model's descriptive summary for one raw column. */
export interface ImportanceCell {
	/** Mean over held-out partitions of each partition's mean shuffle drop. */
	readonly meanImportance: number;
	/** Sample SD of the per-partition means, or null with a single partition. */
	readonly sdAcrossFolds: number | null;
	/** Mean over partitions of repeat SD divided by the square root of the repeat count. */
	readonly monteCarloSe: number;
	/** Per-partition mean drop. */
	readonly foldValues: readonly number[];
	readonly positiveFolds: number;
	readonly folds: number;
	readonly signal: 'consistent' | 'unclear' | 'negative';
	/** Positive mean as a share of the model's positive means, or null when none is positive. */
	readonly share: number | null;
	/** One-based competition rank within the model, so ties read "1, 2, 2, 4". */
	readonly rank: number | null;
}

/** One selected model and whether it takes part in the comparison. */
export interface ImportanceModel {
	readonly num: number;
	readonly label: string;
	readonly modelColor: ModelColor;
	readonly status: 'eligible' | 'below-baseline' | 'legacy' | 'unavailable';
	readonly hasPositiveShare: boolean;
	readonly nRepeatsUsed: number | null;
	readonly nRepeatsRequested: number | null;
}

/** One raw column across the eligible models. */
export interface ImportanceRow {
	readonly feature: string;
	readonly cells: readonly (ImportanceCell | null)[];
	readonly meanShare: number | null;
	readonly rankRange: number | null;
	readonly disagreement: boolean;
}

/** Everything the importance chart and table need, with no presentation text. */
export interface ImportanceComparisonView {
	readonly evaluatedOn: 'outer-test-folds' | 'single-holdout';
	readonly models: readonly ImportanceModel[];
	readonly rows: readonly ImportanceRow[];
	readonly shownRowCount: number;
	readonly xDomain: readonly [number, number] | null;
}

/** Display choices that change the view. */
export interface ImportanceChoices {
	readonly sort: ImportanceSort;
	readonly share: boolean;
	readonly showAll: boolean;
	readonly ropeWidth: number;
	/** Comparison plot row cap, overriding Show all for a collapsed Summary. */
	readonly featureLimit?: number;
	/** Order one run by signed mean drop before applying the plot cap. */
	readonly orderByRawMean?: boolean;
}

function mean(values: readonly number[]): number {
	let sum = 0;
	for (const value of values) sum += value;
	return sum / values.length;
}

function sampleSd(values: readonly number[]): number {
	if (values.length < 2) return 0;
	const centre = mean(values);
	let sum = 0;
	for (const value of values) sum += (value - centre) ** 2;
	return Math.sqrt(sum / (values.length - 1));
}

function compare(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

/** Descending order that places nulls last. */
function descending(a: number | null, b: number | null): number {
	if (a === b) return 0;
	if (a === null) return 1;
	if (b === null) return -1;
	return b - a;
}

type Measured = {
	readonly model: ImportanceModel;
	readonly cells: ReadonlyMap<string, ImportanceCell>;
	readonly balancedAccuracy: number;
};

/** Returns the saved-data and baseline skill eligibility of one run. */
export function importanceModelStatus(model: ComparisonModel): ImportanceModel['status'] {
	const { evaluation } = model;
	if (evaluation.schemaVersion === 1) return 'legacy';
	const block = evaluation.featureImportance;
	if (
		block === null ||
		evaluation.partitions.length === 0 ||
		block.features.length === 0 ||
		block.partitions.length !== evaluation.partitions.length ||
		evaluation.partitions.some(
			(p) =>
				!Number.isFinite(p.test.balancedAccuracy) ||
				!Number.isFinite(p.baselines.mostFrequent.balancedAccuracy)
		)
	) {
		return 'unavailable';
	}
	const skill = mean(evaluation.partitions.map((p) => p.test.balancedAccuracy));
	const guess = mean(evaluation.partitions.map((p) => p.baselines.mostFrequent.balancedAccuracy));
	return skill > guess ? 'eligible' : 'below-baseline';
}

function measure(model: ComparisonModel, state: ImportanceModel['status']): Measured {
	const { evaluation } = model;
	const block = evaluation.featureImportance;
	const base = {
		num: model.num,
		label: model.label,
		modelColor: model.modelColor
	};
	if (state !== 'eligible' || block === null) {
		return {
			model: {
				...base,
				status: state,
				hasPositiveShare: false,
				nRepeatsUsed: null,
				nRepeatsRequested: null
			},
			cells: new Map(),
			balancedAccuracy: Number.NaN
		};
	}
	const folds = block.partitions.length;
	const summaries = block.features.map((_feature, unit) => {
		const foldValues: number[] = [];
		const errors: number[] = [];
		for (const partition of block.partitions) {
			const drops = Array.from(
				partition.importances.subarray(
					unit * partition.nRepeats,
					(unit + 1) * partition.nRepeats
				)
			);
			foldValues.push(mean(drops));
			errors.push(sampleSd(drops) / Math.sqrt(partition.nRepeats));
		}
		const meanImportance = mean(foldValues);
		const positiveFolds = foldValues.filter((value) => value > 0).length;
		return {
			meanImportance,
			sdAcrossFolds: folds < 2 ? null : sampleSd(foldValues),
			monteCarloSe: mean(errors),
			foldValues,
			positiveFolds,
			folds,
			signal: (folds >= 3 && positiveFolds === folds
				? 'consistent'
				: meanImportance < 0
					? 'negative'
					: 'unclear') as ImportanceCell['signal']
		};
	});
	const total = summaries.reduce((sum, item) => sum + Math.max(0, item.meanImportance), 0);
	const cells = new Map<string, ImportanceCell>();
	block.features.forEach((feature, unit) => {
		const item = summaries[unit]!;
		cells.set(feature, {
			...item,
			share: total > 0 ? Math.max(0, item.meanImportance) / total : null,
			rank: 1 + summaries.filter((other) => other.meanImportance > item.meanImportance).length
		});
	});
	return {
		model: {
			...base,
			status: 'eligible',
			hasPositiveShare: total > 0,
			nRepeatsUsed: Math.min(...block.partitions.map((p) => p.nRepeats)),
			nRepeatsRequested: block.nRepeatsRequested
		},
		cells,
		balancedAccuracy: mean(evaluation.partitions.map((p) => p.test.balancedAccuracy))
	};
}

function domain(
	shown: readonly ImportanceRow[],
	view: Pick<ImportanceComparisonView, 'evaluatedOn' | 'models'>,
	choices: ImportanceChoices
): readonly [number, number] | null {
	const cells = shown.flatMap((row) => row.cells.filter((cell) => cell !== null));
	if (choices.share) {
		if (!view.models.some((model) => model.status === 'eligible' && model.hasPositiveShare))
			return null;
		const shares = cells.flatMap((cell) => (cell.share === null ? [] : [cell.share]));
		if (shares.length === 0) return [0, 0.1];
		const maxShare = Math.max(...shares);
		return maxShare === 0 ? [0, 0.1] : [0, Math.min(1, maxShare * 1.1)];
	}
	if (cells.length === 0) return null;
	const width = (cell: ImportanceCell): number =>
		view.evaluatedOn === 'single-holdout' ? cell.monteCarloSe : (cell.sdAcrossFolds ?? 0);
	const rawMin = Math.min(0, ...cells.map((cell) => cell.meanImportance - width(cell)));
	const rawMax = Math.max(0, ...cells.map((cell) => cell.meanImportance + width(cell)));
	const span = rawMax - rawMin;
	if (span === 0) return [-0.01, 0.01];
	return [rawMin < 0 ? rawMin - 0.1 * span : 0, rawMax + 0.1 * span];
}

/**
 * Summarises stored held-out shuffle drops per model and raw column. Drops are averaged per
 * partition and then across partitions, never pooled, and no interval is produced. Models that
 * do not beat the majority-class baseline, or lack a valid version 2 block, are listed but never
 * compared.
 */
export function buildImportanceComparison(
	models: readonly ComparisonModel[],
	choices: ImportanceChoices
): ImportanceComparisonView {
	const evaluatedOn =
		models[0]?.evaluation.protocol.kind === 'one_shot' ? 'single-holdout' : 'outer-test-folds';
	const measured = models.map((model) => measure(model, importanceModelStatus(model)));
	const eligible = measured.filter((entry) => entry.model.status === 'eligible');
	const features: string[] = [];
	for (const entry of eligible)
		for (const feature of entry.cells.keys())
			if (!features.includes(feature)) features.push(feature);

	const rows: ImportanceRow[] = features.map((feature) => {
		const cells = measured.map((entry) => entry.cells.get(feature) ?? null);
		const present = cells.filter((cell) => cell !== null);
		const shares = present.flatMap((cell) => (cell.share === null ? [] : [cell.share]));
		const ranks = present.map((cell) => cell.rank!);
		let disagreement = false;
		for (let a = 0; a < measured.length && !disagreement; a++) {
			for (let b = a + 1; b < measured.length && !disagreement; b++) {
				const first = cells[a];
				const second = cells[b];
				if (!first || !second) continue;
				disagreement =
					Math.abs(measured[a]!.balancedAccuracy - measured[b]!.balancedAccuracy) <
						choices.ropeWidth &&
					Math.abs(first.rank! - second.rank!) >= DISAGREEMENT_RANK_RANGE;
			}
		}
		return {
			feature,
			cells,
			meanShare: shares.length === 0 ? null : mean(shares),
			rankRange: ranks.length >= 2 ? Math.max(...ranks) - Math.min(...ranks) : null,
			disagreement
		};
	});

	const byShare = (a: ImportanceRow, b: ImportanceRow): number =>
		descending(a.meanShare, b.meanShare) || compare(a.feature, b.feature);
	rows.sort((a, b) => {
		if (choices.orderByRawMean)
			return (
				descending(
					a.cells[0]?.meanImportance ?? null,
					b.cells[0]?.meanImportance ?? null
				) || compare(a.feature, b.feature)
			);
		switch (choices.sort) {
			case 'alphabetical':
				return compare(a.feature, b.feature);
			case 'disagreement':
				return descending(a.rankRange, b.rankRange) || byShare(a, b);
			default:
				return byShare(a, b);
		}
	});

	const limit = choices.featureLimit ?? (choices.showAll ? rows.length : TOP_N);
	const shownRowCount = Math.min(limit, rows.length);
	const partial = { evaluatedOn, models: measured.map((entry) => entry.model) } as const;
	return {
		...partial,
		rows,
		shownRowCount,
		xDomain: domain(rows.slice(0, shownRowCount), partial, choices)
	};
}
