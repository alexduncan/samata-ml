import type { MetricUnavailableReason, StoredClassLabel } from '../../types/model-evaluation';
import type { ComparisonColumn, ModelColor } from '../../types/state';
import type { RopeView } from './analysis-protocol';
import type { ClassErrorRowView } from './app-class-error-bars';
import type {
	ComparisonMetricCell,
	ComparisonMetricRow,
	ComparisonMetricTableData,
	ComparisonTableColumn,
	ComparisonTableGroup
} from './app-comparison-metric-table';
import { roundRopeFrequencies } from './app-rope-bar';
import { classErrorRows, comparisonTableRow, type ComparisonModel } from './comparison-model';
import type { ImportanceCell, ImportanceComparisonView } from './importance-comparison-view-model';
import {
	createResultsFormatters,
	type FoldSeries,
	type NumberFormatter
} from './results-view-model';

/** Localised labels and units for the saved-run comparison evidence tables. */
export interface ComparisonEvidenceLabels {
	measure: string;
	modelScores: string;
	evaluationMethod: string;
	oneShotTestSplit: string;
	cvPooledHeldOut: string;
	oneShotBasis: string;
	cvBasis: string;
	classificationPerformance: string;
	rankingPerformance: string;
	probabilityQuality: string;
	classificationCounts: string;
	generalisationStability: string;
	balancedAccuracy: string;
	macroF1: string;
	accuracy: string;
	mcc: string;
	rocAuc: string;
	averagePrecision: string;
	logLoss: string;
	brier: string;
	ece: string;
	errors: string;
	falsePositives: string;
	falseNegatives: string;
	gap: string;
	sd: string;
	iqr: string;
	bestValue: string;
	notApplicable: string;
	unavailable: string;
	noFolds: string;
	noHeldOutRows: string;
	foldTable: string;
	foldHeading: string;
	foldSummary: string;
	mean: string;
	standardDeviation: string;
	durations: string;
	fitDuration: string;
	cvDuration: string;
	partitionDuration: string;
	classTable: string;
	class: string;
	errorRate: string;
	errorCountHeading: string;
	heldOutSupport: string;
	importanceTableCaption: string;
	importanceStatistic: string;
	importanceRank: string;
	importanceDrop: string;
	importanceShareColumn: string;
	importanceVariationColumn: string;
	importanceShuffleNoiseColumn: string;
	importanceHurt: string;
	importanceNote: string;
	importanceNotUsed: string;
	importanceNoShareCell: string;
	importanceNoEffectNote: string;
	importanceDisagreementNote: string;
	importanceNegative: string;
	importanceConsistent: string;
	outcome: string;
	probability: string;
	frequencyHeading: string;
	equivalent: string;
	equivalenceTable: string;
	agreementTable: string;
	correctModels: string;
	rowCount: string;
	shareHeading: string;
	noUnits: string;
	shortPercentagePoints: string;
	reasons: Readonly<Record<MetricUnavailableReason, string>>;
	featureCount: (n: number) => string;
	partition: (n: number) => string;
	modelHigher: (model: ComparisonModel) => string;
	inHundred: (n: number) => string;
	importanceHurtIn: (positive: number, folds: number) => string;
	percentagePoints: (value: string, count: number) => string;
	rowUnit: (value: string, count: number) => string;
	titledValue: (label: string, value: string) => string;
}

type MetricUnit = 'percent' | 'decimal' | 'count' | 'rank' | 'seconds' | 'points' | 'signedPoints';

type UnavailableModel = {
	num: number;
	label: string;
	color: ModelColor;
	unavailableReason: string;
};

function modelColumn(num: number, label: string, color: ModelColor): ComparisonTableColumn {
	return { id: `model:${num}`, label, swatch: { num, color } };
}

function group(
	id: string,
	heading: string | null,
	rows: readonly ComparisonMetricRow[]
): ComparisonTableGroup {
	return { id, heading, rows };
}

/** Projects individual class scores on a shared display axis, retaining saved label order. */
export function projectComparisonClassErrors(
	models: readonly ComparisonModel[]
): ClassErrorRowView[] {
	const byLabel = new Map<
		StoredClassLabel,
		{ label: string; models: ClassErrorRowView['models'][number][] }
	>();
	for (const model of models) {
		for (const row of classErrorRows([model])) {
			const key = model.evaluation.classLabels[row.classIndex]!;
			const existing = byLabel.get(key);
			if (existing) existing.models.push(...row.models);
			else byLabel.set(key, { label: row.label, models: [...row.models] });
		}
	}
	return Array.from(byLabel.values(), ({ label, models: scored }, classIndex) => ({
		classIndex,
		label,
		models: models.map(
			({ num, label, modelColor }) =>
				scored.find((entry) => entry.num === num) ?? {
					num,
					label,
					modelColor,
					errorRate: null,
					errorCount: null,
					support: null
				}
		)
	}));
}

/** Formats saved results for the comparison's grouped native evidence tables. */
export function createComparisonEvidence(
	format: NumberFormatter,
	labels: ComparisonEvidenceLabels
) {
	const rounded = createResultsFormatters(format);
	const fullPrecision = { maximumSignificantDigits: 21 };

	function numeric(
		value: number | null | undefined,
		unit: MetricUnit,
		reason = labels.notApplicable
	): ComparisonMetricCell {
		if (value == null || !Number.isFinite(value)) return { text: reason, kind: 'unavailable' };
		const text = rounded[unit === 'rank' ? 'count' : unit](value);
		switch (unit) {
			case 'points':
			case 'signedPoints': {
				const points = value * 100;
				const exact = format.number(points, {
					...fullPrecision,
					signDisplay: unit === 'signedPoints' ? 'exceptZero' : 'auto'
				});
				return {
					text: `${text} ${labels.shortPercentagePoints}`,
					kind: 'number',
					exactText: labels.percentagePoints(exact, Math.abs(points))
				};
			}
			case 'percent':
				return {
					text,
					kind: 'number',
					exactText: format.number(value, { ...fullPrecision, style: 'percent' })
				};
			case 'seconds':
				return {
					text,
					kind: 'number',
					exactText: format.number(value / 1_000, {
						...fullPrecision,
						style: 'unit',
						unit: 'second',
						unitDisplay: 'long'
					})
				};
			case 'count':
				return {
					text,
					kind: 'number',
					exactText: labels.rowUnit(format.number(value, fullPrecision), value)
				};
			case 'rank':
			case 'decimal':
				return {
					text,
					kind: 'number',
					exactText: `${format.number(value, fullPrecision)} ${labels.noUnits}`
				};
		}
	}

	function row(
		id: string,
		label: string,
		columns: readonly ComparisonTableColumn[],
		getCell: (column: ComparisonTableColumn) => ComparisonMetricCell,
		metricName?: (column: ComparisonTableColumn) => string
	): ComparisonMetricRow {
		return {
			id,
			label,
			cells: Object.fromEntries(
				columns.map((column) => {
					const cell = getCell(column);
					return [
						column.id,
						cell.exactText
							? {
									...cell,
									exactText: labels.titledValue(
										metricName?.(column) ?? label,
										cell.exactText
									)
								}
							: cell
					];
				})
			)
		};
	}

	function overview(
		models: readonly ComparisonModel[],
		expanded: boolean,
		bestValueEligible: boolean,
		rocAucEligible: boolean,
		unavailable: readonly UnavailableModel[] = []
	): ComparisonMetricTableData {
		const columns = [
			...models.map((model) => {
				const featureCount = model.evaluation.featureImportance?.features.length;
				return {
					...modelColumn(model.num, model.label, model.modelColor),
					featureCountLabel:
						featureCount === undefined ? undefined : labels.featureCount(featureCount)
				};
			}),
			...unavailable.map(({ num, label, color }) => modelColumn(num, label, color))
		].sort((a, b) => a.swatch!.num - b.swatch!.num);
		const reported = new Map(
			models.map((model) => [model.num, comparisonTableRow(model).metrics])
		);
		const availableByNumber = new Map(models.map((model) => [model.num, model]));
		const missingReasons = new Map(
			unavailable.map((model) => [model.num, model.unavailableReason])
		);

		function measure(
			id: ComparisonColumn,
			label: string,
			unit: 'percent' | 'decimal' | 'count' | 'points' | 'signedPoints',
			markEligible = false
		): ComparisonMetricRow {
			const values = models.map(({ num }) => reported.get(num)?.[id]?.value);
			const comparable =
				bestValueEligible &&
				markEligible &&
				!unavailable.length &&
				values.length > 1 &&
				values.every(
					(value): value is number => typeof value === 'number' && Number.isFinite(value)
				);
			const highest = comparable ? Math.max(...values) : null;
			const unique =
				highest !== null &&
				values.filter((value) => rounded[unit](value!) === rounded[unit](highest))
					.length === 1;
			return row(id, label, columns, ({ swatch }) => {
				const num = swatch!.num;
				const model = availableByNumber.get(num);
				if (!model)
					return {
						text: missingReasons.get(num) || labels.unavailable,
						kind: 'unavailable'
					};
				if ((id === 'sd' || id === 'iqr') && model.evaluation.protocol.kind === 'one_shot')
					return { text: labels.noFolds, kind: 'unavailable' };
				const metric = reported.get(num)?.[id];
				const reason =
					metric?.unavailableReason && labels.reasons[metric.unavailableReason];
				const cell = numeric(metric?.value, unit, reason || labels.notApplicable);
				return unique && metric?.value === highest
					? { ...cell, mark: labels.bestValue }
					: cell;
			});
		}

		const headline = [
			measure('balancedAccuracy', labels.balancedAccuracy, 'percent', true),
			measure('macroF1', labels.macroF1, 'percent', true)
		];
		const groups = [
			group('evaluation', null, [
				row('evaluation-method', labels.evaluationMethod, columns, ({ swatch }) => {
					const num = swatch!.num;
					const model = availableByNumber.get(num);
					if (!model)
						return {
							text: missingReasons.get(num) ?? labels.unavailable,
							kind: 'unavailable'
						};
					return {
						text:
							model.evaluation.protocol.kind === 'one_shot'
								? labels.oneShotTestSplit
								: labels.cvPooledHeldOut,
						kind: 'text'
					};
				})
			]),
			group(
				'classification',
				labels.classificationPerformance,
				expanded
					? [
							...headline,
							measure('accuracy', labels.accuracy, 'percent', true),
							measure('mcc', labels.mcc, 'decimal', true)
						]
					: headline
			)
		];
		if (expanded) {
			const binary = models.some((model) => model.evaluation.positiveClassIndex !== null);
			groups.push(
				group('ranking', labels.rankingPerformance, [
					measure('rocAuc', labels.rocAuc, 'percent', rocAucEligible),
					measure('averagePrecision', labels.averagePrecision, 'percent', true)
				]),
				group('probability', labels.probabilityQuality, [
					measure('logLoss', labels.logLoss, 'decimal'),
					measure('brier', labels.brier, 'decimal'),
					measure('ece', labels.ece, 'percent')
				]),
				group('counts', labels.classificationCounts, [
					measure('errors', labels.errors, 'count'),
					...(binary
						? [
								measure('falsePositives', labels.falsePositives, 'count'),
								measure('falseNegatives', labels.falseNegatives, 'count')
							]
						: [])
				]),
				group('stability', labels.generalisationStability, [
					measure('gap', labels.gap, 'signedPoints'),
					measure('sd', labels.sd, 'points'),
					measure('iqr', labels.iqr, 'points')
				])
			);
		}
		return { columns, groups, caption: labels.modelScores, rowHeading: labels.measure };
	}

	function folds(
		models: readonly ComparisonModel[],
		series: readonly FoldSeries[]
	): ComparisonMetricTableData {
		const columns = models.map(({ num, label, modelColor }) =>
			modelColumn(num, label, modelColor)
		);
		const byNumber = new Map(models.map((model) => [model.num, model]));
		const chartSeries = new Map(series.map((item) => [item.id, item]));
		const partitions = new Map(
			models.map(({ num, evaluation }) => [
				num,
				evaluation.partitions.toSorted((a, b) => a.index - b.index)
			])
		);
		const longest = Math.max(0, ...series.map((item) => item.values.length));
		const foldRows = (timing: boolean) =>
			Array.from({ length: longest }, (_, index) => {
				const label = labels.partition(index + 1);
				return row(
					`fold-${index}`,
					label,
					columns,
					({ id, swatch }) => {
						const item = chartSeries.get(id);
						if (!item) return numeric(null, 'percent', labels.noFolds);
						const partition = partitions.get(swatch!.num)?.[index];
						return timing
							? numeric(partition?.durationMs, 'seconds', labels.unavailable)
							: numeric(item.values[index]?.score, 'percent', labels.unavailable);
					},
					() =>
						labels.titledValue(
							timing ? labels.partitionDuration : labels.balancedAccuracy,
							label
						)
				);
			});
		const totals = new Map(
			models.map((model) => [model.num, comparisonTableRow(model).metrics.fitDuration?.value])
		);
		const aggregate = (
			id: string,
			label: string,
			kind: ComparisonModel['evaluation']['protocol']['kind']
		) =>
			row(id, label, columns, ({ swatch }) => {
				const num = swatch!.num;
				return numeric(
					byNumber.get(num)!.evaluation.protocol.kind === kind ? totals.get(num) : null,
					'seconds'
				);
			});
		const durations = group('duration', labels.durations, [
			aggregate('one-shot-fit', labels.fitDuration, 'one_shot'),
			aggregate('cv-total', labels.cvDuration, 'cross_validation')
		]);
		const groups =
			longest > 0
				? [
						group('folds', labels.balancedAccuracy, foldRows(false)),
						group('fold-summary', labels.foldSummary, [
							row('mean', labels.mean, columns, ({ id }) =>
								numeric(chartSeries.get(id)?.mean, 'percent', labels.noFolds)
							),
							row('sd', labels.standardDeviation, columns, ({ id }) =>
								numeric(chartSeries.get(id)?.sd, 'points', labels.noFolds)
							)
						]),
						durations,
						group('partition-timing', labels.partitionDuration, foldRows(true))
					]
				: [durations];
		return { columns, groups, caption: labels.foldTable, rowHeading: labels.foldHeading };
	}

	function classErrors(
		models: readonly ComparisonModel[],
		rows: readonly ClassErrorRowView[],
		mixed: boolean
	): ComparisonMetricTableData {
		const columns = models.map(({ num, label, modelColor, evaluation }) =>
			modelColumn(
				num,
				mixed
					? `${label} · ${evaluation.protocol.kind === 'one_shot' ? labels.oneShotBasis : labels.cvBasis}`
					: label,
				modelColor
			)
		);
		const measures = [
			{ id: 'errorRate', label: labels.errorRate, unit: 'percent' },
			{ id: 'errorCount', label: labels.errorCountHeading, unit: 'count' },
			{ id: 'support', label: labels.heldOutSupport, unit: 'count' }
		] as const;
		const groups = measures.map(({ id, label, unit }) =>
			group(
				id,
				label,
				rows.map((item) =>
					row(
						String(item.classIndex),
						item.label,
						columns,
						({ swatch }) =>
							numeric(
								item.models.find(({ num }) => num === swatch!.num)?.[id],
								unit,
								labels.noHeldOutRows
							),
						() => labels.titledValue(label, item.label)
					)
				)
			)
		);
		return { columns, groups, caption: labels.classTable, rowHeading: labels.class };
	}

	function importance(
		view: ImportanceComparisonView,
		share: boolean,
		caption = labels.importanceTableCaption
	): ComparisonMetricTableData {
		const columns = view.models
			.filter(({ status }) => status === 'eligible')
			.map(({ num, label, modelColor }) => modelColumn(num, label, modelColor));
		const modelIndex = new Map(view.models.map(({ num }, index) => [num, index]));
		const singleHoldout = view.evaluatedOn === 'single-holdout';
		const groups = view.rows.map((feature) => {
			const metric = (
				id: string,
				label: string,
				build: (cell: ImportanceCell) => ComparisonMetricCell
			) =>
				row(id, label, columns, ({ swatch }) => {
					const cell = feature.cells[modelIndex.get(swatch!.num)!];
					return cell
						? build(cell)
						: { text: labels.importanceNotUsed, kind: 'unavailable' };
				});
			return group(feature.feature, feature.feature, [
				metric('rank', labels.importanceRank, (cell) =>
					numeric(cell.rank, 'rank', labels.unavailable)
				),
				metric('drop', labels.importanceDrop, (cell) =>
					numeric(cell.meanImportance, 'signedPoints')
				),
				...(share
					? [
							metric('share', labels.importanceShareColumn, (cell) =>
								numeric(cell.share, 'percent', labels.importanceNoShareCell)
							)
						]
					: []),
				singleHoldout
					? metric('variation', labels.importanceShuffleNoiseColumn, (cell) =>
							numeric(cell.monteCarloSe, 'points')
						)
					: metric('variation', labels.importanceVariationColumn, (cell) =>
							numeric(cell.sdAcrossFolds, 'points', labels.unavailable)
						),
				metric('hurt', labels.importanceHurt, (cell) => ({
					text: labels.importanceHurtIn(cell.positiveFolds, cell.folds),
					kind: 'note'
				})),
				metric('signal', labels.importanceNote, (cell) => ({
					text:
						cell.signal === 'negative'
							? labels.importanceNegative
							: cell.signal === 'unclear'
								? labels.importanceNoEffectNote
								: feature.disagreement
									? labels.importanceDisagreementNote
									: labels.importanceConsistent,
					kind: 'note'
				}))
			]);
		});
		return { columns, groups, caption, rowHeading: labels.importanceStatistic };
	}

	function equivalence(
		result: RopeView,
		a: ComparisonModel,
		b: ComparisonModel
	): ComparisonMetricTableData {
		const columns = [
			{ id: 'probability', label: labels.probability },
			{ id: 'frequency', label: labels.frequencyHeading }
		];
		const frequencies = roundRopeFrequencies(result);
		const outcomes = [
			{ id: 'higher', text: labels.modelHigher(a), value: result.probabilityHigher },
			{ id: 'equivalent', text: labels.equivalent, value: result.probabilityEquivalent },
			{ id: 'lower', text: labels.modelHigher(b), value: result.probabilityLower }
		];
		const rows = outcomes.map(({ id, text, value }, i) =>
			row(
				id,
				text,
				columns,
				(column) => {
					const frequency = frequencies[i]!;
					if (column.id === 'frequency')
						return {
							kind: 'number',
							text: labels.inHundred(frequency),
							exactText: labels.inHundred(frequency)
						};
					return { ...numeric(value, 'percent'), text: rounded.percent(frequency / 100) };
				},
				(column) => labels.titledValue(column.label, text)
			)
		);
		return {
			columns,
			groups: [group('outcomes', null, rows)],
			caption: labels.equivalenceTable,
			rowHeading: labels.outcome
		};
	}

	function agreement(counts: readonly number[]) {
		const total = counts.reduce((sum, count) => sum + count, 0);
		const columns = [
			{ id: 'count', label: labels.rowCount },
			{ id: 'share', label: labels.shareHeading }
		];
		const share = (count: number) =>
			numeric(total > 0 ? count / total : null, 'percent', labels.noHeldOutRows);
		const rows = counts.map((count, i) =>
			row(
				String(i),
				rounded.count(i),
				columns,
				({ id }) => (id === 'count' ? numeric(count, 'count') : share(count)),
				(column) => labels.titledValue(column.label, rounded.count(i))
			)
		);
		return {
			table: {
				columns,
				groups: [group('buckets', null, rows)],
				caption: labels.agreementTable,
				rowHeading: labels.correctModels
			},
			share: total > 0 ? share(counts.at(-1)!).text : null
		};
	}

	return { overview, folds, classErrors, importance, equivalence, agreement };
}
