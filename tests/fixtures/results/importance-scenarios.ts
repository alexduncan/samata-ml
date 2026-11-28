import type { ComparisonModel } from '../../../src/features/results/comparison-model';
import type {
	StoredEvaluation,
	StoredFeatureImportance
} from '../../../src/types/model-evaluation';
import type { ModelColor } from '../../../src/types/state';
import { importanceBlock, irisCrossValidation } from './evaluations';
import { withSchemaV1 } from './variants';

/** Named situations the importance chart must handle. */
export type ImportanceScenario =
	| 'cross-validation'
	| 'one-shot'
	| 'many-features'
	| 'mixed-status'
	| 'all-below-baseline'
	| 'all-legacy'
	| 'one-no-positive-share'
	| 'no-positive-share'
	| 'negative-and-disagreement'
	| 'long-label'
	| 'all-colours';

const IRIS = ['sepal length', 'sepal width', 'petal length', 'petal width'];

/** Rebuilds a block with the drops of column `u` multiplied by `factors[u]`, in new column order. */
function reshaped(
	block: StoredFeatureImportance,
	order: readonly number[],
	factors: readonly number[],
	names: readonly string[] = order.map((unit) => block.features[unit]!)
): StoredFeatureImportance {
	return {
		...block,
		features: names,
		partitions: block.partitions.map((partition) => ({
			...partition,
			importances: Float64Array.from(
				order.flatMap((unit, position) =>
					Array.from(
						partition.importances.subarray(
							unit * partition.nRepeats,
							(unit + 1) * partition.nRepeats
						),
						(value) => value * factors[position]!
					)
				)
			)
		}))
	};
}

function withBlock(
	num: number,
	modelColor: ModelColor,
	evaluation: StoredEvaluation,
	featureImportance: StoredFeatureImportance | null,
	balancedAccuracy = 0.93
): ComparisonModel {
	return {
		num,
		label: `Model ${num}`,
		modelColor,
		evaluation: {
			...evaluation,
			featureImportance,
			partitions: evaluation.partitions.map((partition) => ({
				...partition,
				test: { ...partition.test, balancedAccuracy },
				baselines: {
					...partition.baselines,
					mostFrequent: { ...partition.baselines.mostFrequent, balancedAccuracy: 1 / 3 }
				}
			}))
		}
	};
}

function holdoutOf(evaluation: StoredEvaluation): StoredEvaluation {
	const partition = evaluation.partitions[0]!;
	return {
		...evaluation,
		protocol: { kind: 'one_shot', testRatio: 0.2, randomState: 42 },
		partitions: [{ ...partition, kind: 'holdout-test', timing: 'holdout-fit' }]
	};
}

/** Builds the selected models for a named scenario. */
export function importanceScenario(name: ImportanceScenario): ComparisonModel[] {
	const base = irisCrossValidation();
	const block = base.featureImportance!;
	const identity = [0, 1, 2, 3];
	/** Every column's mean is at most zero, so the model has no positive share. */
	const nonPositive = [-1, -1, -1, 1];
	switch (name) {
		case 'cross-validation':
			return [
				withBlock(1, 'amber', base, block),
				withBlock(
					2,
					'olive',
					base,
					reshaped(block, [2, 0, 3, 1], [1, 0.8, 0.5, 1.5], block.features)
				),
				withBlock(
					3,
					'neutral',
					base,
					reshaped(block, identity, [0.6, 1.2, 0.9, 1], block.features)
				)
			];
		case 'one-shot': {
			const holdout = holdoutOf(base);
			const single = importanceBlock(IRIS, [5]);
			return [
				withBlock(1, 'sky', holdout, single),
				withBlock(
					2,
					'teal',
					holdout,
					reshaped(single, [3, 2, 1, 0], [1, 1, 1, 1], single.features)
				)
			];
		}
		case 'many-features': {
			const names = Array.from(
				{ length: 18 },
				(_, i) => `feature ${String(i + 1).padStart(2, '0')}`
			);
			const many = importanceBlock(names, [5, 5, 5, 5, 3]);
			return [
				withBlock(1, 'blue', base, many),
				withBlock(
					2,
					'purple',
					base,
					reshaped(
						many,
						[...names.keys()].reverse(),
						names.map(() => 1)
					)
				)
			];
		}
		case 'mixed-status':
			return [
				withBlock(1, 'amber', base, block),
				withBlock(2, 'blue', base, block, 1 / 3),
				{ ...withBlock(3, 'teal', base, block), evaluation: withSchemaV1(base) },
				withBlock(4, 'red', base, null)
			];
		case 'all-below-baseline':
			return [
				withBlock(1, 'amber', base, block, 1 / 3),
				withBlock(2, 'blue', base, block, 1 / 3)
			];
		case 'all-legacy':
			return [
				{ ...withBlock(1, 'amber', base, block), evaluation: withSchemaV1(base) },
				withBlock(2, 'blue', base, null)
			];
		case 'one-no-positive-share':
			return [
				withBlock(1, 'amber', base, block),
				withBlock(2, 'blue', base, reshaped(block, identity, nonPositive, block.features))
			];
		case 'no-positive-share':
			return [
				withBlock(1, 'amber', base, reshaped(block, identity, nonPositive, block.features)),
				withBlock(2, 'blue', base, reshaped(block, identity, nonPositive, block.features))
			];
		case 'negative-and-disagreement':
			return [
				withBlock(1, 'amber', base, block),
				withBlock(
					2,
					'blue',
					base,
					reshaped(block, [3, 2, 1, 0], [1, 1, 1, 1], block.features),
					0.931
				)
			];
		case 'long-label': {
			const longName =
				'a very long column name that keeps going well past what any axis could possibly hold';
			const long = importanceBlock([longName, ...IRIS.slice(1)], [5, 5, 5, 5, 3]);
			return [
				withBlock(1, 'amber', base, long),
				withBlock(
					2,
					'blue',
					base,
					reshaped(long, [3, 2, 1, 0], [1, 1, 1, 1], long.features),
					0.931
				)
			];
		}
		default:
			return (
				[
					'amber',
					'blue',
					'teal',
					'purple',
					'red',
					'green',
					'pink',
					'sky',
					'olive',
					'neutral'
				] as const
			).map((color, index) =>
				withBlock(
					index + 1,
					color,
					base,
					reshaped(block, identity, [1 + index * 0.05, 1, 1, 1], block.features)
				)
			);
	}
}
