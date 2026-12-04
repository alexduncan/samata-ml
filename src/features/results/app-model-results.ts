import { count, params } from '@nanostores/i18n';
import { StoreController } from '@nanostores/lit';
import { $online } from '../../common/pwa/connectivity';
import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { keyed } from 'lit/directives/keyed.js';
import { repeat } from 'lit/directives/repeat.js';
import { $format, $locale, i18n } from '../../i18n';
import { foldSummary } from '../../common/evaluation/fold-statistics';
import {
	$modelResults,
	currentResultIdentity,
	loadModelResults,
	retryModelResults,
	type ModelResultsResource
} from '../../stores/model-results.store';
import { $appState, modelSwatchAssignments, setModelResultsUi } from '../../stores/app.store';
import { flushNow } from '../../stores/persister';
import { buttonStyles } from '../../styles/button.styles';
import { helpLinkStyles } from '../../styles/help-link.styles';
import '../../components/ui-tooltip';
import { chicletStyles } from '../../styles/chiclet.styles';
import { tableStyles } from '../../styles/table.styles';
import { notificationStyles } from '../../styles/notification.styles';
import { resultsStyles } from '../../styles/results.styles';
import { metricTileStyles } from '../../styles/metric-tile.styles';
import { metricTileHelpIcon } from '../../styles/metric-tile-help-icon';
import { HELP_ROUTES } from '../../router/help-routes';
import { loadSampleDatasheet, loadSampleDescriptor } from '../data/sample-datasets';
import '../data/app-datasheet-dialog';
import { DEFAULT_IMPORTANCE_COMPARISON_LABELS } from './app-importance-comparison';
import {
	buildImportanceComparison,
	importanceModelStatus
} from './importance-comparison-view-model';
import { numberedImportanceTable } from './comparison-tables';
import './app-comparison-metric-table';
import type {
	MetricUnavailableReason,
	StoredEvaluation,
	StoredMetric
} from '../../types/model-evaluation';
import type { TrainingRunIdentity } from '../../types/model-result';
import {
	DEFAULT_MODEL_RESULTS_UI,
	MODEL_COLORS,
	type HyperparameterValue,
	type ModelColor,
	type ModelRecord
} from '../../types/state';
import { isClassifierId, savedModelName } from '../models/model-catalogue';
import { getModelDocument } from '../models/model-documents';
import { flatOptionMessages } from '../models/model-option-copy';
import { normaliseModelOptions } from '../models/model-options';
import { getOptionPolicy } from '../models/model-presentation-policy';
import { sameTrainingRun } from '../models/training/result-validation';
import type { ClasseeStripsLabels } from './app-classee-strips';
import type { ClassMetricsTableLabels } from './app-class-metrics-table';
import type { ConfusionFlowchartLabels } from './app-confusion-flowchart';
import type { ConfusionMatrixLabels } from './app-confusion-matrix';
import type { FoldStripLabels } from './app-fold-strip';
import type { ReliabilityDiagramLabels } from './app-reliability-diagram';
import type { ThresholdExplorerLabels } from './app-threshold-explorer';
import './app-class-metrics-table';
import './app-classee-strips';
import './app-confusion-flowchart';
import './app-confusion-matrix';
import './app-fold-strip';
import './app-reliability-diagram';
import './app-threshold-explorer';
import {
	buildBinaryFlowView,
	buildCalibrationView,
	buildClasseeView,
	buildClassMetricsRows,
	buildConfusionMatrixView,
	buildFoldStripView,
	buildThresholdView,
	createResultsFormatters,
	trainTestGapWarning,
	type BinaryFlowView,
	type CalibrationView,
	type ChartCaption,
	type ClasseeView,
	type ClassMetricsRow,
	type ConfusionMatrixView,
	type FoldStripView,
	type NumberFormatter,
	type ResultsFormatters,
	type ThresholdView,
	type ThresholdReadout
} from './results-view-model';
import {
	createResultNumberFormatter,
	focusResultTableMetric,
	moveResultTableMetric,
	renderResultMetric,
	type MetricTooltipContent,
	type MetricUnit
} from './result-metric-value';
const messages = i18n('app-model-results', {
	...flatOptionMessages(),
	understandMetric: 'Understand Metric',
	resultsHelp: 'Understanding results',
	resultsHelpSummary:
		'See which rows your scores describe and use them to find strengths and errors in one model.',
	understandMetricFor: params<{ metric: string }>('Understand Metric for {metric}'),
	datasheet: 'Datasheet',
	datasetPreview: 'Dataset Preview',
	modelDescription: 'Model Description',
	datasheetRemoteBefore: 'When loaded, this dataset will be downloaded from ',
	datasheetRemoteAfter: '.',
	datasheetOfflineNote: 'You appear to be offline. Reconnect to download this dataset.',
	closeModal: 'Close modal',
	matrixCorrect: 'Correct prediction',
	matrixIncorrect: 'Incorrect prediction',
	importanceHeading: 'Feature Importance',
	importanceDescription: 'See how shuffling each feature changes held-out performance.',
	importanceCaption: 'How much shuffling each feature changed held-out balanced accuracy',
	importanceAxis: 'Drop in balanced accuracy (percentage points)',
	importanceLegend: 'Model',
	importanceNoEffect: 'No improvement',
	importanceLegacy: 'This older result did not save feature importance.',
	importanceUnavailable: 'Feature importance is unavailable for this saved result.',
	importanceBelowBaseline:
		'Feature importance is unavailable because the model did not beat the most-frequent baseline.',
	importanceFewerShuffles: 'Fewer shuffles were used to save time.',
	importanceTable: 'Held-out feature importance',
	importanceFeature: 'Feature',
	importanceDrop: 'Mean drop',
	importanceFoldVariation: 'Standard deviation across folds',
	importanceShuffleNoise: 'Shuffle standard error',
	trainingDetails: 'Training Details',
	detailDataset: 'Dataset',
	detailModel: 'Model',
	detailTarget: 'Target',
	detailSourceRecords: 'Source Records',
	detailFeatures: 'Selected Features',
	detailStrategy: 'Training Strategy',
	detailOneShot: params<{ ratio: string }>('One-Shot ({ratio} held out)'),
	detailCrossValidation: params<{ folds: string }>('{folds}-fold Cross-Validation'),
	detailHyperparameters: 'Hyperparameters',
	detailHyperparameter: 'Parameter',
	detailSelectedValue: 'Selected Value',
	detailDefaultsUnavailable: 'Default values for this saved run are unavailable.',
	detailTrainingRows: 'Training Rows',
	detailHeldOutRows: 'Held-out Rows',
	detailFold: params<{ fold: string }>('Fold {fold}'),
	detailOverlap: 'Training folds overlap.',
	detailUnavailable: 'Unavailable',
	detailSourceClassDistribution: 'Target Class Distribution',
	detailSourceDistributionUnavailable: 'Source class distribution unavailable.',
	detailSourceRows: params<{ label: string }>('{label} source rows'),
	detailSourceShare: params<{ label: string }>('{label} proportion'),
	detailSourceExcluded:
		'Rows without a recorded target value are excluded from these proportions.',
	detailProportion: 'Proportion',
	detailNone: 'None',
	detailYes: 'Yes',
	detailNo: 'No',
	detailBoolean: 'boolean',
	detailCategorical: 'categorical',
	detailTrue: 'true',
	detailFalse: 'false',
	loading: 'Loading results…',
	empty: 'Train this model to see its results.',
	legacy: 'This model was trained before detailed results were saved. Train it again to see them.',
	lost: 'The saved results for this model are no longer available in this browser. Train the model again to see them.',
	modelsLink: 'Open Models and choose Train New Model',
	readError: 'The saved results could not be read from this browser.',
	retry: 'Retry',
	overviewHeading: 'Overview',
	overviewDescriptionOneShot: 'Scores on the held-out test split.',
	overviewDescriptionCv: 'Pooled scores across all held-out rows.',
	foldHeading: 'Fold Scores',
	foldDescription: 'Held-out balanced accuracy and reference scores.',
	predictionsHeading: 'Class Predictions',
	predictionsDescription: 'Actual and predicted classes on held-out rows.',
	thresholdHeading: 'Probabilities & Threshold',
	thresholdPurpose: 'Predicted probabilities and outcomes at a chosen cutoff.',
	calibrationHeading: 'Calibration',
	calibrationPurpose: 'Compare predicted probabilities with observed outcomes.',
	showDetails: 'Show details',
	hideDetails: 'Hide details',
	showDetailsFor: params<{ section: string }>('Show details for {section}'),
	hideDetailsFor: params<{ section: string }>('Hide details for {section}'),
	classificationPerformance: 'Classification Performance',
	rankingPerformance: 'Ranking Performance',
	probabilityQuality: 'Probability Quality',
	pooledObservation: params<{ metric: string }>('Pooled {metric}'),
	testSplitObservation: params<{ metric: string }>('Test-split {metric}'),
	balancedAccuracy: 'balanced accuracy',
	balancedAccuracyRow: 'Balanced accuracy',
	accuracy: 'Accuracy',
	macroF1: 'Macro-F1',
	majorityAccuracy: 'Majority-class baseline accuracy',
	majorityDifference: 'Accuracy difference from the majority-class baseline',
	foldMeanBalancedAccuracy: 'Fold mean balanced accuracy',
	foldSdLabel: 'Held-out fold standard deviation',
	foldIqrLabel: 'Held-out fold interquartile range',
	elapsedTime: 'Elapsed time',
	timeOneShot: 'Fit time',
	timeCrossValidation: 'Fit and scoring time across folds',
	scoresAndTimingPerFold: 'Scores and timing per fold',
	testSplitScoreAndTiming: 'Test split score and timing',
	foldSummaryAndReferences: 'Fold summary and references',
	testSplitReferences: 'Test split references',
	foldObservation: params<{ partition: string; metric: string }>('{partition} {metric}'),
	foldBaselineReference: params<{ label: string }>('{label} balanced accuracy reference'),
	noUnits: 'no units',
	percentUnit: 'percent',
	percentagePointAbbr: 'pp',
	percentagePoints: count({ one: 'percentage point', many: 'percentage points' }),
	rowUnit: count({ one: 'row', many: 'rows' }),
	secondUnit: count({ one: 'second', many: 'seconds' }),
	metricMcc: 'Matthews correlation coefficient (MCC)',
	metricRocAuc: 'ROC-AUC',
	metricAveragePrecision: 'Average precision',
	metricLogLoss: 'Log loss',
	metricBrier: 'Brier score',
	metricEce: 'Expected calibration error (ECE)',
	reasonNotRequested: 'This metric was not requested for this run.',
	reasonProbabilities:
		'Unavailable because this model was trained without probability estimates.',
	reasonUnseenLabels:
		'Unavailable because the held-out rows include classes the model never saw.',
	reasonMissingClasses: 'Unavailable because the held-out rows do not include every class.',
	reasonAllZero: 'Unavailable because every target value is zero.',
	reasonNegative: 'Unavailable because a target value is negative.',
	reasonNotApplicable: 'Not applicable to this model or target.',
	reasonFewRows: 'Unavailable because there are too few rows.',
	reasonSingleClass: 'Unavailable because the held-out rows contain only one class.',
	gapTitle: 'Large gap between training and held-out scores.',
	gapFitted: 'Training balanced accuracy',
	gapHeldOut: 'Held-out balanced accuracy',
	gapPoints: 'Training minus held-out balanced accuracy',
	foldCaptionTitleCrossValidation: 'Held-out balanced accuracy by fold',
	foldCaptionTitleOneShot: 'Balanced accuracy on the test split',
	foldTakeawayCrossValidation: params<{ low: string; high: string; mean: string; folds: number }>(
		'Fold scores ranged from {low} to {high} across {folds} folds, with a mean of {mean}.'
	),
	foldTakeawayOneShot: params<{ score: string }>(
		'The model scored {score} on the held-out test rows.'
	),
	foldTableCaption: 'Held-out balanced accuracy by partition',
	foldIndexHeading: 'Fold',
	foldSeries: 'Series',
	foldPartition: params<{ number: number }>('Fold {number}'),
	foldPartitionOneShot: 'Test split',
	foldScore: 'Balanced accuracy',
	foldTimeCrossValidation: 'Fit and scoring time',
	foldTimeOneShot: 'Fit time',
	foldMean: 'Mean',
	foldSd: 'Standard deviation',
	foldXAxis: 'Balanced accuracy (%, higher is better)',
	foldInterval: 'Mean ± 1 SD',
	foldClamped: params<{ mean: string; sd: string }>(
		'Mean {mean} ± {sd} extends beyond the score range.'
	),
	foldClampedRange: 'The interval extends beyond the score range.',
	foldAxisDescription: params<{ values: string }>('Fold scores and baselines: {values}.'),
	foldLegend: 'Models',
	flowchartTitle: 'Held-out outcomes',
	flowchartDescription: 'The bars show outcomes for each true class.',
	classeeXAxis: 'Held-out rows',
	classeeYAxis: params<{ target: string }>('True {target}'),
	classeeLegend: 'Predicted classes',
	classeeDescription: params<{ errors: string }>('Held-out errors: {errors}.'),
	matrixFilterStatus: params<{ selection: string }>('Showing {selection}.'),
	baselineMostFrequent: 'Always the most frequent class',
	baselineStratified: 'Random guesses by class share',
	showTable: 'Show data table',
	classTableCaption: 'Precision, recall and F1 for each class on held-out rows',
	classObservation: params<{ label: string; metric: string }>('{label}: {metric}'),
	matrixTitleTest: 'Confusion Matrix from the Held-out Test Split',
	matrixTitlePooled: 'Confusion Matrix from Pooled Held-out Rows',
	matrixActualClass: 'Actual Class',
	matrixPredictedClass: 'Predicted Class',
	matrixPositive: params<{ label: string }>('Positive ({label})'),
	matrixNegative: params<{ label: string }>('Negative ({label})'),
	matrixTruePositive: 'True Positive',
	matrixFalseNegative: 'False Negative',
	matrixFalsePositive: 'False Positive',
	matrixTrueNegative: 'True Negative',
	matrixCorrectPrediction: params<{ actual: string; predicted: string }>(
		'{actual} predicted as {predicted} (correct)'
	),
	matrixIncorrectPrediction: params<{ actual: string; predicted: string }>(
		'{actual} predicted as {predicted} (incorrect)'
	),
	matrixSupport: params<{ count: string }>('Held-out rows: {count}'),
	matrixCount: params<{ count: string }>(count({ one: '({count} row)', many: '({count} rows)' })),
	matrixUndefinedShare: 'Unavailable',
	matrixNoSupport: 'No held-out rows for this class.',
	matrixUnavailable: 'Confusion matrix unavailable.',
	matrixShareLegend: 'Share of actual-class rows',
	matrixVerySmallShare: params<{ limit: string }>('<{limit}'),
	classHeading: 'Class',
	supportHeading: 'Held-out rows',
	precisionHeading: 'Precision',
	recallHeading: 'Recall',
	f1Heading: 'F1',
	matrixCaptionTest: params<{ shown: number; total: number; target: string }>(
		'Confusion matrix: {shown} of {total} true {target} classes, test rows only'
	),
	matrixCaptionHeldOut: params<{ shown: number; total: number; target: string }>(
		'Confusion matrix: {shown} of {total} true {target} classes, pooled held-out rows'
	),
	trueClass: params<{ target: string }>('True {target}'),
	predictedClass: params<{ target: string }>('Predicted {target}'),
	matrixRows: 'Rows',
	matrixFilter: params<{ target: string }>('Show true {target}'),
	matrixFilterDefault: 'The twenty largest classes',
	flowRowHeading: params<{ target: string; actual: string }>('Rows with {target} {actual}'),
	flowOutcomeCorrect: params<{ predicted: string }>(
		'The model correctly predicted {predicted} for'
	),
	flowOutcomeIncorrect: params<{ predicted: string }>(
		'The model incorrectly predicted {predicted} for'
	),
	outcomeRows: params<{ actual: string; predicted: string }>(
		'{actual} rows predicted as {predicted}'
	),
	outcomeShare: params<{ actual: string; predicted: string }>(
		'Share of {actual} rows predicted as {predicted}'
	),
	classeeTitle: params<{ target: string }>('Held-out errors by true {target}'),
	classeeTableCaption: params<{ target: string }>('Held-out rows by true and predicted {target}'),
	classeeCount: 'Rows',
	classeeOutcome: 'Outcome',
	classeeCorrect: 'Correct',
	classeeError: 'Error',
	classeeNoErrors: 'No errors: every held-out row was predicted correctly.',
	classeeErrorsSide: 'Errors',
	classeeCorrectSide: 'Correct',
	thresholdTitle: 'Predicted probabilities by actual class',
	thresholdTakeaway: params<{ positive: string }>(
		'Each bar counts held-out rows whose predicted probability of {positive} falls in a five-point range; the line marks the chosen threshold.'
	),
	thresholdSlider: 'Probability threshold',
	thresholdValueText: params<{ positive: string; threshold: string }>(
		'Predict {positive} at {threshold} or higher'
	),
	thresholdNotice:
		'Exploring thresholds is for understanding only: it does not change the stored scores.',
	thresholdLabel: 'Threshold',
	thresholdTp: params<{ positive: string }>('{positive} rows predicted {positive}'),
	thresholdFp: params<{ positive: string; negative: string }>(
		'{negative} rows predicted {positive}'
	),
	thresholdTn: params<{ negative: string }>('{negative} rows predicted {negative}'),
	thresholdFn: params<{ positive: string; negative: string }>(
		'{positive} rows predicted {negative}'
	),
	thresholdTpr: params<{ positive: string }>('Share of {positive} rows found'),
	thresholdFpr: params<{ negative: string }>('Share of {negative} rows wrongly flagged'),
	thresholdTrueClass: params<{ target: string; label: string }>('True {target}: {label}'),
	thresholdXAxis: params<{ positive: string }>('Predicted probability of {positive} (%)'),
	thresholdCutoff: params<{ threshold: string }>('Cutoff {threshold}'),
	thresholdRateCounts: params<{ rate: string; hits: string; total: string }>(
		'{rate} ({hits} of {total})'
	),
	thresholdDescription: params<{
		threshold: string;
		tp: string;
		positives: string;
		fp: string;
		negatives: string;
	}>(
		'At {threshold}, {tp} of {positives} positive rows and {fp} of {negatives} negative rows are flagged.'
	),
	thresholdLegend: 'True class',
	thresholdYAxis: 'Rows',
	thresholdTableCaption: 'Held-out rows by predicted probability and true class',
	thresholdRangeHeading: 'Probability range',
	range: params<{ lower: string; upper: string }>('{lower} to {upper}'),
	thresholdUnavailableProbabilities: params<{ model: string }>(
		'The threshold explorer is unavailable because this {model} was trained without probability estimates.'
	),
	thresholdUnavailableSingleClass:
		'The threshold explorer is unavailable because the held-out rows contain only one class.',
	thresholdUnavailableEvidence:
		'The threshold explorer is unavailable because this run did not save outcomes at each cutoff.',
	reliabilityTitleBinary: 'Reliability of predicted probabilities',
	reliabilityTitleTopLabel: 'Reliability of the top predicted class',
	reliabilityTakeaway: params<{ ece: string }>(
		'Calibration on held-out rows. Expected calibration error is {ece}.'
	),
	reliabilityXAxis: 'Mean predicted probability (%)',
	reliabilityXAxisTopLabel: 'Mean confidence in the top class (%)',
	reliabilityYAxis: 'Observed positive rate (%)',
	reliabilityYAxisTopLabel: 'Correct prediction rate (%)',
	reliabilityCountsTitle: 'Rows in each probability bin',
	reliabilityCountsAxis: 'Rows',
	reliabilityDiagonal: 'Perfect calibration',
	reliabilityTableCaption: 'Calibration by probability bin',
	reliabilityBin: 'Probability bin',
	reliabilityMeanPredicted: 'Mean predicted',
	reliabilityObserved: 'Observed positive rate',
	reliabilityObservedTopLabel: 'Correct prediction rate',
	reliabilityDescription: params<{ ece: string }>(
		'Expected calibration error is {ece}; each point represents a non-empty probability bin.'
	),
	reliabilityCountsDescription: params<{ total: string }>(
		'The histogram shows {total} held-out rows across probability bins.'
	),
	reliabilityEmptyBin: 'No rows',
	reliabilityUnavailableProbabilities: params<{ model: string }>(
		'The reliability diagram is unavailable because this {model} was trained without probability estimates.'
	),
	reliabilityUnavailableSingleClass:
		'The reliability diagram is unavailable because the held-out rows contain only one class.',
	reliabilityUnavailableEvidence:
		'The reliability diagram is unavailable because this run did not save calibration bins.'
});

type Messages = ReturnType<typeof messages.get>;

interface ElementLabels {
	readonly foldStrip: FoldStripLabels;
	readonly classTable: ClassMetricsTableLabels;
	readonly matrix: ConfusionMatrixLabels;
	readonly flowchart: ConfusionFlowchartLabels;
	readonly classee: ClasseeStripsLabels;
	readonly threshold: ThresholdExplorerLabels;
	readonly reliability: ReliabilityDiagramLabels;
}

function availabilityMessages(t: Messages): Record<MetricUnavailableReason, string> {
	return {
		'not-requested': t.reasonNotRequested,
		'probabilities-unavailable': t.reasonProbabilities,
		'unseen-validation-labels': t.reasonUnseenLabels,
		'undefined-for-validation-classes': t.reasonMissingClasses,
		'all-targets-zero': t.reasonAllZero,
		'negative-targets': t.reasonNegative,
		'not-applicable': t.reasonNotApplicable,
		'insufficient-degrees-of-freedom': t.reasonFewRows,
		'single-class': t.reasonSingleClass
	};
}

function buildLabels(
	t: Messages,
	evaluation: StoredEvaluation,
	model: { num: string; label: string; color: ModelColor },
	target: string,
	booleanTarget: boolean,
	format: ResultsFormatters,
	formatNumber: NumberFormatter['number'],
	thresholdView: ThresholdView | null,
	exactValue: (
		label: string,
		value: number,
		unit: 'percent' | 'count' | 'points'
	) => MetricTooltipContent | string
): ElementLabels {
	const oneShot = evaluation.protocol.kind === 'one_shot';
	const topLabel = evaluation.classLabels.length > 2;
	const thresholdDescription = (view: ThresholdView, readout: ThresholdReadout) =>
		t.thresholdDescription({
			threshold: format.percent(readout.threshold),
			tp: format.count(readout.tp),
			positives: format.count(readout.tp + readout.fn),
			fp: format.count(readout.fp),
			negatives: format.count(readout.fp + readout.tn)
		});
	const report = evaluation.pooled.test;
	const noProbabilities = evaluation.outputs.probabilities === null;
	const oneHeldOutClass = report.support.filter((support) => support > 0).length === 1;
	const classMetricNames = {
		support: t.supportHeading,
		precision: t.precisionHeading,
		recall: t.recallHeading,
		f1: t.f1Heading
	};
	const classMetricValues = {
		support: report.support,
		precision: report.precisionPerClass,
		recall: report.recallPerClass,
		f1: report.f1PerClass
	};
	const flowMetric = (id: string, label: string, value: number, unit: 'percent' | 'count') =>
		renderResultMetric(id, format[unit](value), exactValue(label, value, unit));
	return {
		foldStrip: {
			showTable: t.showTable,
			tableCaption: t.foldTableCaption,
			series: t.foldSeries,
			partition: (index) =>
				oneShot ? t.foldPartitionOneShot : t.foldPartition({ number: index }),
			score: t.foldScore,
			time: oneShot ? t.foldTimeOneShot : t.foldTimeCrossValidation,
			mean: t.foldMean,
			standardDeviation: t.foldSd,
			xAxis: t.foldXAxis,
			intervalNote: t.foldInterval,
			clampedNote: (mean, sd) => t.foldClamped({ mean, sd }),
			singleModelClampedNote: (mean, sd) =>
				html`${t.foldMean}
				${renderResultMetric(
					'fold-clamped-mean',
					format.percent(mean),
					exactValue(t.foldMeanBalancedAccuracy, mean, 'percent')
				)}
				±
				${renderResultMetric(
					'fold-clamped-sd',
					`${format.points(sd)} ${t.percentagePointAbbr}`,
					exactValue(t.foldSdLabel, sd, 'points')
				)}.
				${t.foldClampedRange}`,
			description: (series, baselines) =>
				t.foldAxisDescription({
					values: [
						...series.map((row) => `${row.label}: ${format.percent(row.mean)}`),
						...baselines.map((mark) => `${mark.label}: ${format.percent(mark.value)}`)
					].join('; ')
				}),
			legendLabel: t.foldLegend,
			baselineColumn: t.foldSeries
		},
		classTable: {
			caption: t.classTableCaption,
			class: t.classHeading,
			...classMetricNames,
			exactValue: (row, metric) =>
				exactValue(
					t.classObservation({ label: row.label, metric: classMetricNames[metric] }),
					classMetricValues[metric][row.index]!,
					metric === 'support' ? 'count' : 'percent'
				)
		},
		matrix: {
			caption: (view) =>
				view.scope === 'test'
					? t.matrixCaptionTest({
							shown: view.rows.length,
							total: view.classCount,
							target
						})
					: t.matrixCaptionHeldOut({
							shown: view.rows.length,
							total: view.classCount,
							target
						}),
			trueClass: t.trueClass({ target }),
			predictedClass: t.predictedClass({ target }),
			support: t.matrixRows,
			filter: t.matrixFilter({ target }),
			defaultFilter: t.matrixFilterDefault,
			filterStatus: (label) =>
				t.matrixFilterStatus({ selection: label ?? t.matrixFilterDefault }),
			numbered: {
				model,
				caption: (view) =>
					view.scope === 'test' ? t.matrixTitleTest : t.matrixTitlePooled,
				actualClass: t.matrixActualClass,
				predictedClass: t.matrixPredictedClass,
				positive: (label) => (booleanTarget ? t.matrixPositive({ label }) : label),
				negative: (label) => (booleanTarget ? t.matrixNegative({ label }) : label),
				outcomes: booleanTarget
					? [
							t.matrixTruePositive,
							t.matrixFalseNegative,
							t.matrixFalsePositive,
							t.matrixTrueNegative
						]
					: [t.matrixCorrect, t.matrixIncorrect, t.matrixIncorrect, t.matrixCorrect],
				prediction: (actual, predicted, correct) =>
					correct
						? t.matrixCorrectPrediction({ actual, predicted })
						: t.matrixIncorrectPrediction({ actual, predicted }),
				support: (count) => t.matrixSupport({ count }),
				count: (count, value) => t.matrixCount({ count })(value),
				undefinedShare: t.matrixUndefinedShare,
				noSupport: t.matrixNoSupport,
				unavailable: t.matrixUnavailable,
				countLegend: t.matrixRows,
				shareLegend: t.matrixShareLegend,
				formatNumber,
				formatShare: (value) =>
					value > 0 && value < 0.001
						? t.matrixVerySmallShare({ limit: format.percent(0.001) })
						: format.percent(value),
				exactValue
			}
		},
		flowchart: {
			rowHeading: (row, flow) => {
				const heading = t.flowRowHeading({ target: flow.target, actual: row.actual });
				return html`${heading}:
				${flowMetric(`flow-total-${row.actualIndex}`, heading, row.total, 'count')}`;
			},
			outcome: (outcome, row) => {
				const heading = outcome.correct
					? t.flowOutcomeCorrect({ predicted: outcome.predicted })
					: t.flowOutcomeIncorrect({ predicted: outcome.predicted });
				const classes = { actual: row.actual, predicted: outcome.predicted };
				const id = `flow-outcome-${row.actualIndex}-${outcome.predictedIndex}`;
				return html`${heading}
				${flowMetric(id, t.outcomeRows(classes), outcome.count, 'count')}
				${t.rowUnit(outcome.count)}
				(${row.total > 0
					? flowMetric(`${id}-share`, t.outcomeShare(classes), outcome.share, 'percent')
					: t.reasonNotApplicable}).`;
			}
		},
		classee: {
			showTable: t.showTable,
			tableCaption: t.classeeTableCaption({ target }),
			trueClass: t.trueClass({ target }),
			predictedClass: t.predictedClass({ target }),
			count: t.classeeCount,
			exactCount: (actual, predicted, count) =>
				exactValue(t.outcomeRows({ actual, predicted }), count, 'count'),
			outcome: t.classeeOutcome,
			correct: t.classeeCorrect,
			error: t.classeeError,
			noErrors: t.classeeNoErrors,
			errorsSide: t.classeeErrorsSide,
			correctSide: t.classeeCorrectSide,
			xAxis: t.classeeXAxis,
			yAxis: t.classeeYAxis({ target }),
			legendLabel: t.classeeLegend,
			description: (view) => t.classeeDescription({ errors: format.count(view.totalErrors) })
		},
		threshold: {
			unavailable: noProbabilities
				? t.thresholdUnavailableProbabilities({ model: model.label })
				: oneHeldOutClass
					? t.thresholdUnavailableSingleClass
					: t.thresholdUnavailableEvidence,
			slider: t.thresholdSlider,
			valueText: (threshold, view) =>
				t.thresholdValueText({ positive: view.positive, threshold }),
			notice: t.thresholdNotice,
			threshold: t.thresholdLabel,
			truePositives: (view) => t.thresholdTp({ positive: view.positive }),
			falsePositives: (view) =>
				t.thresholdFp({ positive: view.positive, negative: view.negative }),
			trueNegatives: (view) => t.thresholdTn({ negative: view.negative }),
			falseNegatives: (view) =>
				t.thresholdFn({ positive: view.positive, negative: view.negative }),
			truePositiveRate: (view) => t.thresholdTpr({ positive: view.positive }),
			falsePositiveRate: (view) => t.thresholdFpr({ negative: view.negative }),
			trueClass: (label) => t.thresholdTrueClass({ target, label }),
			cutoffLabel: (threshold) => t.thresholdCutoff({ threshold }),
			description: thresholdDescription,
			liveUpdate: thresholdDescription,
			rateWithCounts: (rate, hits, total) => t.thresholdRateCounts({ rate, hits, total }),
			legendLabel: t.thresholdLegend,
			xAxis: t.thresholdXAxis({ positive: thresholdView?.positive ?? '' }),
			yAxis: t.thresholdYAxis,
			showTable: t.showTable,
			tableCaption: t.thresholdTableCaption,
			rangeHeading: t.thresholdRangeHeading,
			range: (lower, upper) => t.range({ lower, upper }),
			exactValue
		},
		reliability: {
			exactValue,
			description: (view) => t.reliabilityDescription({ ece: view.eceText }),
			countsDescription: (view) =>
				t.reliabilityCountsDescription({
					total: format.count(view.bins.reduce((sum, bin) => sum + bin.count, 0))
				}),
			observedHeading: topLabel ? t.reliabilityObservedTopLabel : t.reliabilityObserved,
			countHeading: t.matrixRows,
			unavailable: noProbabilities
				? t.reliabilityUnavailableProbabilities({ model: model.label })
				: oneHeldOutClass
					? t.reliabilityUnavailableSingleClass
					: t.reliabilityUnavailableEvidence,
			xAxis: topLabel ? t.reliabilityXAxisTopLabel : t.reliabilityXAxis,
			yAxis: topLabel ? t.reliabilityYAxisTopLabel : t.reliabilityYAxis,
			countsTitle: t.reliabilityCountsTitle,
			countsAxis: t.reliabilityCountsAxis,
			diagonal: t.reliabilityDiagonal,
			showTable: t.showTable,
			tableCaption: t.reliabilityTableCaption,
			binHeading: t.reliabilityBin,
			meanPredicted: t.reliabilityMeanPredicted,
			observed: t.reliabilityObserved,
			count: t.matrixRows,
			range: (lower, upper) => t.range({ lower, upper }),
			emptyBin: t.reliabilityEmptyBin
		}
	};
}

interface ChartElement extends HTMLElement {
	whenSettled(): Promise<void>;
}

type ResultSection =
	| 'overview'
	| 'folds'
	| 'predictions'
	| 'threshold'
	| 'calibration'
	| 'feature-importance';

interface ResultObservation {
	readonly id: string;
	readonly label: string;
	readonly unit: MetricUnit;
	readonly value: number | null | undefined;
	readonly reason?: string;
	readonly exactLabel?: string;
}

function numberFormatter(format: NumberFormatter, t: Messages) {
	return createResultNumberFormatter(
		format,
		{
			notApplicable: t.detailUnavailable,
			noUnits: t.noUnits,
			percentUnit: t.percentUnit,
			shortPercentagePoints: t.percentagePointAbbr,
			percentagePoints: t.percentagePoints,
			rowUnit: t.rowUnit,
			secondUnit: t.secondUnit
		},
		$locale.get()
	);
}

/** The per-model data every Section 6 block reads, rebuilt only when its inputs change. */
interface ResultsViews {
	readonly foldStrip: FoldStripView;
	readonly foldCaption: ChartCaption;
	readonly classRows: readonly ClassMetricsRow[];
	readonly flow: BinaryFlowView | null;
	readonly classee: ClasseeView | null;
	readonly classeeCaption: ChartCaption | null;
	readonly matrix: ConfusionMatrixView;
	readonly threshold: ThresholdView | null;
	readonly thresholdCaption: ChartCaption | null;
	readonly calibration: CalibrationView | null;
	readonly reliabilityCaption: ChartCaption | null;
	readonly labels: ElementLabels;
}

/**
 * Connected Section 6: reads the saved evaluation of one trained model and composes the shared
 * single-model results. Display preferences persist through `setModelResultsUi`.
 *
 * @fires app-model-description-open - Requests the active classifier description with `{ modelId, name }`; neither bubbles nor crosses shadow boundaries.
 */
@customElement('app-model-results')
export class AppModelResults extends LitElement {
	static override styles = [
		buttonStyles,
		helpLinkStyles,
		notificationStyles,
		resultsStyles,
		metricTileStyles,
		tableStyles,
		chicletStyles,
		css`
			:host {
				display: block;
			}

			:host([hidden]) {
				display: none;
			}

			progress {
				display: block;
				inline-size: 100%;
			}

			.results-status {
				margin-inline: min(2rem, 5%);
			}

			.result-gap {
				display: flex;
				flex-wrap: wrap;
				gap: 0.75rem 2rem;
				margin-block: 0;
			}

			.result-gap dd {
				margin: 0;
				font-variant-numeric: tabular-nums;
			}

			.result-gap-warning {
				display: block;
				margin-block-start: 1rem;
			}
		`
	];

	/** Number of the model whose results are shown. */
	@property({ type: Number, attribute: 'model-num', reflect: true }) accessor modelNum = 0;

	/** Heading level of the results panels within the surrounding workflow. */
	@property({ attribute: false }) accessor headingLevel: 2 | 3 = 3;

	/** Localised delivery error shown beside Model Description. Defaults to empty. */
	@property({ attribute: false }) accessor modelDescriptionError = '';

	private readonly appState = new StoreController(this, $appState);
	private readonly resources = new StoreController(this, $modelResults);
	private readonly format = new StoreController(this, $format);
	private readonly online = new StoreController(this, $online);
	private readonly text = new StoreController(this, messages);
	@state() private accessor datasheetOpen = false;
	@state() private accessor datasheetContent: DocumentFragment | null = null;
	@state() private accessor datasheetSource: string | null = null;
	@state() private accessor datasheetStatus: 'loading' | 'ready' | 'error' = 'loading';
	private datasheetInvoker: HTMLElement | null = null;
	private datasheetSequence = 0;
	private numericFormat = this.format.value;
	private numericMessages = this.text.value;
	private numeric = numberFormatter(this.format.value, this.text.value);
	private views: ResultsViews | null = null;
	private viewKey: readonly unknown[] = [];
	private waiters = new Set<() => void>();
	private pendingEffect: Promise<void> | null = null;
	private runIdentity: TrainingRunIdentity | null = null;
	@state() private accessor expanded = new Set<ResultSection>();
	private readonly exactChartMetric = (
		label: string,
		value: number,
		unit: 'percent' | 'count' | 'points'
	) => {
		const formatted = this.numeric(value, unit);
		return formatted.kind === 'number' ? { name: label, ...formatted.exact } : formatted.text;
	};

	private get model(): ModelRecord | undefined {
		return this.appState.value.models.find((entry) => entry.num === this.modelNum);
	}

	private get viewed(): boolean {
		return this.model?.status === 'trained';
	}

	/**
	 * Resolves after the saved results reach a terminal state for the current run and the visible
	 * charts have drawn. Resolves at once without an active trained run, and when the run is
	 * superseded or the element is removed while waiting.
	 */
	async whenSettled(): Promise<void> {
		await this.updateComplete;
		const num = this.modelNum;
		const initial = currentResultIdentity(num);
		if (!initial || !this.viewed || !this.isConnected) return;
		const current = () => {
			const identity = currentResultIdentity(num);
			return (
				this.isConnected &&
				this.modelNum === num &&
				this.viewed &&
				identity !== null &&
				sameTrainingRun(initial, identity)
			);
		};
		await this.pendingEffect;
		await this.updateComplete;
		if (!current()) return;
		await new Promise<void>((resolve) => {
			const stops: (() => void)[] = [];
			const done = () => {
				for (const stop of stops) stop();
				this.waiters.delete(check);
				resolve();
			};
			const check = () => {
				const entry = $modelResults.get()[num];
				if (
					!current() ||
					(entry &&
						sameTrainingRun(entry.identity, initial) &&
						entry.status !== 'idle' &&
						entry.status !== 'loading')
				) {
					done();
				}
			};
			this.waiters.add(check);
			stops.push($modelResults.listen(check), $appState.listen(check));
			check();
		});
		await this.updateComplete;
		if (!current()) return;
		const charts = this.renderRoot.querySelectorAll<ChartElement>(
			'app-fold-strip, app-classee-strips, app-threshold-explorer, app-reliability-diagram, app-importance-comparison'
		);
		await Promise.all(Array.from(charts, (chart) => chart.whenSettled()));
	}

	override disconnectedCallback(): void {
		this.datasheetSequence++;
		this.datasheetOpen = false;
		super.disconnectedCallback();
		this.pendingEffect = null;
		for (const check of [...this.waiters]) check();
	}

	override willUpdate(): void {
		if (this.numericFormat !== this.format.value || this.numericMessages !== this.text.value) {
			this.numericFormat = this.format.value;
			this.numericMessages = this.text.value;
			this.numeric = numberFormatter(this.numericFormat, this.numericMessages);
		}
		const identity = this.viewed ? currentResultIdentity(this.modelNum) : null;
		if (
			identity === this.runIdentity ||
			(identity && this.runIdentity && sameTrainingRun(identity, this.runIdentity))
		)
			return;
		this.runIdentity = identity;
		this.datasheetSequence++;
		this.datasheetOpen = false;
		this.expanded = new Set();
	}

	override updated(): void {
		const num = this.modelNum;
		const identity = this.viewed ? currentResultIdentity(num) : null;
		const effect = Promise.resolve().then(() => {
			if (this.pendingEffect !== effect) return;
			this.pendingEffect = null;
			const active = currentResultIdentity(num);
			if (
				this.isConnected &&
				this.modelNum === num &&
				this.viewed &&
				identity &&
				active &&
				sameTrainingRun(identity, active)
			) {
				void loadModelResults(num);
			}
			for (const check of [...this.waiters]) check();
		});
		this.pendingEffect = effect;
	}

	private preferences() {
		return { ...DEFAULT_MODEL_RESULTS_UI, ...this.model?.ui.results };
	}

	private modelName(model: ModelRecord): string {
		return savedModelName(model) ?? model.modelId ?? '';
	}

	/** Builds the views for the current evaluation; reuses the previous ones when nothing changed. */
	private buildViews(
		model: ModelRecord,
		evaluation: StoredEvaluation,
		resource: ModelResultsResource
	): ResultsViews {
		const state = this.appState.value;
		const name = this.modelName(model);
		const target = state.target ?? '';
		const booleanTarget =
			state.dataset?.id === resource.identity.datasetId &&
			state.dataset.columns.find((column) => column.name === resource.identity.target)
				?.type === 'boolean';
		const { classFilter } = this.preferences();
		const color = modelSwatchAssignments(state).colours.get(model.num) ?? MODEL_COLORS[0];
		const key = [
			evaluation,
			this.format.value,
			this.text.value,
			name,
			target,
			booleanTarget,
			classFilter,
			color,
			model.num
		];
		if (this.views && key.every((value, index) => value === this.viewKey[index]))
			return this.views;
		const t = this.text.value;
		const format: ResultsFormatters = createResultsFormatters(this.format.value);
		const binary = evaluation.classLabels.length === 2;
		const oneShot = evaluation.protocol.kind === 'one_shot';
		const threshold = buildThresholdView(evaluation, target);
		const labels = buildLabels(
			t,
			evaluation,
			{ num: this.format.value.number(model.num), label: name, color },
			target,
			booleanTarget,
			format,
			this.format.value.number,
			threshold,
			this.exactChartMetric
		);
		const foldStrip = buildFoldStripView(
			evaluation,
			{
				series: name,
				mostFrequent: t.baselineMostFrequent,
				stratified: t.baselineStratified
			},
			format
		);
		const scores = foldStrip.series[0]!.values.map((value) => value.score);
		const classee = buildClasseeView(evaluation, classFilter, format);
		const calibration = buildCalibrationView(evaluation, format);
		this.viewKey = key;
		this.views = {
			foldStrip: {
				...foldStrip,
				series: foldStrip.series.map((series) => ({
					...series,
					num: model.num,
					color
				}))
			},
			foldCaption: {
				title: oneShot ? t.foldCaptionTitleOneShot : t.foldCaptionTitleCrossValidation,
				takeaway: oneShot
					? t.foldTakeawayOneShot({ score: format.percent(scores[0]!) })
					: t.foldTakeawayCrossValidation({
							low: format.percent(Math.min(...scores)),
							high: format.percent(Math.max(...scores)),
							mean: format.percent(foldStrip.series[0]!.mean),
							folds: scores.length
						})
			},
			classRows: buildClassMetricsRows(evaluation, format),
			flow: binary ? buildBinaryFlowView(evaluation, target, format) : null,
			classee,
			classeeCaption: classee
				? {
						title: t.classeeTitle({ target }),
						takeaway: ''
					}
				: null,
			matrix: buildConfusionMatrixView(evaluation, classFilter, format, 'numbered'),
			threshold,
			thresholdCaption: threshold
				? {
						title: t.thresholdTitle,
						takeaway: labels.threshold.description(threshold, threshold.readouts[50]!)
					}
				: null,
			calibration,
			reliabilityCaption: calibration
				? {
						title: binary ? t.reliabilityTitleBinary : t.reliabilityTitleTopLabel,
						takeaway: t.reliabilityTakeaway({ ece: calibration.eceText })
					}
				: null,
			labels
		};
		return this.views;
	}

	private handleFilter(event: CustomEvent<{ readonly classFilter: number | null }>): void {
		if (setModelResultsUi(this.modelNum, { classFilter: event.detail.classFilter })) flushNow();
	}

	private handleThreshold(event: CustomEvent<{ readonly index: number }>): void {
		setModelResultsUi(this.modelNum, { thresholdIndex: event.detail.index });
	}

	private handleRetry(): void {
		void retryModelResults(this.modelNum);
	}

	private renderModelsLink(message: string): TemplateResult {
		const t = this.text.value;
		return html`
			<div class="results-status">
				<p>${message}</p>
				<p><a href="/models">${t.modelsLink}</a></p>
			</div>
		`;
	}

	private metricTile(observation: ResultObservation, href: string): TemplateResult {
		const t = this.text.value;
		return html`<li class="metric-tile">
			<a
				class="metric-tile-help-link"
				href=${href}
				aria-label=${t.understandMetricFor({ metric: observation.label })}>
				${t.understandMetric}${metricTileHelpIcon}
			</a>
			<div class="metric-tile-value">${this.value(observation)}</div>
			<div class="metric-tile-label">${observation.label}</div>
		</li>`;
	}

	private value(observation: ResultObservation, tabIndex = 0): TemplateResult | string {
		const formatted = this.numeric(observation.value, observation.unit, observation.reason);
		return formatted.kind === 'number'
			? renderResultMetric(
					observation.id,
					formatted.text,
					{ name: observation.exactLabel ?? observation.label, ...formatted.exact },
					tabIndex
				)
			: formatted.text;
	}

	private cell(observation: ResultObservation, tabIndex: number) {
		const className =
			observation.value == null || !Number.isFinite(observation.value)
				? 'cell-note'
				: observation.unit === 'percent'
					? 'cell-percentage'
					: observation.unit === 'count'
						? 'cell-count'
						: 'cell-float';
		return html`<td class=${className}>${this.value(observation, tabIndex)}</td>`;
	}

	private metricRows(rows: readonly ResultObservation[], firstTabStop: number) {
		return repeat(
			rows,
			(row) => row.id,
			(row, index) =>
				html`<tr>
					<th scope="row" class="cell-label">${row.label}</th>
					${this.cell(row, index === firstTabStop ? 0 : -1)}
				</tr>`
		);
	}

	private renderSourceDistribution(resource: ModelResultsResource, sourceCount: number) {
		const t = this.text.value;
		const profile = resource.targetProfile;
		const classes: [string, number][] =
			profile?.type === 'categorical'
				? Object.entries(profile.categoryCounts ?? {})
				: profile?.type === 'boolean'
					? [
							[profile.lexicon?.[0] || t.detailTrue, profile.trueCount],
							[profile.lexicon?.[1] || t.detailFalse, profile.falseCount]
						]
					: [];
		const count = classes.reduce((sum, [, rows]) => sum + rows, 0);
		if (
			count <= 0 ||
			count > sourceCount ||
			classes.some(([, rows]) => !Number.isSafeInteger(rows) || rows < 0)
		) {
			return html`<p>${t.detailSourceDistributionUnavailable}</p>`;
		}
		return html`<div
				class="table-region"
				role="region"
				tabindex="0"
				aria-labelledby="source-class-caption">
				<table
					class="table table-compact results-evidence-table"
					@focusin=${focusResultTableMetric}
					@keydown=${moveResultTableMetric}>
					<caption id="source-class-caption">
						${t.detailSourceClassDistribution}
					</caption>
					<thead>
						<tr>
							<th scope="col">${t.classHeading}</th>
							<th scope="col">${t.matrixRows}</th>
							<th scope="col">${t.detailProportion}</th>
						</tr>
					</thead>
					<tbody>
						${repeat(
							classes,
							([name]) => name,
							([name, rows], index) =>
								html`<tr>
									<th scope="row" class="cell-label">${name}</th>
									${this.cell(
										{
											id: `source-class-${index}`,
											label: t.detailSourceRows({ label: name }),
											value: rows,
											unit: 'count'
										},
										index === 0 ? 0 : -1
									)}
									${this.cell(
										{
											id: `source-share-${index}`,
											label: t.detailSourceShare({ label: name }),
											value: rows / count,
											unit: 'percent'
										},
										-1
									)}
								</tr>`
						)}
					</tbody>
				</table>
			</div>
			${count < sourceCount ? html`<p>${t.detailSourceExcluded}</p>` : nothing}`;
	}

	private optionValue(name: string, value: HyperparameterValue): string {
		const t = this.text.value as Messages & Record<`opt.${string}`, string>;
		const choice = t[`opt.${name}.choice.${String(value)}`];
		if (choice) return choice;
		if (value === null) return t.detailNone;
		if (typeof value === 'boolean') return value ? t.detailYes : t.detailNo;
		if (typeof value === 'number') {
			return this.format.value.number(value, { maximumSignificantDigits: 21 });
		}
		if (typeof value === 'string') return value;
		return new Intl.ListFormat($locale.get()).format(
			value.map((item) => this.format.value.number(item))
		);
	}

	private renderHyperparameters(model: ModelRecord, resource: ModelResultsResource) {
		const t = this.text.value as Messages & Record<`opt.${string}`, string>;
		const dataset = this.appState.value.dataset;
		const overrides = model.hyperparameters.values;
		const modelId = model.modelId;
		const document = modelId && isClassifierId(modelId) ? getModelDocument(modelId) : null;
		const canResolveDefaults =
			document &&
			dataset &&
			resource.evaluation &&
			typeof WEB_ML_RUNTIME_REVISION !== 'undefined' &&
			resource.webMlRevision === WEB_ML_RUNTIME_REVISION;
		let options = Object.entries(overrides);
		let defaultsKnown = false;
		if (canResolveDefaults) {
			const { effective, issues } = normaliseModelOptions(document, overrides, {
				rowCount: dataset.rowCount,
				classCount: resource.evaluation!.classLabels.length
			});
			if (issues.length === 0) {
				defaultsKnown = true;
				options = document.options.flatMap(({ name }) => {
					const policy = getOptionPolicy(document.id, name);
					const value = effective[name];
					return policy &&
						policy.kind !== 'alias' &&
						policy.kind !== 'hidden' &&
						value !== undefined &&
						(!policy.activeWhen || policy.activeWhen(effective))
						? [[name, value] as [string, HyperparameterValue]]
						: [];
				});
			}
		}

		return html`
			${options.length > 0
				? html`<div
						class="table-region"
						role="region"
						tabindex="0"
						aria-labelledby="hyperparameter-caption">
						<table class="table table-compact">
							<caption id="hyperparameter-caption" class="visually-hidden">
								${t.detailHyperparameters}
							</caption>
							<thead>
								<tr>
									<th scope="col">${t.detailHyperparameter}</th>
									<th scope="col">${t.detailSelectedValue}</th>
								</tr>
							</thead>
							<tbody>
								${repeat(
									options,
									([name]) => name,
									([name, value]) =>
										html`<tr>
											<th scope="row">${t[`opt.${name}.name`] ?? name}</th>
											<td>${this.optionValue(name, value)}</td>
										</tr>`
								)}
							</tbody>
						</table>
					</div>`
				: defaultsKnown
					? t.detailNone
					: nothing}
			${defaultsKnown ? nothing : html`<p>${t.detailDefaultsUnavailable}</p>`}
		`;
	}

	private renderTrainingDetails(
		model: ModelRecord,
		resource: ModelResultsResource
	): TemplateResult {
		const t = this.text.value;
		const number = this.format.value.number;
		const format = createResultsFormatters(this.format.value);
		const activeDataset = this.appState.value.dataset;
		const dataset = activeDataset?.id === resource.identity.datasetId ? activeDataset : null;
		const target = resource.identity.target;
		const column = dataset?.columns.find((candidate) => candidate.name === target);
		const evaluation = resource.evaluation;
		const protocol = evaluation?.protocol;
		const setup = model.trainingSetup;
		const oneShot = protocol ? protocol.kind === 'one_shot' : setup?.type === 'one_shot';
		const folds =
			protocol?.kind === 'cross_validation'
				? protocol.folds
				: setup?.type === 'nested_cv'
					? setup.outerFolds
					: null;
		const testRatio =
			protocol?.kind === 'one_shot'
				? protocol.testRatio
				: setup?.type === 'one_shot'
					? setup.testRatio
					: null;
		const strategy =
			oneShot && testRatio !== null
				? t.detailOneShot({ ratio: format.percent(testRatio) })
				: folds !== null
					? t.detailCrossValidation({ folds: number(folds) })
					: t.detailUnavailable;
		const partition = evaluation?.partitions[0];
		const trainRows =
			evaluation && !oneShot
				? html`<ul>
							${repeat(
								evaluation.partitions,
								(fold) => fold.index,
								(fold) => {
									const label = t.detailFold({ fold: number(fold.index + 1) });
									return html`<li>
										${label}:
										${this.value({
											id: `train-${fold.index}`,
											label: t.foldObservation({
												partition: label,
												metric: t.detailTrainingRows
											}),
											unit: 'count',
											value: fold.trainSampleCount
										})}
										${t.rowUnit(fold.trainSampleCount)}
									</li>`;
								}
							)}
						</ul>
						<p>${t.detailOverlap}</p>`
				: this.value({
						id: 'train-count',
						label: t.detailTrainingRows,
						unit: 'count',
						value: partition?.trainSampleCount
					});
		return html`
			<details class="training-summary">
				<summary id="training-details-label">${t.trainingDetails}</summary>
				<dl class="description-list" aria-labelledby="training-details-label">
					<dt>${t.detailDataset}</dt>
					<dd class="training-value">
						<span>${dataset?.name ?? t.detailUnavailable}</span>${dataset
							? html`<span class="training-actions">
									${dataset.sampleId
										? html`<button
												type="button"
												class="btn btn-small"
												@click=${(event: Event) =>
													this.openDatasheet(
														resource.identity,
														dataset.sampleId!,
														dataset.name,
														event.currentTarget as HTMLElement
													)}>
												${t.datasheet}
											</button>`
										: nothing}
									<a class="btn btn-small" href="/data">${t.datasetPreview}</a>
								</span>`
							: nothing}
					</dd>
					<dt>${t.detailModel}</dt>
					<dd class="training-value">
						<span>${this.modelName(model) || t.detailUnavailable}</span>${model.modelId
							? html`<span class="training-actions"
									><button
										type="button"
										class="btn btn-small"
										@click=${(event: Event) => {
											(event.currentTarget as HTMLElement).focus({
												preventScroll: true
											});
											this.dispatchEvent(
												new CustomEvent('app-model-description-open', {
													detail: {
														modelId: model.modelId,
														name: this.modelName(model)
													},
													bubbles: false,
													composed: false
												})
											);
										}}>
										${t.modelDescription}
									</button></span
								>`
							: nothing}
						${this.modelDescriptionError
							? html`<p class="notification notification-alert" role="alert">
									${this.modelDescriptionError}
								</p>`
							: nothing}
					</dd>
					<dt>${t.detailSourceRecords}</dt>
					<dd>
						${this.value({
							id: 'source-count',
							label: t.detailSourceRecords,
							unit: 'count',
							value: dataset?.rowCount
						})}
					</dd>
					<dt>${t.detailTarget}</dt>
					<dd>
						<p>
							<strong>${target}</strong>${column?.type === 'boolean' ||
							column?.type === 'categorical'
								? html`<span class="chiclet"
										>${column.type === 'boolean'
											? t.detailBoolean
											: t.detailCategorical}</span
									>`
								: nothing}
						</p>
						${this.renderSourceDistribution(resource, dataset?.rowCount ?? 0)}
					</dd>
					<dt>${t.detailFeatures}</dt>
					<dd>
						${model.features.length > 0
							? html`<ul class="selected-features">
									${repeat(
										model.features,
										(feature) => feature,
										(feature) => html`<li>${feature}</li>`
									)}
								</ul>`
							: t.detailUnavailable}
					</dd>
					<dt>${t.detailStrategy}</dt>
					<dd>${strategy}</dd>
					<dt>${t.detailHyperparameters}</dt>
					<dd>${this.renderHyperparameters(model, resource)}</dd>
					<dt>${t.detailTrainingRows}</dt>
					<dd>${trainRows}</dd>
					<dt>${t.detailHeldOutRows}</dt>
					<dd>
						${this.value({
							id: 'held-out-count',
							label: t.detailHeldOutRows,
							unit: 'count',
							value: oneShot
								? partition?.testSampleCount
								: evaluation?.pooled.test.sampleCount
						})}
					</dd>
				</dl>
			</details>
			<app-datasheet-dialog
				?open=${this.datasheetOpen}
				.invoker=${this.datasheetInvoker}
				.heading=${dataset?.name ?? ''}
				.content=${this.datasheetContent}
				.remoteSourceUrl=${this.datasheetSource}
				.offline=${!this.online.value}
				.status=${this.datasheetStatus}
				.labels=${{
					retry: t.retry,
					remoteNoticeBefore: t.datasheetRemoteBefore,
					remoteNoticeAfter: t.datasheetRemoteAfter,
					remoteOfflineNote: t.datasheetOfflineNote
				}}
				close-label=${t.closeModal}
				@app-datasheet-dialog-close=${() => {
					this.datasheetOpen = false;
					this.datasheetSequence++;
				}}
				@app-datasheet-dialog-retry=${() => {
					if (dataset?.sampleId) this.loadDatasheet(resource.identity, dataset.sampleId);
				}}></app-datasheet-dialog>
		`;
	}

	private openDatasheet(
		identity: TrainingRunIdentity,
		sampleId: string,
		_name: string,
		invoker: HTMLElement
	): void {
		this.datasheetInvoker = invoker;
		this.datasheetOpen = true;
		this.loadDatasheet(identity, sampleId);
	}

	private loadDatasheet(identity: TrainingRunIdentity, sampleId: string): void {
		const sequence = ++this.datasheetSequence;
		this.datasheetStatus = 'loading';
		this.datasheetContent = null;
		this.datasheetSource = null;
		const current = () =>
			this.isConnected &&
			this.datasheetOpen &&
			sequence === this.datasheetSequence &&
			!!this.runIdentity &&
			sameTrainingRun(identity, this.runIdentity) &&
			this.appState.value.dataset?.id === identity.datasetId &&
			this.appState.value.dataset.sampleId === sampleId;
		void Promise.all([loadSampleDescriptor(sampleId), loadSampleDatasheet(sampleId)])
			.then(([descriptor, content]) => {
				if (!current()) return;
				this.datasheetContent = content;
				this.datasheetSource =
					descriptor.files?.csvOrigin === 'remote' &&
					typeof descriptor.files.csv === 'string'
						? descriptor.files.csv
						: null;
				this.datasheetStatus = 'ready';
			})
			.catch(() => {
				if (current()) this.datasheetStatus = 'error';
			});
	}

	private observation(
		id: string,
		label: string,
		unit: MetricUnit,
		metric: StoredMetric,
		exactLabel: string
	): ResultObservation {
		return metric.available
			? { id, label, value: metric.value, unit, exactLabel }
			: {
					id,
					label,
					value: null,
					unit,
					reason: availabilityMessages(this.text.value)[metric.reason]
				};
	}

	private renderOverview(evaluation: StoredEvaluation, calibrationMetric: ResultObservation) {
		const t = this.text.value;
		const testSplit = evaluation.protocol.kind === 'one_shot';
		const scope = testSplit ? t.testSplitObservation : t.pooledObservation;
		const report = evaluation.pooled.test;
		const baseline = evaluation.pooled.baselines.mostFrequent.accuracy;
		const gap = trainTestGapWarning(evaluation);
		const balancedAccuracy = scope({ metric: t.balancedAccuracy });
		const macroF1 = scope({ metric: t.macroF1 });
		const classification = [
			{
				id: 'accuracy',
				label: t.accuracy,
				exactLabel: scope({ metric: t.accuracy }),
				value: report.accuracy,
				unit: 'percent'
			},
			{
				id: 'bal',
				label: t.balancedAccuracyRow,
				exactLabel: balancedAccuracy,
				value: report.balancedAccuracy,
				unit: 'percent'
			},
			{
				id: 'macro',
				label: t.macroF1,
				exactLabel: macroF1,
				value: report.macroF1,
				unit: 'percent'
			},
			this.observation(
				'mcc',
				t.metricMcc,
				'decimal',
				report.mcc,
				scope({ metric: t.metricMcc })
			),
			{
				id: 'majority-accuracy',
				label: t.majorityAccuracy,
				value: baseline,
				unit: 'percent'
			},
			{
				id: 'majority-difference',
				label: t.majorityDifference,
				value: report.accuracy - baseline,
				unit: 'signedPoints'
			}
		] satisfies ResultObservation[];
		const ranking = [
			this.observation(
				'roc',
				t.metricRocAuc,
				'percent',
				report.rocAuc,
				scope({ metric: t.metricRocAuc })
			),
			this.observation(
				'ap',
				t.metricAveragePrecision,
				'percent',
				report.averagePrecision,
				scope({ metric: t.metricAveragePrecision })
			)
		];
		const probability = [
			this.observation(
				'log-loss',
				t.metricLogLoss,
				'decimal',
				report.logLoss,
				scope({ metric: t.metricLogLoss })
			),
			this.observation(
				'brier',
				t.metricBrier,
				'decimal',
				report.brier,
				scope({ metric: t.metricBrier })
			),
			{
				...calibrationMetric,
				id: 'ece',
				exactLabel: scope({ metric: t.metricEce })
			}
		] satisfies ResultObservation[];
		const summary = html`<ui-tooltip>
				<a
					class="help-link"
					href=${HELP_ROUTES.understandingResults}
					aria-describedby="results-help-tip"
					>${t.resultsHelp}</a
				>
				<span class="help-tooltip" slot="tooltip" id="results-help-tip" role="tooltip"
					>${t.resultsHelpSummary}</span
				>
			</ui-tooltip>
			<ul class="metric-tiles" role="list">
				${this.metricTile(
					{
						...classification[1]!,
						id: 'headline-balanced-accuracy',
						label: balancedAccuracy
					},
					HELP_ROUTES.balancedAccuracy
				)}
				${this.metricTile(
					{
						...classification[2]!,
						id: 'headline-macro-f1',
						label: macroF1
					},
					HELP_ROUTES.macroF1
				)}
			</ul>
			${gap
				? html`<div class="notification notification-alert result-gap-warning">
						<p class="notification-text"><strong>${t.gapTitle}</strong></p>
						<dl class="result-gap">
							<div>
								<dt>${t.gapFitted}</dt>
								<dd>
									${this.value({
										id: 'gap-fitted',
										label: t.gapFitted,
										value: gap.fitted,
										unit: 'percent'
									})}
								</dd>
							</div>
							<div>
								<dt>${t.gapHeldOut}</dt>
								<dd>
									${this.value({
										id: 'gap-held-out',
										label: t.gapHeldOut,
										value: gap.heldOut,
										unit: 'percent'
									})}
								</dd>
							</div>
							<div>
								<dt>${t.gapPoints}</dt>
								<dd>
									${this.value({
										id: 'gap-points',
										label: t.gapPoints,
										value: gap.gap,
										unit: 'points'
									})}
								</dd>
							</div>
						</dl>
					</div>`
				: nothing}`;
		return this.renderSection(
			'overview',
			t.overviewHeading,
			testSplit ? t.overviewDescriptionOneShot : t.overviewDescriptionCv,
			summary,
			() =>
				html`<div
					class="table-region classification-performance"
					role="region"
					tabindex="0"
					aria-labelledby="classification-caption">
					<table
						class="table table-compact results-evidence-table"
						@focusin=${focusResultTableMetric}
						@keydown=${moveResultTableMetric}>
						<caption id="classification-caption">
							${t.classificationPerformance}
						</caption>
						<tbody>
							${this.metricRows(classification, 0)}
						</tbody>
						<tbody data-comparison-detail>
							<tr>
								<th scope="rowgroup" colspan="2" class="cell-subheading">
									${t.rankingPerformance}
								</th>
							</tr>
							${this.metricRows(ranking, -1)}
						</tbody>
						<tbody data-comparison-detail>
							<tr>
								<th scope="rowgroup" colspan="2" class="cell-subheading">
									${t.probabilityQuality}
								</th>
							</tr>
							${this.metricRows(probability, -1)}
						</tbody>
					</table>
				</div>`
		);
	}

	private renderFoldDetails(
		evaluation: StoredEvaluation,
		resource: ModelResultsResource,
		model: ModelRecord,
		foldStrip: FoldStripView
	) {
		const t = this.text.value;
		const oneShot = evaluation.protocol.kind === 'one_shot';
		const spread = foldSummary(evaluation.partitions.map((fold) => fold.test.balancedAccuracy));
		const timingLabel = oneShot ? t.foldTimeOneShot : t.foldTimeCrossValidation;
		const metrics: ResultObservation[] = [];
		if (!oneShot) {
			metrics.push(
				{
					id: 'fold-mean',
					label: t.foldMeanBalancedAccuracy,
					value: spread.mean,
					unit: 'percent'
				},
				{ id: 'fold-sd', label: t.foldSdLabel, value: spread.sd, unit: 'points' },
				{ id: 'fold-iqr', label: t.foldIqrLabel, value: spread.iqr, unit: 'points' },
				{
					id: 'fit-score',
					label: t.timeCrossValidation,
					unit: 'seconds',
					value: evaluation.partitions.reduce((sum, fold) => sum + fold.durationMs, 0)
				}
			);
		}
		metrics.push({
			id: 'elapsed',
			label: t.elapsedTime,
			value: resource.durationMs ?? model.durationMs,
			unit: 'seconds'
		});
		for (const reference of foldStrip.baselines) {
			metrics.push({
				id: `baseline-${reference.id}`,
				label: t.foldBaselineReference({ label: reference.label }),
				value: reference.value,
				unit: 'percent'
			});
		}
		return html`<div
				class="table-region"
				role="region"
				tabindex="0"
				aria-labelledby="fold-table-caption">
				<table
					class="table table-compact results-evidence-table"
					@focusin=${focusResultTableMetric}
					@keydown=${moveResultTableMetric}>
					<caption id="fold-table-caption">
						${oneShot ? t.testSplitScoreAndTiming : t.scoresAndTimingPerFold}
					</caption>
					<thead>
						<tr>
							<th scope="col">
								${oneShot ? t.foldPartitionOneShot : t.foldIndexHeading}
							</th>
							<th scope="col">${t.foldScore}</th>
							<th scope="col">${timingLabel}</th>
						</tr>
					</thead>
					<tbody>
						${repeat(
							evaluation.partitions,
							(fold) => fold.index,
							(fold, index) => {
								const label = oneShot
									? t.foldPartitionOneShot
									: t.detailFold({
											fold: this.format.value.number(fold.index + 1)
										});
								return html`<tr>
									<th scope="row" class="cell-label">${label}</th>
									${this.cell(
										{
											id: `fold-score-${fold.index}`,
											label: t.foldObservation({
												partition: label,
												metric: t.balancedAccuracy
											}),
											value: fold.test.balancedAccuracy,
											unit: 'percent'
										},
										index === 0 ? 0 : -1
									)}
									${this.cell(
										{
											id: `fold-time-${fold.index}`,
											label: t.foldObservation({
												partition: label,
												metric: timingLabel
											}),
											value: fold.durationMs,
											unit: 'seconds'
										},
										-1
									)}
								</tr>`;
							}
						)}
					</tbody>
				</table>
			</div>
			<div
				class="table-region"
				role="region"
				tabindex="0"
				aria-labelledby="fold-summary-caption">
				<table
					class="table table-compact results-evidence-table"
					@focusin=${focusResultTableMetric}
					@keydown=${moveResultTableMetric}>
					<caption id="fold-summary-caption">
						${oneShot ? t.testSplitReferences : t.foldSummaryAndReferences}
					</caption>
					<tbody>
						${this.metricRows(
							metrics,
							metrics.findIndex(
								({ value }) => value != null && Number.isFinite(value)
							)
						)}
					</tbody>
				</table>
			</div>`;
	}

	private renderSection(
		id: ResultSection,
		label: string,
		description: string,
		summary: TemplateResult | typeof nothing,
		details: () => TemplateResult | typeof nothing
	) {
		const t = this.text.value;
		const open = this.expanded.has(id);
		const detailId = `${id}-details`;
		const headingId = `${id}-heading`;
		const heading =
			this.headingLevel === 2
				? html`<h2 class="results-section-title" id=${headingId}>${label}</h2>`
				: html`<h3 class="results-section-title" id=${headingId}>${label}</h3>`;
		return html`<section class="results-section" id=${id} aria-labelledby=${headingId}>
			<header class="results-section-header">
				${heading}
				<p class="results-section-description">${description}</p>
				<div class="results-section-actions">
					<button
						type="button"
						class="btn"
						aria-expanded=${String(open)}
						aria-controls=${open ? detailId : nothing}
						aria-label=${open
							? t.hideDetailsFor({ section: label })
							: t.showDetailsFor({ section: label })}
						@click=${(event: Event) =>
							this.toggleSection(id, event.currentTarget as HTMLButtonElement)}>
						${open ? t.hideDetails : t.showDetails}
					</button>
				</div>
			</header>
			<div class="results-section-summary">${summary}</div>
			${open
				? html`<div class="results-section-details" id=${detailId}>${details()}</div>`
				: nothing}
		</section>`;
	}

	private renderImportance(model: ModelRecord, evaluation: StoredEvaluation) {
		const t = this.text.value;
		const format = createResultsFormatters(this.format.value);
		const colour =
			modelSwatchAssignments(this.appState.value).colours.get(model.num) ?? MODEL_COLORS[0];
		const run = {
			num: model.num,
			label: this.modelName(model),
			modelColor: colour,
			evaluation
		};
		const status = importanceModelStatus(run);
		const message =
			status === 'legacy'
				? t.importanceLegacy
				: status === 'below-baseline'
					? t.importanceBelowBaseline
					: t.importanceUnavailable;
		if (status !== 'eligible')
			return this.renderSection(
				'feature-importance',
				t.importanceHeading,
				t.importanceDescription,
				html`<p>${message}</p>`,
				() => nothing
			);
		const view = buildImportanceComparison([run], {
			sort: 'average',
			share: false,
			showAll: false,
			ropeWidth: 0,
			featureLimit: 5,
			orderByRawMean: true
		});
		const variation =
			view.evaluatedOn === 'single-holdout'
				? t.importanceShuffleNoise
				: t.importanceFoldVariation;
		const table = numberedImportanceTable(
			view,
			this.format.value,
			{
				notApplicable: t.detailUnavailable,
				noUnits: t.noUnits,
				percentUnit: t.percentUnit,
				shortPercentagePoints: t.percentagePointAbbr,
				percentagePoints: t.percentagePoints,
				rowUnit: t.rowUnit,
				secondUnit: t.secondUnit,
				caption: t.importanceTable,
				feature: t.importanceFeature,
				drop: t.importanceDrop,
				variation,
				unavailable: t.detailUnavailable
			},
			$locale.get()
		);
		const labels = {
			...DEFAULT_IMPORTANCE_COMPARISON_LABELS,
			caption: t.importanceCaption,
			chartLabel: t.importanceCaption,
			legend: t.importanceLegend,
			axisDrop: t.importanceAxis,
			noEffect: t.importanceNoEffect,
			fewerShuffles: t.importanceFewerShuffles,
			description: () => `${t.importanceCaption}. ${variation}.`
		};
		return this.renderSection(
			'feature-importance',
			t.importanceHeading,
			t.importanceDescription,
			html`<app-importance-comparison
					.presentation=${'comparison-summary'}
					.view=${view}
					.share=${false}
					.formatDrop=${format.signedPoints}
					.formatSpread=${format.points}
					.formatShare=${format.percent}
					.labels=${labels}></app-importance-comparison>
				<p>${variation}</p>`,
			() =>
				html`<app-comparison-metric-table
					.columns=${table.columns}
					.groups=${table.groups}
					.caption=${table.caption}
					.rowHeading=${table.rowHeading}></app-comparison-metric-table>`
		);
	}

	private toggleSection(id: ResultSection, button: HTMLButtonElement): void {
		const expanded = new Set(this.expanded);
		if (expanded.delete(id)) {
			const focused = this.shadowRoot?.activeElement;
			if (focused && this.renderRoot.querySelector(`#${id}-details`)?.contains(focused)) {
				button.focus({ preventScroll: true });
			}
		} else {
			expanded.add(id);
		}
		this.expanded = expanded;
	}

	override render() {
		const t = this.text.value;
		const model = this.model;
		if (!model || !this.viewed) return html`<p class="results-status">${t.empty}</p>`;
		const expected = currentResultIdentity(this.modelNum);
		if (!expected) return this.renderModelsLink(t.lost);
		const resource = this.resources.value[this.modelNum];
		if (
			!resource ||
			!sameTrainingRun(expected, resource.identity) ||
			resource.status === 'idle' ||
			resource.status === 'loading'
		) {
			return html`<div class="results-status">
				<progress aria-label=${t.loading}></progress>
			</div>`;
		}
		if (resource.status === 'legacy') {
			return keyed(
				this.runIdentity,
				html`
					${this.renderTrainingDetails(model, resource)}
					${this.renderModelsLink(t.legacy)}
				`
			);
		}
		if (resource.status === 'lost') return this.renderModelsLink(t.lost);
		if (resource.status === 'error' || !resource.evaluation) {
			return html`
				<div class="results-status notification notification-alert">
					<p class="notification-text" role="alert">${t.readError}</p>
					<button type="button" class="btn" @click=${this.handleRetry}>${t.retry}</button>
				</div>
			`;
		}
		const evaluation = resource.evaluation;
		const views = this.buildViews(model, evaluation, resource);
		const { labels } = views;
		const preferences = this.preferences();
		const formatter = createResultsFormatters(this.format.value);
		const oneShot = evaluation.protocol.kind === 'one_shot';
		const binary = evaluation.classLabels.length === 2;
		const explorer = (presentation: 'summary' | 'details') =>
			html`<app-threshold-explorer
				.presentation=${presentation}
				.explorer=${views.threshold}
				.thresholdIndex=${preferences.thresholdIndex}
				.caption=${views.thresholdCaption}
				.formatPercent=${formatter.percent}
				.formatCount=${formatter.count}
				.labels=${labels.threshold}
				@app-threshold-change=${this.handleThreshold}></app-threshold-explorer>`;
		const calibrationMetric: ResultObservation = {
			id: 'calibration-ece',
			label: t.metricEce,
			value: views.calibration?.ece,
			unit: 'percent',
			reason: labels.reliability.unavailable
		};

		return keyed(
			this.runIdentity,
			html`
				${this.renderTrainingDetails(model, resource)}
				${this.renderOverview(evaluation, calibrationMetric)}
				${this.renderSection(
					'folds',
					t.foldHeading,
					t.foldDescription,
					html`<app-fold-strip
						.presentation=${'single-model-summary'}
						.series=${views.foldStrip.series}
						.baselines=${views.foldStrip.baselines}
						.caption=${views.foldCaption}
						.formatPercent=${formatter.percent}
						.labels=${labels.foldStrip}></app-fold-strip>`,
					() => this.renderFoldDetails(evaluation, resource, model, views.foldStrip)
				)}
				${this.renderSection(
					'predictions',
					t.predictionsHeading,
					t.predictionsDescription,
					html`<app-confusion-matrix
						.matrix=${views.matrix}
						.classFilter=${preferences.classFilter}
						.labels=${labels.matrix}
						@app-confusion-filter-change=${this.handleFilter}></app-confusion-matrix>`,
					() => html`
						${binary
							? html`<app-confusion-flowchart
									.flow=${views.flow}
									.caption=${{
										title: t.flowchartTitle,
										takeaway: t.flowchartDescription
									}}
									.labels=${labels.flowchart}></app-confusion-flowchart>`
							: html`<app-classee-strips
									.tablePresentation=${'inline'}
									.strips=${views.classee}
									.caption=${views.classeeCaption}
									.formatCount=${formatter.count}
									.labels=${labels.classee}></app-classee-strips>`}
						<app-class-metrics-table
							.rows=${views.classRows}
							.labels=${labels.classTable}></app-class-metrics-table>
					`
				)}
				${binary
					? this.renderSection(
							'threshold',
							t.thresholdHeading,
							t.thresholdPurpose,
							explorer('summary'),
							() => explorer('details')
						)
					: nothing}
				${this.renderSection(
					'calibration',
					t.calibrationHeading,
					t.calibrationPurpose,
					html`<ul class="metric-tiles" role="list">
						${this.metricTile(calibrationMetric, HELP_ROUTES.expectedCalibrationError)}
					</ul>`,
					() =>
						html`<app-reliability-diagram
							.tablePresentation=${'inline'}
							.calibration=${views.calibration}
							.caption=${views.reliabilityCaption}
							.formatPercent=${formatter.percent}
							.formatCount=${formatter.count}
							.labels=${labels.reliability}></app-reliability-diagram>`
				)}
				${this.renderImportance(model, evaluation)}
			`
		);
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-model-results': AppModelResults;
	}
}
