import { describe, expect, test } from 'bun:test';
import { TOP_N } from '../src/config/feature-importance';
import type { ComparisonModel } from '../src/features/results/comparison-model';
import {
	buildImportanceComparison,
	type ImportanceChoices
} from '../src/features/results/importance-comparison-view-model';
import type { StoredEvaluation } from '../src/types/model-evaluation';
import { irisCrossValidation } from './fixtures/results/evaluations';
import { withSchemaV1 } from './fixtures/results/variants';

const choices: ImportanceChoices = {
	sort: 'average',
	share: false,
	showAll: false,
	ropeWidth: 0.01
};

/** drops[k][u] are the repeat drops of unit `u` in partition `k`. */
function block(features: readonly string[], drops: readonly (readonly (readonly number[])[])[]) {
	return {
		scoring: 'balanced-accuracy',
		seed: 0,
		nRepeatsRequested: 5,
		features,
		partitions: drops.map((units) => ({
			nRepeats: units[0]!.length,
			baselineScore: 0.9,
			importances: Float64Array.from(units.flat())
		}))
	};
}

/** A cross-validation model with `drops.length` partitions and the given balanced accuracies. */
function model(
	num: number,
	features: readonly string[],
	drops: readonly (readonly (readonly number[])[])[],
	balancedAccuracy = 0.9,
	patch: Partial<StoredEvaluation> = {}
): ComparisonModel {
	const base = irisCrossValidation();
	const partitions = base.partitions.slice(0, drops.length).map((partition) => ({
		...partition,
		test: { ...partition.test, balancedAccuracy },
		baselines: {
			...partition.baselines,
			mostFrequent: { ...partition.baselines.mostFrequent, balancedAccuracy: 1 / 3 }
		}
	}));
	return {
		num,
		label: `Model ${num}`,
		modelColor: 'blue',
		evaluation: {
			...base,
			partitions,
			featureImportance: block(features, drops),
			...patch
		}
	};
}

/** One-shot model with a single partition. */
function holdout(
	num: number,
	features: readonly string[],
	drops: readonly (readonly number[])[],
	balancedAccuracy = 0.9
): ComparisonModel {
	const made = model(num, features, [drops], balancedAccuracy);
	return {
		...made,
		evaluation: {
			...made.evaluation,
			protocol: { kind: 'one_shot', testRatio: 0.2, randomState: 42 }
		}
	};
}

describe('buildImportanceComparison', () => {
	test('RF-IMPORTANCE-1: one-run raw mean order preserves ties, zero and negative drops before the cap', () => {
		const run = holdout(
			1,
			['z', 'tie-b', 'zero', 'negative', 'tie-a', 'small'],
			[
				[0.4, 0.4],
				[0.2, 0.2],
				[0, 0],
				[-0.1, -0.1],
				[0.2, 0.2],
				[0.1, 0.1]
			]
		);
		const view = buildImportanceComparison([run], {
			...choices,
			featureLimit: 5,
			orderByRawMean: true
		});
		expect(view.rows.map((row) => row.feature)).toEqual([
			'z',
			'tie-a',
			'tie-b',
			'small',
			'zero',
			'negative'
		]);
		expect(view.shownRowCount).toBe(5);
		expect(view.rows.at(-1)!.cells[0]!.meanImportance).toBeCloseTo(-0.1);
	});
	test('CFI-VM-1: hand-computed summaries, never pooled', () => {
		const features = ['A', 'B', 'C', 'D'];
		const view = buildImportanceComparison(
			[
				model(1, features, [
					[
						[0.1, 0.3],
						[-0.05, -0.05],
						[0, 0],
						[0, 0]
					],
					[
						[0.2, 0.2],
						[-0.05, -0.05],
						[0, 0],
						[0, 0]
					],
					[
						[0.3, 0.5],
						[-0.05, -0.05],
						[0, 0],
						[0, 0]
					],
					[
						[0.1, 0.1],
						[-0.05, -0.05],
						[0, 0],
						[0, 0]
					],
					[[0.2], [-0.05], [0], [0]]
				])
			],
			{ ...choices, sort: 'alphabetical' }
		);
		expect(view.evaluatedOn).toBe('outer-test-folds');
		const cell = (feature: string) =>
			view.rows.find((row) => row.feature === feature)!.cells[0]!;
		const a = cell('A');
		expect(a.foldValues[0]).toBeCloseTo(0.2, 12);
		expect(a.meanImportance).toBeCloseTo(0.22, 12);
		expect(a.sdAcrossFolds).toBeCloseTo(Math.sqrt(0.012), 12);
		expect(a.positiveFolds).toBe(5);
		expect(a.folds).toBe(5);
		expect(a.signal).toBe('consistent');
		// Repeat SD / sqrt(R) is 0.1, 0, 0.1, 0 and 0 (R = 1 gives a finite zero).
		expect(a.monteCarloSe).toBeCloseTo(0.04, 12);
		expect(a.share).toBe(1);
		expect(a.rank).toBe(1);
		expect(cell('B')).toMatchObject({ signal: 'negative', share: 0, positiveFolds: 0 });
		expect(cell('C')).toMatchObject({ signal: 'unclear', share: 0, meanImportance: 0 });
		expect([cell('A'), cell('B'), cell('C'), cell('D')].map((c) => c.rank)).toEqual([
			1, 4, 2, 2
		]);
		expect(view.models[0]).toMatchObject({
			status: 'eligible',
			hasPositiveShare: true,
			nRepeatsUsed: 1,
			nRepeatsRequested: 5
		});
	});

	test('CFI-VM-1: K = 1 has no fold SD and K = 2 is never consistent', () => {
		const one = buildImportanceComparison([holdout(1, ['A'], [[0.2, 0.4]])], choices);
		expect(one.evaluatedOn).toBe('single-holdout');
		expect(one.rows[0]!.cells[0]).toMatchObject({ sdAcrossFolds: null, folds: 1 });
		expect(one.rows[0]!.cells[0]!.monteCarloSe).toBeCloseTo(0.1, 12);
		const two = buildImportanceComparison([model(1, ['A'], [[[0.1]], [[0.2]]])], choices);
		expect(two.rows[0]!.cells[0]).toMatchObject({ signal: 'unclear', positiveFolds: 2 });
	});

	test('CFI-VM-1: share is null when no mean is positive and ranks follow competition order', () => {
		const view = buildImportanceComparison([model(1, ['A', 'B'], [[[-0.1], [0]]])], choices);
		expect(view.models[0]!.hasPositiveShare).toBe(false);
		expect(view.rows.map((row) => row.cells[0]!.share)).toEqual([null, null]);
		expect(view.rows.map((row) => row.meanShare)).toEqual([null, null]);
	});

	test('CFI-VM-1: row shares, rank ranges and missing columns across models', () => {
		const view = buildImportanceComparison(
			[model(1, ['A', 'B'], [[[0.3], [0.1]]]), model(2, ['A', 'C'], [[[0.1], [0.3]]])],
			{ ...choices, sort: 'alphabetical' }
		);
		const row = (feature: string) => view.rows.find((r) => r.feature === feature)!;
		expect(view.rows.map((r) => r.feature)).toEqual(['A', 'B', 'C']);
		expect(row('A').rankRange).toBe(1);
		expect(row('B').rankRange).toBeNull();
		expect(row('B').cells[1]).toBeNull();
		expect(row('A').meanShare).toBeCloseTo((0.75 + 0.25) / 2, 12);
	});

	test('CFI-VM-2: skill gate statuses and exclusions', () => {
		const eligible = model(1, ['A'], [[[0.2]]]);
		const legacy = { ...eligible, num: 2, evaluation: withSchemaV1(eligible.evaluation) };
		const missing = {
			...eligible,
			num: 3,
			evaluation: { ...eligible.evaluation, featureImportance: null }
		};
		const nan = model(4, ['A'], [[[0.2]]], Number.NaN);
		const mismatch = {
			...eligible,
			num: 5,
			evaluation: {
				...eligible.evaluation,
				partitions: eligible.evaluation.partitions.concat(eligible.evaluation.partitions)
			}
		};
		const empty = {
			...eligible,
			num: 6,
			evaluation: { ...eligible.evaluation, partitions: [] }
		};
		const below = model(7, ['A'], [[[0.2]]], 1 / 3);
		const view = buildImportanceComparison(
			[eligible, legacy, missing, nan, mismatch, empty, below],
			choices
		);
		expect(view.models.map((m) => m.status)).toEqual([
			'eligible',
			'legacy',
			'unavailable',
			'unavailable',
			'unavailable',
			'unavailable',
			'below-baseline'
		]);
		expect(view.rows).toHaveLength(1);
		expect(view.rows[0]!.cells.map((cell) => cell !== null)).toEqual([
			true,
			false,
			false,
			false,
			false,
			false,
			false
		]);
		expect(view.rows[0]!.rankRange).toBeNull();
		expect(view.models[2]).toMatchObject({ nRepeatsUsed: null, hasPositiveShare: false });
		expect(buildImportanceComparison([legacy, below], choices)).toMatchObject({
			rows: [],
			xDomain: null,
			shownRowCount: 0
		});
	});

	const five = ['f1', 'f2', 'f3', 'f4', 'f5'];
	const ranked = (order: readonly number[]) => [[order.map((value) => [value])]].flat();

	test('CFI-VM-3: disagreement needs a pair within the ROPE and a rank gap', () => {
		// f1 is first for A and B; C (outside the ROPE) ranks it fifth.
		const a = model(1, five, ranked([0.5, 0.4, 0.3, 0.2, 0.1]), 0.9);
		const b = model(2, five, ranked([0.5, 0.4, 0.3, 0.2, 0.1]), 0.9);
		const c = model(3, five, ranked([0.1, 0.2, 0.3, 0.4, 0.5]), 0.7);
		const rowOf = (models: ComparisonModel[], rope = 0.01) =>
			buildImportanceComparison(models, { ...choices, ropeWidth: rope }).rows.find(
				(row) => row.feature === 'f1'
			)!;
		expect(rowOf([a, b, c]).disagreement).toBe(false);
		// B now ranks f1 fourth: a rank gap of three within the ROPE.
		const d = model(2, five, ranked([0.2, 0.3, 0.4, 0.5, 0.1]), 0.9);
		expect(rowOf([a, d, c]).disagreement).toBe(true);
		expect(rowOf([a, d, c], 0.0001).disagreement).toBe(true);
		const far = model(2, five, ranked([0.2, 0.3, 0.4, 0.5, 0.1]), 0.8);
		expect(rowOf([a, far], 0.01).disagreement).toBe(false);
	});

	test('CFI-VM-3: sorts', () => {
		const names = ['b', 'a', 'c'];
		const models = [
			model(1, names, ranked([0.1, 0.1, 0.4])),
			model(2, names, ranked([0.4, 0.1, 0.1]))
		];
		const order = (sort: ImportanceChoices['sort']) =>
			buildImportanceComparison(models, { ...choices, sort }).rows.map((row) => row.feature);
		expect(order('alphabetical')).toEqual(['a', 'b', 'c']);
		// b and c tie on mean share, so code-point order decides; a trails.
		expect(order('average')[0]).toBe('b');
		expect(order('average')).toEqual(['b', 'c', 'a']);
		// b and c each change rank by one between the models; a is stable.
		expect(order('disagreement')).toEqual(['b', 'c', 'a']);
	});

	test('MCR-C08: the comparison Summary cap overrides Show all and preserves full evidence', () => {
		const features = Array.from({ length: TOP_N + 1 }, (_, index) =>
			index.toString().padStart(2, '0')
		);
		const evaluated = model(1, features, [
			features.map((_, index) => (index === TOP_N ? [-0.5] : [0.05]))
		]);
		const expanded = buildImportanceComparison([evaluated], { ...choices, showAll: true });
		const collapsed = buildImportanceComparison([evaluated], {
			...choices,
			showAll: true,
			featureLimit: 5
		});
		expect(collapsed.shownRowCount).toBe(5);
		expect(collapsed.rows).toEqual(expanded.rows);
		expect(collapsed.xDomain![0]).toBe(0);
		expect(expanded.xDomain![0]).toBeLessThan(0);
	});

	test('CFI-VM-3: shownRowCount and the drop axis', () => {
		const many = Array.from(
			{ length: TOP_N + 1 },
			(_, i) => `feature-${String(i).padStart(2, '0')}`
		);
		const wide = holdout(
			1,
			many,
			many.map((_, i) => [i / 100])
		);
		expect(buildImportanceComparison([wide], choices).shownRowCount).toBe(TOP_N);
		expect(buildImportanceComparison([wide], { ...choices, showAll: true }).shownRowCount).toBe(
			TOP_N + 1
		);
		const positive = buildImportanceComparison(
			[holdout(1, ['x', 'y'], [[0.2], [0.4]])],
			choices
		);
		expect(positive.xDomain![0]).toBe(0);
		expect(positive.xDomain![1]).toBeCloseTo(0.44, 12);
		const negative = buildImportanceComparison(
			[holdout(1, ['x', 'y', 'z'], [[0.2], [0.4], [-0.1]])],
			choices
		);
		expect(negative.xDomain![0]).toBeCloseTo(-0.15, 12);
		expect(negative.xDomain![1]).toBeCloseTo(0.45, 12);
		expect(buildImportanceComparison([holdout(1, ['x'], [[0]])], choices).xDomain).toEqual([
			-0.01, 0.01
		]);
		expect(buildImportanceComparison([], choices).xDomain).toBeNull();
	});

	test('CFI-VM-3: the share axis', () => {
		const shared = buildImportanceComparison([holdout(1, ['x', 'y'], [[0.2], [0.4]])], {
			...choices,
			share: true
		});
		expect(shared.xDomain![0]).toBe(0);
		expect(shared.xDomain![1]).toBeCloseTo((0.4 / 0.6) * 1.1, 12);
		const none = buildImportanceComparison([holdout(1, ['x', 'y'], [[-0.2], [0]])], {
			...choices,
			share: true
		});
		expect(none.xDomain).toBeNull();
		// Only the last alphabetical row has a positive share, so the shown rows all read 0.
		const names = Array.from(
			{ length: TOP_N },
			(_, i) => `a-${String(i).padStart(2, '0')}`
		).concat('z');
		const late = holdout(
			1,
			names,
			names.map((name) => [name === 'z' ? 0.3 : 0])
		);
		const hidden = buildImportanceComparison([late], {
			...choices,
			share: true,
			sort: 'alphabetical'
		});
		expect(hidden.xDomain).toEqual([0, 0.1]);
		expect(
			buildImportanceComparison([late], {
				...choices,
				share: true,
				sort: 'alphabetical',
				showAll: true
			}).xDomain![1]
		).toBeCloseTo(1, 12);
	});
});
