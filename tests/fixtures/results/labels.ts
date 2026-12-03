import type { ReliabilityDiagramLabels } from '../../../src/features/results/app-reliability-diagram';
import type { ThresholdExplorerLabels } from '../../../src/features/results/app-threshold-explorer';
import type { ClasseeStripsLabels } from '../../../src/features/results/app-classee-strips';
import type { ConfusionFlowchartLabels } from '../../../src/features/results/app-confusion-flowchart';
import type { ChartCaption } from '../../../src/features/results/results-view-model';
import type { ClassMetricsTableLabels } from '../../../src/features/results/app-class-metrics-table';
import type { ConfusionMatrixLabels } from '../../../src/features/results/app-confusion-matrix';
import type { ImportanceComparisonLabels } from '../../../src/features/results/app-importance-comparison';
import type { FoldStripLabels } from '../../../src/features/results/app-fold-strip';
import type { ResultsSummaryLabels } from '../../../src/features/results/app-results-summary';

/*
 * English label sets for stories and browser tests. The connected results view owns the real
 * i18n messages; presentational elements only ever receive text through `labels`.
 */

/** English labels for `app-results-summary`. */
export const englishSummaryLabels: ResultsSummaryLabels = {
	runLine: (view) =>
		`${view.modelName} on ${view.datasetName}, predicting ${view.target}. ` +
		(view.protocol === 'one_shot'
			? 'One test split'
			: `${view.partitions}-fold cross-validation`) +
		`, ${view.rows} held-out rows scored.`,
	timeLine: (view) =>
		view.protocol === 'one_shot'
			? `Fit time: ${view.time}`
			: `Total fit and scoring time across folds: ${view.time}`,
	balancedAccuracy: 'Balanced accuracy on held-out rows',
	balancedAccuracyValue: (view) =>
		view.spread ? `${view.balancedAccuracy} ± ${view.spread.sd} points` : view.balancedAccuracy,
	spreadLine: (view) =>
		view.spread
			? `Standard deviation ${view.spread.sd} points; interquartile range ${view.spread.iqr} points across ${view.partitions} folds.`
			: 'One test split: no spread is available. Cross-Validation shows how scores vary across folds.',
	accuracy: 'Accuracy',
	baselineLine: (view) =>
		`Always predicting the most frequent class scores ${view.baselineAccuracy}; the difference is ${view.accuracyDelta} percentage points.`,
	macroF1: 'Macro-F1',
	moreMetrics: 'More metrics',
	metricNames: {
		macroF1: 'Macro-F1',
		mcc: 'Matthews correlation coefficient (MCC)',
		rocAuc: 'ROC-AUC',
		averagePrecision: 'Average precision',
		logLoss: 'Log loss',
		brier: 'Brier score',
		ece: 'Expected calibration error (ECE)'
	},
	reasons: {
		'not-requested': 'Not requested for this run.',
		'probabilities-unavailable':
			'Unavailable because this model was trained without probability estimates.',
		'unseen-validation-labels': 'Unavailable because held-out rows contain unseen classes.',
		'undefined-for-validation-classes':
			'Unavailable because the held-out rows do not contain every class.',
		'all-targets-zero': 'Unavailable because every target is zero.',
		'negative-targets': 'Unavailable because a target is negative.',
		'not-applicable': 'Not applicable to this model.',
		'insufficient-degrees-of-freedom': 'Unavailable because there are too few rows.',
		'single-class': 'Unavailable because the held-out rows contain one class.'
	},
	gapTitle: 'Large gap between training and held-out scores.',
	gapText: (gap) =>
		`The model scored ${gap.fitted} on the rows it learned from but ${gap.heldOut} on held-out rows, ${gap.points} percentage points lower.`
};

/** English labels for `app-fold-strip`. */
export const englishFoldStripLabels: FoldStripLabels = {
	showTable: 'Show data table',
	tableCaption: 'Held-out balanced accuracy by partition',
	series: 'Series',
	partition: (index) => `Partition ${index}`,
	score: 'Balanced accuracy',
	time: 'Fit and scoring time',
	mean: 'Mean',
	standardDeviation: 'Standard deviation',
	xAxis: 'Balanced accuracy (%, higher is better)',
	intervalNote: 'Mean ± 1 SD',
	clampedNote: (mean, sd) => `Mean ${mean} ± ${sd} extends beyond the score range.`,
	description: (series, baselines) =>
		[...series.map((row) => row.label), ...baselines.map((row) => row.label)].join(', '),
	legendLabel: 'Models',
	baselineColumn: 'Baseline'
};

/** English labels for `app-class-metrics-table`. */
export const englishClassMetricsLabels: ClassMetricsTableLabels = {
	caption: 'Precision, recall and F1 for each class on held-out rows',
	class: 'Class',
	support: 'Held-out rows',
	precision: 'Precision',
	recall: 'Recall',
	f1: 'F1'
};

/** English labels for `app-confusion-matrix`. */
export const englishConfusionMatrixLabels: ConfusionMatrixLabels = {
	caption: (view) =>
		`Confusion matrix, ${view.rows.length} of ${view.classCount} true classes, ${
			view.scope === 'test' ? 'test rows only' : 'held-out rows'
		}`,
	trueClass: 'True class',
	predictedClass: 'Predicted class',
	support: 'Rows',
	filter: 'Show true class',
	defaultFilter: 'Twenty largest classes',
	filterStatus: (label) => `Showing ${label ?? 'twenty largest classes'}.`
};

/** A caption for tests and stories. */
export const sampleCaption: ChartCaption = {
	title: 'Balanced accuracy by fold',
	takeaway: 'Scores ranged from 93.3% to 100%, around a mean of 96.7%.'
};

/** English labels for `app-confusion-flowchart`. */
export const englishFlowchartLabels: ConfusionFlowchartLabels = {
	rowHeading: (row, flow) => `Rows with ${flow.target} ${row.actual}: ${row.totalText}`,
	outcome: (outcome, row, flow) =>
		`${outcome.text} of ${row.totalText} rows with ${flow.target} ${row.actual} were predicted ${outcome.predicted} (${
			outcome.correct ? 'correct' : 'incorrect'
		}; ${new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 }).format(outcome.share)})`
};

/** English labels for `app-classee-strips`. */
export const englishClasseeLabels: ClasseeStripsLabels = {
	showTable: 'Show data table',
	tableCaption: 'Held-out rows by true class and predicted class',
	trueClass: 'True class',
	predictedClass: 'Predicted class',
	count: 'Rows',
	outcome: 'Outcome',
	correct: 'Correct',
	error: 'Error',
	noErrors: 'No errors: every held-out row was predicted correctly.',
	errorsSide: 'Errors',
	correctSide: 'Correct',
	xAxis: 'Held-out rows',
	yAxis: 'True class',
	legendLabel: 'Predicted classes',
	description: (view) => `Held-out errors: ${view.totalErrors}.`
};

/** English labels for `app-threshold-explorer`. */
export const englishThresholdLabels: ThresholdExplorerLabels = {
	unavailable:
		'The threshold explorer is unavailable because this model was trained without probability estimates.',
	slider: 'Probability threshold',
	valueText: (threshold, view) => `Predict ${view.positive} at ${threshold} or higher`,
	notice: 'Exploring thresholds is for understanding only: it does not change the stored scores.',
	threshold: 'Threshold',
	truePositives: (view) => `${view.positive} rows predicted ${view.positive}`,
	falsePositives: (view) => `${view.negative} rows predicted ${view.positive}`,
	trueNegatives: (view) => `${view.negative} rows predicted ${view.negative}`,
	falseNegatives: (view) => `${view.positive} rows predicted ${view.negative}`,
	truePositiveRate: (view) => `Share of ${view.positive} rows found`,
	falsePositiveRate: (view) => `Share of ${view.negative} rows wrongly flagged`,
	trueClass: (label) => `True class ${label}`,
	cutoffLabel: (threshold) => `Cutoff ${threshold}`,
	description: (_view, readout) =>
		`At ${readout.threshold}, ${readout.tp} of ${readout.tp + readout.fn} positive rows and ${readout.fp} of ${readout.fp + readout.tn} negative rows are flagged.`,
	liveUpdate: (_view, readout) =>
		`At ${readout.threshold}, ${readout.tp} of ${readout.tp + readout.fn} positive rows and ${readout.fp} of ${readout.fp + readout.tn} negative rows are flagged.`,
	rateWithCounts: (rate, hits, total) => `${rate} (${hits} of ${total})`,
	legendLabel: 'True class',
	xAxis: 'Predicted probability of positive (%)',
	yAxis: 'Rows',
	showTable: 'Show data table',
	tableCaption: 'Held-out rows by predicted probability and true class',
	rangeHeading: 'Probability range',
	range: (lower, upper) => `${lower} to ${upper}`
};

/** English labels for `app-reliability-diagram`. */
export const englishReliabilityLabels: ReliabilityDiagramLabels = {
	description: (view) => `Expected calibration error is ${view.eceText}.`,
	countsDescription: (view) =>
		`Rows in bins: ${view.bins.reduce((sum, bin) => sum + bin.count, 0)}.`,
	observedHeading: 'Observed positive rate',
	countHeading: 'Rows',
	unavailable:
		'The reliability diagram is unavailable because this model was trained without probability estimates.',
	xAxis: 'Mean predicted probability (%)',
	yAxis: 'Observed positive rate (%)',
	countsTitle: 'Rows in each probability bin',
	countsAxis: 'Rows',
	diagonal: 'Perfect calibration',
	showTable: 'Show data table',
	tableCaption: 'Calibration by probability bin',
	binHeading: 'Probability bin',
	meanPredicted: 'Mean predicted',
	observed: 'Observed',
	count: 'Rows',
	range: (lower, upper) => `${lower} to ${upper}`,
	emptyBin: 'No rows'
};

/** English labels for `app-importance-comparison`. */
export const englishImportanceLabels: ImportanceComparisonLabels = {
	sort: 'Order features by',
	sortAverage: 'Average importance',
	sortDisagreement: 'Disagreement between models',
	sortAlphabetical: 'Name',
	share: 'Show each feature as a share of the model total',
	liveStatus: (view, _sort, share, showAll) =>
		`Showing ${view.shownRowCount} features${showAll ? ' (all)' : ''} as ${share ? 'shares' : 'drops in balanced accuracy'}.`,
	legend: 'Models in this comparison',
	notCompared: 'No better than guessing, so not compared',
	legacy: 'Trained before feature importance existed, so not compared',
	unavailable: 'Feature importance could not be measured, so not compared',
	fewerShuffles: 'Fewer shuffles were used to save time',
	noPositiveShare: 'No feature helped this model, so it has no shares',
	noneBeatBaseline: 'No selected model beats guessing, so none is compared.',
	noneAvailable: 'No selected model has feature importance to compare.',
	noPositiveShareEmpty: 'No feature helped any compared model, so there are no shares to show.',
	chartLabel: 'Feature importance by model',
	description: (view, share) =>
		`${view.rows.length} features compared across ${view.models.filter((m) => m.status === 'eligible').length} models as ${share ? 'shares' : 'drops'}.`,
	caption: 'How much shuffling each column hurt the model',
	axisDrop: 'Drop in balanced accuracy (points)',
	axisShare: 'Share of total importance',
	noEffect: 'No reliable effect',
	disagreementFeature: (feature) => `${feature} ≠`,
	variation: 'Whiskers show variation across folds.',
	shuffleNoise: 'Whiskers show shuffle noise.',
	singleHoldoutNote: 'Measured on one held-out split, so treat small differences with care.',
	orderCaveat: 'Features with overlapping spread are not reliably ordered.',
	showAll: (count) => `Show all ${count} features`,
	showTop: (count) => `Show top ${count} features`,
	showData: 'Show data table',
	tableCaption: 'Feature importance by model',
	feature: 'Feature',
	model: 'Model',
	rank: 'Rank',
	shareCol: 'Share',
	drop: 'Drop',
	variationCol: 'Variation',
	shuffleNoiseCol: 'Shuffle noise',
	hurt: 'Hurt in',
	note: 'Note',
	hurtIn: (positive, folds) => `${positive} of ${folds}`,
	noEffectNote: 'No reliable effect',
	disagreementNote: 'Models disagree',
	noEffectAndDisagreement: 'No reliable effect; models disagree',
	notUsedByModel: 'Not used by this model',
	noPositiveShareCell: 'No share',
	unavailableCell: 'Unavailable',
	noneNote: 'None'
};

/** Formatters for importance values in stories and browser tests. */
export const importanceFormatters = {
	formatDrop: (value: number): string =>
		`${value >= 0 ? '+' : '−'}${Math.abs(value * 100).toFixed(1)}`,
	formatSpread: (value: number): string => (value * 100).toFixed(1),
	formatShare: (value: number): string => `${(value * 100).toFixed(1)}%`,
	formatRank: (rank: number): string => `#${rank}`
};
