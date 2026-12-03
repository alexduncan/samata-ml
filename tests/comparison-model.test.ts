import { describe, expect, test } from 'bun:test';
import {
	agreementCounts,
	classErrorRows,
	comparisonBaselines,
	comparisonConfusionView,
	comparisonTableRow,
	confusionDelta,
	groupComparisons,
	savedAgreementCounts,
	savedComparisonOperations,
	type ComparisonModel
} from '../src/features/results/comparison-model';
import { breastCancerOneShot, irisCrossValidation } from './fixtures/results/evaluations';
import { comparisonFixtures } from './fixtures/results/comparison';

describe('saved comparison operations', () => {
	const owner = { datasetId: 'iris', target: 'species', epoch: 1 };
	const saved = (model: ComparisonModel) => ({
		...model,
		identity: {
			datasetId: owner.datasetId,
			target: owner.target,
			modelNum: model.num,
			modelCreatedAt: model.num,
			configurationKey: 'configuration',
			runId: `run-${model.num}`
		}
	});

	test('MCR-02: gates individual and joint operations independently across a mixed selection', () => {
		const fixture = comparisonFixtures();
		const [a, b] = fixture.iris.map(saved);
		const holdout = saved(fixture.oneShot);
		const operations = savedComparisonOperations(owner, [a!, b!, holdout], [b!, a!], 3);
		expect(operations).toMatchObject({
			mixedEvaluation: 'different-protocol',
			overview: {
				reason: null,
				bestValue: 'different-protocol',
				rocAucBestValue: 'different-protocol'
			},
			foldScores: { models: [a!, b!], reason: null },
			classErrors: { models: [a!, b!, holdout], reason: null },
			pairwise: null,
			practicalEquivalence: null,
			instanceAgreement: 'different-held-out-rows',
			featureImportance: { reason: null }
		});
		const mixedPair = savedComparisonOperations(owner, [a!, b!, holdout], [holdout, a!], 3);
		expect(mixedPair.pairwise).toBe('different-held-out-rows');
		expect(mixedPair.practicalEquivalence).toBe('cross-validation-required');
		const differentFolds = savedComparisonOperations(
			owner,
			[a!, b!],
			[a!, saved(fixture.differentSeed)],
			2
		);
		expect(differentFolds.practicalEquivalence).toBe('different-partitions');
		expect(differentFolds.overview.bestValue).toBeNull();
		expect(savedComparisonOperations(owner, [a!, b!], [a!, b!], 3).overview.bestValue).toBe(
			'incomplete-selection'
		);
	});

	test('MCR-02: instance agreement uses shared labelled rows even when fold assignments differ', () => {
		const fixture = comparisonFixtures();
		const a = saved(fixture.iris[0]!);
		const b = saved(fixture.differentSeed);
		const partitionIndex = b.evaluation.outputs.partitionIndex.slice();
		[partitionIndex[0], partitionIndex[1]] = [partitionIndex[1]!, partitionIndex[0]!];
		const differentFolds = {
			...b,
			evaluation: { ...b.evaluation, outputs: { ...b.evaluation.outputs, partitionIndex } }
		};
		const pair = [a, differentFolds] as const;
		expect(savedComparisonOperations(owner, pair, pair, 2)).toMatchObject({
			instanceAgreement: null,
			pairwise: 'different-partitions',
			practicalEquivalence: 'different-partitions'
		});
		expect(savedAgreementCounts(owner, pair)).toEqual(agreementCounts([a, fixture.iris[1]!]));
	});

	test('MCR-02: guards cohort score provenance, class identity and unavailable observations', () => {
		const [a, b] = comparisonFixtures().binary.map(saved);
		const pair = [a!, b!] as const;
		const operations = savedComparisonOperations(owner, pair, pair, 2);
		expect(operations.overview.rocAucBestValue).toBeNull();
		expect(operations.foldScores.reason).toBe('cross-validation-required');
		const otherScore = saved({
			...b!,
			evaluation: {
				...b!.evaluation,
				outputs: { ...b!.evaluation.outputs, rankingScoreSource: 'decision-function' }
			}
		});
		expect(
			savedComparisonOperations(owner, [a!, otherScore], [a!, otherScore], 2).overview
				.rocAucBestValue
		).toBe('different-score-sources');
		const unknownScore = saved({
			...b!,
			evaluation: {
				...b!.evaluation,
				outputs: { ...b!.evaluation.outputs, rankingScoreSource: null }
			}
		});
		expect(
			savedComparisonOperations(owner, [a!, unknownScore], null, 2).overview.rocAucBestValue
		).toBe('score-source-unknown');
		const otherClass = saved({
			...b!,
			evaluation: { ...b!.evaluation, classLabels: ['other', 'class'] }
		});
		expect(
			savedComparisonOperations(owner, [a!, otherClass], [a!, otherClass], 2).pairwise
		).toBe('different-class-axis');
		const obsolete = { ...b!, identity: { ...b!.identity, target: 'obsolete' } };
		const stale = savedComparisonOperations(owner, [a!, obsolete], [a!, obsolete], 2);
		expect(stale.instanceAgreement).toBe('different-context');
		expect(stale.practicalEquivalence).toBe('different-context');
		expect(stale.classErrors.models).toEqual([a!]);
		expect(savedComparisonOperations(owner, [], null, 0)).toMatchObject({
			overview: { reason: 'needs-usable-model', bestValue: 'needs-two-models' },
			featureImportance: { reason: 'no-eligible-importance' },
			pairwise: 'needs-two-models',
			instanceAgreement: 'needs-two-models'
		});
	});
});

describe('comparison projections', () => {
	test('CHT-MODEL-2: projects identity and stored confusion counts', () => {
		const models = comparisonFixtures().iris;
		const model = models[0]!;
		expect(comparisonTableRow(model)).toMatchObject({
			num: model.num,
			modelColor: model.modelColor
		});
		const rows = classErrorRows(models);
		for (const row of rows) {
			const result = row.models[0]!;
			const report = model.evaluation.pooled.test;
			expect(result.modelColor).toBe(model.modelColor);
			expect(result.support).toBe(report.support[row.classIndex] ?? null);
			expect(result.errorCount).toBe(
				report.support[row.classIndex]! -
					report.confusionMatrix[row.classIndex * rows.length + row.classIndex]!
			);
		}
	});
	test('WML-P5-MODEL-1: groups compatible models and rejects a mismatching axis', () => {
		const fixture = comparisonFixtures();
		expect(
			groupComparisons([...fixture.iris, fixture.oneShot, fixture.differentSeed]).map(
				(group) => group.models.length
			)
		).toEqual([3, 1, 1]);
		const evaluation = irisCrossValidation();
		const first = { num: 1, label: 'One', modelColor: 'blue' as const, evaluation };
		const second = { num: 2, label: 'Two', modelColor: 'blue' as const, evaluation };
		const single = {
			num: 3,
			label: 'Three',
			modelColor: 'blue' as const,
			evaluation: { ...evaluation, partitionFingerprint: 'b'.repeat(64) }
		};
		expect(
			groupComparisons([single, second, first]).map((group) => [
				group.models.length,
				group.reason
			])
		).toEqual([
			[2, null],
			[1, 'single-model']
		]);
		const bad = { ...second, evaluation: { ...evaluation, classLabels: ['different'] } };
		expect(groupComparisons([first, bad])[0]?.reason).toBe('inconsistent');
	});

	test('WML-P5-MODEL-2: preserves pooled values and derives binary counts', () => {
		const evaluation = breastCancerOneShot();
		const row = comparisonTableRow({
			num: 1,
			label: 'One',
			modelColor: 'blue' as const,
			evaluation
		});
		expect(row.metrics.balancedAccuracy?.value).toBe(evaluation.pooled.test.balancedAccuracy);
		expect(row.metrics.falsePositives?.value).toBe(3);
		expect(row.metrics.falseNegatives?.value).toBe(4);
		expect(row.metrics.errors?.value).toBe(7);
		expect(row.metrics.sd?.value).toBeNull();
	});

	test('WML-P5-MODEL-2: baseline disagreement is detected independently', () => {
		const evaluation = irisCrossValidation();
		const first = { num: 1, label: 'One', modelColor: 'blue' as const, evaluation };
		const second = {
			num: 2,
			label: 'Two',
			modelColor: 'blue' as const,
			evaluation: {
				...evaluation,
				pooled: {
					...evaluation.pooled,
					baselines: {
						...evaluation.pooled.baselines,
						mostFrequent: {
							...evaluation.pooled.baselines.mostFrequent,
							accuracy: 0.123
						}
					}
				}
			}
		};
		const result = comparisonBaselines([second, first]);
		expect(result.mismatched).toEqual(['mostFrequent']);
		expect(result.rows.map((row) => row.id)).toEqual(['stratified']);
	});

	test('WML-P5-MODEL-2: fold spread and gap use aligned partition values', () => {
		const evaluation = irisCrossValidation();
		const row = comparisonTableRow({
			num: 1,
			label: 'One',
			modelColor: 'blue' as const,
			evaluation
		});
		const gap =
			evaluation.partitions.reduce(
				(total, part) => total + part.train.balancedAccuracy - part.test.balancedAccuracy,
				0
			) / 5;
		expect(row.metrics.gap?.value).toBeCloseTo(gap, 12);
		expect(row.metrics.sd?.value).toBeGreaterThan(0);
		expect(row.metrics.iqr?.value).toBeGreaterThanOrEqual(0);
		expect(row.metrics.falsePositives).toBeUndefined();
	});

	test('WML-P5-MODEL-3: counts agreement and differences on validated axes', () => {
		const evaluation = breastCancerOneShot();
		const first = { num: 1, label: 'One', modelColor: 'blue' as const, evaluation };
		const predictions = evaluation.outputs.predictedIndex.slice();
		predictions[0] = 1;
		const matrix = Uint32Array.of(67, 4, 5, 38);
		const second = {
			num: 2,
			label: 'Two',
			modelColor: 'blue' as const,
			evaluation: {
				...evaluation,
				outputs: { ...evaluation.outputs, predictedIndex: predictions },
				pooled: {
					...evaluation.pooled,
					test: { ...evaluation.pooled.test, confusionMatrix: matrix }
				}
			}
		};
		expect(agreementCounts([first, second])).toEqual([0, 1, 113]);
		expect(confusionDelta(first, second)).toEqual([1, -1, -1, 1]);
		expect(comparisonConfusionView(first, second, null)?.largest).toEqual({
			trueIndex: 0,
			predictedIndex: 1,
			count: -1
		});
		expect(comparisonBaselines([first, second]).rows).toHaveLength(2);
		const bad = {
			...second,
			evaluation: {
				...second.evaluation,
				outputs: { ...second.evaluation.outputs, sourceRowIndex: Uint32Array.of(999) }
			}
		};
		expect(confusionDelta(first, bad)).toBeNull();
		const wrongPartition = {
			...second,
			evaluation: {
				...second.evaluation,
				outputs: { ...second.evaluation.outputs, partitionIndex: Uint16Array.of(2) }
			}
		};
		const wrongClass = {
			...second,
			evaluation: { ...second.evaluation, positiveClassIndex: 0 }
		};
		expect(groupComparisons([first, wrongPartition])[0]?.reason).toBe('inconsistent');
		expect(groupComparisons([first, wrongClass])[0]?.reason).toBe('inconsistent');
	});
});
