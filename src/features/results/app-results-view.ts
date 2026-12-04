import { count, params } from '@nanostores/i18n';
import { StoreController } from '@nanostores/lit';
import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { keyed } from 'lit/directives/keyed.js';
import { live } from 'lit/directives/live.js';
import { $format, $locale, i18n } from '../../i18n';
import { $appState, setComparisonUi } from '../../stores/app.store';
import { $canCompare } from '../../stores/predicates';
import {
	comparisonOwner,
	ropeFractionToPoints,
	ropePointsToFraction
} from '../../stores/comparison-preferences';
import {
	$comparison,
	$ropeAnalysis,
	clearRopeAnalysis,
	loadComparisonResults,
	requestComparisonAnalysis,
	retryComparisonAnalysis,
	retryComparisonResults,
	selectComparisonModels,
	type SavedRunComparisonProjection
} from '../../stores/comparison.store';
import { pageHeaderStyles } from '../../styles/page-header.styles';
import { notificationStyles } from '../../styles/notification.styles';
import { buttonStyles } from '../../styles/button.styles';
import { helpLinkStyles } from '../../styles/help-link.styles';
import '../../components/ui-tooltip';
import { resultsStyles } from '../../styles/results.styles';
import { metricTileStyles } from '../../styles/metric-tile.styles';
import { metricTileHelpIcon } from '../../styles/metric-tile-help-icon';
import { HELP_ROUTES } from '../../router/help-routes';
import { renderResultMetric } from './result-metric-value';
import type { ComparisonUi, ImportanceSort } from '../../types/state';
import type { ComparisonMetricTableData } from './app-comparison-metric-table';
import type {
	ComparisonControlModelOption,
	ComparisonSelectionChangeDetail
} from './app-comparison-model-selector';
import type { ModelPairChangeDetail } from './app-model-pair-picker';
import type { ConfusionDeltaFilterChangeDetail } from './app-confusion-delta';
import {
	buildFoldStripView,
	createResultsFormatters,
	type FoldSeries,
	type BaselineMark
} from './results-view-model';
import './app-comparison-model-selector';
import './app-comparison-metric-table';
import {
	comparisonConfusionView,
	savedAgreementCounts,
	type ComparisonBlockedReason
} from './comparison-model';
import type { ClassErrorRowView } from './app-class-error-bars';
import { createComparisonEvidence, projectComparisonClassErrors } from './comparison-tables';
import './app-model-pair-picker';
import './app-fold-strip';
import './app-class-error-bars';
import './app-confusion-delta';
import './app-rope-bar';
import './app-instance-agreement';
import './app-importance-comparison';
import {
	buildImportanceComparison,
	type ImportanceComparisonView
} from './importance-comparison-view-model';
import { StickyHeaderController } from '../shell/sticky-header-controller';

const messages = i18n('app-results-view', {
	understandMetric: 'Understand Metric',
	understandAgreement: 'Understand Metric for Instance Agreement',
	title: 'Compare Results',
	description: 'Compare performance metrics across trained models.',
	comparisonHelp: 'Comparing models',
	comparisonHelpSummary:
		'Check which results can be compared and decide whether a difference is large enough to matter to you.',
	blocked: 'Train at least two models to compare their results.',
	modelsLink: 'Go to Models',
	loading: 'Loading model results…',
	legacy: 'This model was trained before detailed results were saved. Train it again to compare it.',
	lost: 'The saved results are no longer available. Train this model again.',
	error: 'The saved results could not be read.',
	retry: 'Retry',
	models: 'Models to compare',
	limit: 'Select up to eight models.',
	needSelection: 'Select at least two models to compare.',
	overviewTitle: 'Overview',
	overviewDescription:
		'Compare headline scores and evaluation methods across the selected models.',
	mixedRuns: 'Selected runs use different evaluations. Review each run’s evaluation method.',
	showSection: params<{ title: string }>('Show details for {title}'),
	hideSection: params<{ title: string }>('Hide details for {title}'),
	showDetails: 'Show details',
	hideDetails: 'Hide details',
	unavailableNote: params<{ reason: string }>('Unavailable · {reason}'),
	noUsableModel: 'No selected run has usable results.',
	differentContext: 'Select runs from the same dataset and target.',
	differentClassAxis: 'The selected runs use different class labels.',
	differentRows: 'The selected runs did not score the same held-out rows.',
	differentPartitions: 'This analysis needs matching held-out partitions.',
	matchingFolds: 'This analysis needs matching Cross-Validation folds.',
	measure: 'Measure',
	modelScores: 'Model scores',
	evaluationMethod: 'Evaluation method',
	oneShotTestSplit: 'One-Shot · test split',
	cvPooledHeldOut: 'Cross-Validation · pooled held-out',
	oneShotBasis: 'Test split',
	cvBasis: 'Pooled held-out',
	classificationPerformance: 'Classification Performance',
	rankingPerformance: 'Ranking Performance',
	probabilityQuality: 'Probability Quality',
	classificationCounts: 'Classification Counts',
	generalisationStability: 'Generalisation & Stability',
	bestValue: 'Highest comparable value',
	notApplicable: 'Not applicable',
	noFolds: 'One-Shot · no folds',
	noHeldOutRows: 'No held-out rows',
	foldSection: 'Fold Scores',
	foldSectionDescription: 'Compare held-out fold scores and recorded training times.',
	foldHeading: 'Balanced accuracy',
	foldSummary: 'Fold summary',
	durations: 'Durations',
	partitionDuration: 'Fit and scoring time by fold',
	classSection: 'Class Errors',
	classSectionDescription: 'Compare errors by actual class.',
	classTable: 'Held-out classification errors by actual class',
	heldOutSupport: 'Held-out rows',
	pairSection: 'Pairwise Comparison',
	pairDescription: 'Compare the selected models on the same held-out rows.',
	equivalenceSection: 'Practical Equivalence',
	equivalenceDescription: 'Compare paired fold scores within a chosen equivalence width.',
	equivalenceTable: 'Practical equivalence on matched folds',
	agreementSection: 'Instance Agreement',
	agreementSectionDescription: 'See how often models were correct on the same held-out rows.',
	agreementShare: 'Matched rows all selected models classified correctly',
	agreementTable: 'Held-out rows by number of correct models',
	agreementChart: 'How many models classified each held-out row correctly',
	importanceSection: 'Feature Importance',
	importanceSectionDescription: 'Compare how shuffling features changes held-out performance.',
	importanceDisplay: 'Feature importance display',
	importanceStatistic: 'Feature and statistic',
	importanceNegative: 'Shuffling helped',
	importanceConsistent: 'Consistent effect',
	noUnits: 'no units',
	percentUnit: 'percent',
	shortPercentagePoints: 'pp',
	percentagePoints: count({ one: 'percentage point', many: 'percentage points' }),
	rowUnit: count({ one: 'row', many: 'rows' }),
	secondUnit: count({ one: 'second', many: 'seconds' }),
	featureCount: params<{ value: string }>(
		count({ one: '{value} feature', many: '{value} features' })
	),
	titledValue: params<{ label: string; value: string }>('{label}: {value}'),
	reasonNotRequested: 'Not calculated for this run',
	reasonProbabilities: 'No saved probability estimates',
	reasonUnseenLabels: 'The held-out rows include classes the model never saw',
	reasonMissingClasses: 'The held-out rows do not include every class',
	reasonAllZero: 'Every target value is zero',
	reasonNegative: 'A target value is negative',
	reasonFewRows: 'Too few held-out rows',
	reasonSingleClass: 'The held-out rows contain only one class',
	modelColumn: 'Model',
	baseline: 'Baseline',
	unavailable: 'Unavailable',
	mostFrequent: 'Most frequent class',
	stratified: 'Random by class share',
	balancedAccuracy: 'Balanced accuracy',
	macroF1: 'Macro-F1',
	mcc: 'Matthews correlation coefficient (MCC)',
	accuracy: 'Accuracy',
	rocAuc: 'ROC-AUC',
	averagePrecision: 'Average precision',
	logLoss: 'Log loss',
	brier: 'Brier score',
	ece: 'Expected calibration error (ECE)',
	gap: 'Train–test balanced-accuracy gap',
	sd: 'Held-out fold standard deviation',
	iqr: 'Held-out fold interquartile range',
	falsePositives: 'False positives',
	falseNegatives: 'False negatives',
	errors: 'Held-out errors',
	fitDuration: 'One-Shot fit time',
	cvDuration: 'Fit and scoring time across folds',
	showData: 'Show data table',
	foldTitle: 'Held-out balanced accuracy by fold',
	foldXAxis: 'Balanced accuracy (%, higher is better)',
	foldInterval: 'Mean ± 1 SD',
	foldClamped: params<{ mean: string; sd: string }>(
		'Mean {mean} ± {sd} extends beyond the score range.'
	),
	foldDescription: params<{ values: string }>('Fold scores and baselines: {values}.'),
	numberedModel: params<{ n: string; label: string }>('{n} {label}'),
	foldLegend: 'Models',
	foldTable: 'Held-out balanced accuracy by fold',
	series: 'Model',
	partition: params<{ n: string }>('Fold {n}'),
	score: 'Balanced accuracy',
	time: 'Time',
	mean: 'Mean',
	standardDeviation: 'Standard deviation',
	classXAxis: 'Error rate (%, lower is better)',
	classYAxis: 'Actual class',
	errorCountHeading: 'Errors',
	errorCountCell: params<{ errors: string; total: string }>('{errors} of {total}'),
	classDescription: params<{ values: string }>('Class error rates and counts: {values}.'),
	selectionStatus: params<{ n: string }>('Comparison selection updated: {n} models.'),
	filterStatus: params<{ label: string }>('Showing {label}.'),
	targetTrue: params<{ target: string }>('True {target}'),
	targetPredicted: params<{ target: string }>('Predicted {target}'),
	class: 'Class',
	errorRate: 'Error rate',
	modelA: 'Model A',
	modelB: 'Model B',
	swap: 'Swap models A and B',
	order: params<{ a: string; b: string }>('Model A is {a}; Model B is {b}.'),
	confusion: params<{ a: string; b: string }>('Confusion differences: {a} minus {b}'),
	filter: 'True class',
	allClasses: 'Default classes',
	correct: 'correct',
	ropeWidth: 'Equivalence width (percentage points)',
	ropeInvalid: 'Enter a value from 0.1 to 10 in steps of 0.1.',
	ropeXAxis: 'Posterior probability (%)',
	frequencyHeading: 'Frequency',
	inHundred: params<{ n: string }>('{n} in 100'),
	inHundredUnit: 'in 100',
	modelHigher: params<{ label: string }>('{label} higher'),
	ropeDescription: params<{ a: string; b: string; values: string }>('{a} and {b}: {values}.'),
	ropeStatus: params<{ status: string; summary: string }>('{status} {summary}'),
	aHigher: 'A higher',
	equivalent: 'Practically equivalent',
	bHigher: 'B higher',
	ropeLoading: 'Analysing paired folds…',
	ropeUnavailable: 'At least two cross-validation folds are required.',
	ropeError: 'The comparison could not be analysed.',
	outcome: 'Outcome',
	probability: 'Probability',
	correctModels: 'Correct models',
	rowCount: 'Rows',
	agreementXAxis: params<{ n: string }>('Models correct (out of {n})'),
	agreementYAxis: 'Rows',
	shareHeading: 'Share (%)',
	agreementDescription: params<{ values: string }>('Agreement counts: {values}.'),
	bucket: params<{ n: string }>(count({ one: '{n} model correct', many: '{n} models correct' })),
	importanceSort: 'Order features by',
	importanceSortAverage: 'Average importance',
	importanceSortDisagreement: 'Disagreement between models',
	importanceSortAlphabetical: 'Name',
	importanceShare: 'Show each feature as a share of the model total',
	importanceLiveStatus: params<{ rows: string; mode: string }>(
		'Showing {rows} features as {mode}.'
	),
	importanceModeDrop: 'drops in balanced accuracy',
	importanceModeShare: 'shares of the model total',
	importanceLegend: 'Models in the importance comparison',
	importanceNotCompared: 'No better than guessing, so not compared.',
	importanceLegacy:
		'Trained before feature importance was saved, so not compared. Train it again to compare it.',
	importanceUnavailable: 'Feature importance could not be measured, so not compared.',
	importanceFewerShuffles: 'Fewer shuffles were used to save time.',
	importanceNoPositiveShare: 'No feature helped this model, so it has no shares.',
	importanceNoneBeatBaseline: 'No selected model beats guessing, so none is compared.',
	importanceNoneAvailable: 'No selected model has feature importance to compare.',
	importanceNoPositiveShareEmpty:
		'No feature helped any compared model, so there are no shares to show.',
	importanceChartLabel: 'Feature importance by model',
	importanceDescription: params<{ features: string; models: string; mode: string }>(
		'{features} features compared across {models} models as {mode}.'
	),
	importanceCaption: 'How much shuffling each column hurt the model',
	importanceAxisDrop: 'Drop in balanced accuracy (points)',
	importanceAxisShare: 'Share of total importance',
	importanceNoEffect: 'No reliable effect',
	importanceDisagreementFeature: params<{ feature: string }>('{feature} ≠'),
	importanceVariation: 'Whiskers show variation across folds.',
	importanceShuffleNoise: 'Whiskers show shuffle noise.',
	importanceSingleHoldout:
		'Measured on one held-out split, so treat small differences with care.',
	importanceOrderCaveat: 'Features with overlapping spread are not reliably ordered.',
	importanceShowAll: params<{ n: string }>('Show all {n} features'),
	importanceShowTop: params<{ n: string }>('Show top {n} features'),
	importanceTableCaption: 'Feature importance by model',
	importanceFeature: 'Feature',
	importanceModel: 'Model',
	importanceRank: 'Rank',
	importanceShareColumn: 'Share',
	importanceDrop: 'Mean drop',
	importanceVariationColumn: 'Variation across folds',
	importanceShuffleNoiseColumn: 'Shuffle noise',
	importanceHurt: 'Folds with a positive drop',
	importanceNote: 'Signal',
	importanceHurtIn: params<{ positive: string; folds: string }>('{positive} of {folds}'),
	importanceNoEffectNote: 'No reliable effect',
	importanceDisagreementNote: 'Models disagree',
	importanceNoEffectAndDisagreement: 'No reliable effect; models disagree',
	importanceNotUsed: 'Not used by this model',
	importanceNoShareCell: 'No share',
	importanceUnavailableCell: 'Unavailable',
	importanceNoneNote: 'None',
	importanceRankValue: params<{ n: string }>('#{n}')
});

type SectionId =
	| 'overview'
	| 'fold-scores'
	| 'class-errors'
	| 'pair'
	| 'practical-equivalence'
	| 'instance-agreement'
	| 'feature-importance';
type Format = ReturnType<typeof createResultsFormatters>;
type Evidence = ReturnType<typeof createComparisonEvidence>;

function evidenceTable(table: ComparisonMetricTableData, id?: string): TemplateResult {
	return html`<app-comparison-metric-table
		id=${ifDefined(id)}
		.columns=${table.columns}
		.groups=${table.groups}
		.caption=${table.caption}
		.rowHeading=${table.rowHeading}></app-comparison-metric-table>`;
}

/** Connected comparison route. */
@customElement('app-results-view')
export class AppResultsView extends LitElement {
	static override styles = [
		pageHeaderStyles,
		notificationStyles,
		buttonStyles,
		helpLinkStyles,
		resultsStyles,
		metricTileStyles,
		css`
			:host {
				display: block;
			}
			:host([hidden]) {
				display: none;
			}
			.page-body {
				margin: 0 2rem 2rem;
			}

			.results-section {
				margin-inline: 0;
			}
			.notification .icon {
				flex: none;
				inline-size: 1.5rem;
				block-size: 1.5rem;
			}
			.comparison-recovery,
			.results-section-details > * + * {
				margin-block-start: 1rem;
			}
		`
	];
	private readonly stickyHeader = new StickyHeaderController(this);
	private readonly app = new StoreController(this, $appState);
	private readonly canCompare = new StoreController(this, $canCompare);
	private readonly comparison = new StoreController(this, $comparison);
	private readonly analysis = new StoreController(this, $ropeAnalysis);
	private readonly format = new StoreController(this, $format);
	private readonly text = new StoreController(this, messages);
	private waiters = new Set<() => void>();
	@state() private accessor analysisKey = '';
	private pendingEffect: Promise<void> | null = null;
	@state() private accessor announcement = '';
	@state() private accessor opened = new Set<SectionId>();
	@state() private accessor invalidWidth = false;
	private ownerKey = '';

	/** Focuses the route heading without waiting for results. */
	async focusHeading(signal: AbortSignal): Promise<void> {
		if (signal.aborted || !this.isConnected) return;
		await this.updateComplete;
		if (!signal.aborted && this.isConnected)
			this.renderRoot
				.querySelector<HTMLElement>('.page-header > h1')
				?.focus({ preventScroll: true });
	}

	/** Waits for the initial resources and currently visible chart renders. */
	async whenSettled(): Promise<void> {
		await this.updateComplete;
		if (!this.isConnected || !this.canCompare.value) return;
		const context = this.app.value;
		const runs = JSON.stringify(
			context.models.map((model) => [
				model.num,
				model.createdAt,
				model.resultRevision,
				model.status
			])
		);
		let initialPair: string | null = null;
		const pairKey = () => this.pairKey() || null;
		const superseded = () =>
			!this.isConnected ||
			(initialPair !== null && pairKey() !== initialPair) ||
			this.app.value.dataset?.id !== context.dataset?.id ||
			this.app.value.target !== context.target ||
			this.app.value.comparisonContextEpoch !== context.comparisonContextEpoch ||
			JSON.stringify(
				this.app.value.models.map((model) => [
					model.num,
					model.createdAt,
					model.resultRevision,
					model.status
				])
			) !== runs;
		await this.pendingEffect;
		await this.updateComplete;
		if (superseded()) return;
		await new Promise<void>((resolve) => {
			const done = () => {
				this.waiters.delete(check);
				resolve();
			};
			const check = () => {
				initialPair ??= pairKey();
				if (
					superseded() ||
					(!this.pendingEffect &&
						!this.comparison.value?.candidates.some(
							(item) => item.status === 'loading'
						) &&
						(!this.pairKey() ||
							!['idle', 'loading'].includes(this.analysis.value.status)))
				)
					done();
			};
			this.waiters.add(check);
			check();
		});
		if (superseded()) return;
		await this.updateComplete;
		const charts = this.renderRoot.querySelectorAll<
			HTMLElement & { whenSettled(): Promise<void> }
		>(
			'app-fold-strip, app-class-error-bars, app-rope-bar, app-instance-agreement, app-importance-comparison'
		);
		let checkAbandoned: () => void = () => {};
		const abandoned = new Promise<void>((resolve) => {
			checkAbandoned = () => {
				if (superseded()) resolve();
			};
			this.waiters.add(checkAbandoned);
			checkAbandoned();
		});
		try {
			await Promise.race([
				Promise.all(Array.from(charts, (chart) => chart.whenSettled())),
				abandoned
			]);
		} finally {
			this.waiters.delete(checkAbandoned);
		}
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.pendingEffect = null;
		clearRopeAnalysis();
		this.analysisKey = '';
		this.ownerKey = '';
		this.opened = new Set();
		this.invalidWidth = false;
		for (const check of [...this.waiters]) check();
	}

	override willUpdate(): void {
		const ownerKey = JSON.stringify(this.comparison.value?.preferences.owner ?? null);
		if (ownerKey !== this.ownerKey) {
			this.ownerKey = ownerKey;
			this.opened = new Set();
			this.invalidWidth = false;
		}
	}

	override updated(): void {
		const app = this.app.value;
		const comparison = this.comparison.value;
		const effect = Promise.resolve().then(() => {
			if (this.pendingEffect !== effect) return;
			this.pendingEffect = null;
			if (
				this.isConnected &&
				app === this.app.value &&
				comparison === this.comparison.value
			) {
				this.updateResultResources();
			}
			for (const check of [...this.waiters]) check();
		});
		this.pendingEffect = effect;
	}

	private pairKey(): string {
		const data = this.comparison.value;
		if (!this.canCompare.value || !data?.pair || data.operations.practicalEquivalence)
			return '';
		return JSON.stringify([
			data.preferences.owner,
			...data.pair.map((model) => model.identity),
			data.preferences.ui.ropeWidth
		]);
	}

	private updateResultResources(): void {
		if (this.canCompare.value) void loadComparisonResults();
		const key = this.pairKey();
		if (key === this.analysisKey) return;
		this.analysisKey = key;
		this.invalidWidth = false;
		if (key) requestComparisonAnalysis();
		else clearRopeAnalysis();
	}

	private selectionChanged(event: CustomEvent<ComparisonSelectionChangeDetail>): void {
		this.announcement = this.text.value.selectionStatus({
			n: this.format.value.number(event.detail.selected.length)
		});
		const owner = comparisonOwner(this.app.value);
		if (owner) selectComparisonModels(owner, event.detail.selected);
	}
	private pairChanged(event: CustomEvent<ModelPairChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, event.detail);
	}
	private filterChanged(event: CustomEvent<ConfusionDeltaFilterChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, event.detail);
	}
	private updateChoice(patch: Partial<ComparisonUi>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, patch);
	}

	private widthChanged(event: Event): void {
		const input = event.currentTarget as HTMLInputElement;
		const width = input.validity.valid ? ropePointsToFraction(input.valueAsNumber) : null;
		this.invalidWidth = width === null;
		if (width !== null) this.updateChoice({ ropeWidth: width });
	}

	private retryAnalysis(): void {
		retryComparisonAnalysis();
	}
	private retryModel(event: Event): void {
		void retryComparisonResults(Number((event.currentTarget as HTMLButtonElement).value));
	}

	private importanceLabels(format: ReturnType<typeof createResultsFormatters>) {
		const t = this.text.value;
		const mode = (share: boolean) => (share ? t.importanceModeShare : t.importanceModeDrop);
		return {
			sort: t.importanceSort,
			sortAverage: t.importanceSortAverage,
			sortDisagreement: t.importanceSortDisagreement,
			sortAlphabetical: t.importanceSortAlphabetical,
			share: t.importanceShare,
			liveStatus: (
				view: ImportanceComparisonView,
				_sort: unknown,
				share: boolean,
				_showAll: boolean
			) =>
				t.importanceLiveStatus({
					rows: format.count(view.shownRowCount),
					mode: mode(share)
				}),
			legend: t.importanceLegend,
			notCompared: t.importanceNotCompared,
			legacy: t.importanceLegacy,
			unavailable: t.importanceUnavailable,
			fewerShuffles: t.importanceFewerShuffles,
			noPositiveShare: t.importanceNoPositiveShare,
			noneBeatBaseline: t.importanceNoneBeatBaseline,
			noneAvailable: t.importanceNoneAvailable,
			noPositiveShareEmpty: t.importanceNoPositiveShareEmpty,
			chartLabel: t.importanceChartLabel,
			description: (view: ImportanceComparisonView, share: boolean) =>
				t.importanceDescription({
					features: format.count(view.rows.length),
					models: format.count(
						view.models.filter((model) => model.status === 'eligible').length
					),
					mode: mode(share)
				}),
			caption: t.importanceCaption,
			axisDrop: t.importanceAxisDrop,
			axisShare: t.importanceAxisShare,
			noEffect: t.importanceNoEffect,
			disagreementFeature: (feature: string) => t.importanceDisagreementFeature({ feature }),
			variation: t.importanceVariation,
			shuffleNoise: t.importanceShuffleNoise,
			singleHoldoutNote: t.importanceSingleHoldout,
			orderCaveat: t.importanceOrderCaveat,
			showAll: (count: number) => t.importanceShowAll({ n: format.count(count) }),
			showTop: (count: number) => t.importanceShowTop({ n: format.count(count) }),
			showData: t.showData,
			tableCaption: t.importanceTableCaption,
			feature: t.importanceFeature,
			model: t.importanceModel,
			rank: t.importanceRank,
			shareCol: t.importanceShareColumn,
			drop: t.importanceDrop,
			variationCol: t.importanceVariationColumn,
			shuffleNoiseCol: t.importanceShuffleNoiseColumn,
			hurt: t.importanceHurt,
			note: t.importanceNote,
			hurtIn: (positive: number, folds: number) =>
				t.importanceHurtIn({
					positive: format.count(positive),
					folds: format.count(folds)
				}),
			noEffectNote: t.importanceNoEffectNote,
			disagreementNote: t.importanceDisagreementNote,
			noEffectAndDisagreement: t.importanceNoEffectAndDisagreement,
			notUsedByModel: t.importanceNotUsed,
			noPositiveShareCell: t.importanceNoShareCell,
			unavailableCell: t.importanceUnavailableCell,
			noneNote: t.importanceNoneNote
		};
	}

	private evidence(format: Format): Evidence {
		const t = this.text.value;
		return createComparisonEvidence(
			this.format.value,
			{
				...t,
				reasons: {
					'not-requested': t.reasonNotRequested,
					'probabilities-unavailable': t.reasonProbabilities,
					'unseen-validation-labels': t.reasonUnseenLabels,
					'undefined-for-validation-classes': t.reasonMissingClasses,
					'all-targets-zero': t.reasonAllZero,
					'negative-targets': t.reasonNegative,
					'not-applicable': t.notApplicable,
					'insufficient-degrees-of-freedom': t.reasonFewRows,
					'single-class': t.reasonSingleClass
				},
				featureCount: (n) => t.featureCount({ value: format.count(n) })(n),
				partition: (n) => t.partition({ n: format.count(n) }),
				modelHigher: (model) =>
					t.modelHigher({
						label: t.numberedModel({ n: format.count(model.num), label: model.label })
					}),
				inHundred: (n) => t.inHundred({ n: format.count(n) }),
				inHundredUnit: t.inHundredUnit,
				importanceHurtIn: (positive, folds) =>
					t.importanceHurtIn({
						positive: format.count(positive),
						folds: format.count(folds)
					}),
				percentUnit: t.percentUnit,
				percentagePoints: (n) => t.percentagePoints(Math.abs(n)),
				rowUnit: (n) => t.rowUnit(Math.abs(n)),
				secondUnit: (n) => t.secondUnit(Math.abs(n)),
				titledValue: (label, value) => t.titledValue({ label, value })
			},
			$locale.get()
		);
	}

	private reason(reason: ComparisonBlockedReason | null): string | undefined {
		const t = this.text.value;
		switch (reason) {
			case null:
				return undefined;
			case 'needs-two-models':
				return t.needSelection;
			case 'different-context':
				return t.differentContext;
			case 'different-class-axis':
				return t.differentClassAxis;
			case 'different-held-out-rows':
				return t.differentRows;
			case 'different-partitions':
				return t.differentPartitions;
			case 'different-protocol':
			case 'cross-validation-required':
				return t.matchingFolds;
			case 'no-eligible-importance':
				return t.importanceNoneAvailable;
			default:
				return t.noUsableModel;
		}
	}

	private renderNotice(message: string, type: 'alert' | 'info' = 'alert'): TemplateResult {
		return html`<div class=${`notification notification-${type}`}>
			<svg
				class="icon"
				aria-hidden="true"
				focusable="false"
				viewBox="0 0 24 24"
				fill="currentColor"
				fill-rule="evenodd">
				<path
					d="M13.3 2c1 .4 1.5 1.5 2.5 3.6l5 10c1 2 1.5 2.9 1.3 3.8a3 3 0 0 1-1.2 2q-1 .8-4 .6H7.1q-3.1.1-4-.5a3 3 0 0 1-1.3-2c-.2-1 .3-2 1.3-4l5-9.9q1.3-3 2.5-3.6a3 3 0 0 1 2.6 0M12 16.8a1.3 1.3 0 1 0 0 2.5 1.3 1.3 0 0 0 0-2.6m0-10.3a1 1 0 0 0-.9.5L11 8.1v4.8l.1 1a1 1 0 0 0 1.8 0l.1-1V8.1l-.1-1a1 1 0 0 0-.9-.6"></path>
			</svg>
			<p class="notification-text">${message}</p>
		</div>`;
	}

	private toggle(id: SectionId, button: HTMLButtonElement): void {
		const opened = new Set(this.opened);
		if (opened.has(id)) {
			const focused = this.shadowRoot?.activeElement;
			if (focused && this.shadowRoot?.getElementById(`${id}-details`)?.contains(focused)) {
				button.focus();
			}
			opened.delete(id);
		} else {
			opened.add(id);
		}
		this.opened = opened;
	}

	private section(
		id: SectionId,
		title: string,
		description: string,
		summary: TemplateResult | typeof nothing,
		details?: () => TemplateResult,
		unavailable?: string
	): TemplateResult {
		const t = this.text.value;
		const isOverview = id === 'overview';
		const canOpen = !unavailable && (isOverview || details !== undefined);
		const open = canOpen && this.opened.has(id);
		const controls =
			canOpen && isOverview ? 'overview-table' : open ? `${id}-details` : undefined;
		return html`<section class="results-section" id=${id} aria-labelledby=${`${id}-heading`}>
			<header class="results-section-header">
				<h2 class="results-section-title" id=${`${id}-heading`}>${title}</h2>
				<p class="results-section-description">${description}</p>
				<div class="results-section-actions">
					<button
						class="btn"
						type="button"
						aria-expanded=${String(open)}
						aria-controls=${ifDefined(controls)}
						aria-label=${open ? t.hideSection({ title }) : t.showSection({ title })}
						?disabled=${!canOpen}
						@click=${(event: Event) =>
							this.toggle(id, event.currentTarget as HTMLButtonElement)}>
						${open ? t.hideDetails : t.showDetails}
					</button>
				</div>
			</header>
			<div class="results-section-summary">
				${summary}${unavailable
					? this.renderNotice(t.unavailableNote({ reason: unavailable }))
					: nothing}
			</div>
			${open && details && !isOverview
				? html`<div class="results-section-details" id=${`${id}-details`}>
						${details()}
					</div>`
				: nothing}
		</section>`;
	}

	private modelOptions(data: SavedRunComparisonProjection): ComparisonControlModelOption[] {
		const t = this.text.value;
		return data.candidates.map((model) => ({
			num: model.num,
			label: model.label,
			color: model.modelColor,
			...(model.status === 'ready'
				? {}
				: {
						unavailableReason: t[model.status]
					})
		}));
	}

	private overview(
		data: SavedRunComparisonProjection,
		evidence: Evidence,
		options: readonly ComparisonControlModelOption[]
	): TemplateResult {
		const t = this.text.value;
		const table = evidence.overview(
			data.selectedModels,
			this.opened.has('overview'),
			!data.operations.overview.bestValue,
			!data.operations.overview.rocAucBestValue,
			options.filter(
				(option): option is typeof option & { unavailableReason: string } =>
					Boolean(option.unavailableReason) &&
					data.preferences.ui.selected.includes(option.num)
			)
		);
		return this.section(
			'overview',
			t.overviewTitle,
			t.overviewDescription,
			html` ${data.operations.mixedEvaluation
				? this.renderNotice(t.mixedRuns, 'info')
				: nothing}
			${evidenceTable(table, 'overview-table')}`
		);
	}

	private folds(
		data: SavedRunComparisonProjection,
		format: Format,
		evidence: Evidence
	): TemplateResult {
		const t = this.text.value;
		const views = data.operations.foldScores.models.map((model) => {
			const view = buildFoldStripView(
				{
					...model.evaluation,
					partitions: model.evaluation.partitions.toSorted((a, b) => a.index - b.index)
				},
				{ series: model.label, mostFrequent: t.mostFrequent, stratified: t.stratified },
				format
			);
			return {
				baselines: view.baselines,
				series: {
					...view.series[0]!,
					id: `model:${model.num}`,
					num: model.num,
					color: model.modelColor
				}
			};
		});
		const series = views.map((view) => view.series);
		const baselines = !data.operations.overview.bestValue
			? (views[0]?.baselines.filter((mark) =>
					views.every((view) =>
						view.baselines.some(
							(candidate) =>
								candidate.id === mark.id && candidate.value === mark.value
						)
					)
				) ?? [])
			: [];
		const summary = series.length
			? html`<app-fold-strip
					.presentation=${'comparison-summary'}
					.series=${series}
					.baselines=${baselines}
					.caption=${{ title: t.foldTitle, takeaway: '' }}
					.formatPercent=${format.percent}
					.labels=${{
						showTable: t.showData,
						tableCaption: t.foldTable,
						series: t.series,
						partition: (n: number) => t.partition({ n: format.count(n) }),
						score: t.score,
						time: t.time,
						mean: t.mean,
						standardDeviation: t.standardDeviation,
						xAxis: t.foldXAxis,
						intervalNote: t.foldInterval,
						clampedNote: (mean: string, sd: string) => t.foldClamped({ mean, sd }),
						description: (
							rows: readonly FoldSeries[],
							marks: readonly BaselineMark[]
						) =>
							t.foldDescription({
								values: [
									...rows.map((row) =>
										t.titledValue({
											label: t.numberedModel({
												n: format.count(row.num ?? 0),
												label: row.label
											}),
											value: format.percent(row.mean)
										})
									),
									...marks.map((mark) =>
										t.titledValue({
											label: mark.label,
											value: format.percent(mark.value)
										})
									)
								].join(', ')
							}),
						legendLabel: t.foldLegend,
						baselineColumn: t.baseline
					}}></app-fold-strip>`
			: this.renderNotice(t.unavailableNote({ reason: t.matchingFolds }));
		return this.section('fold-scores', t.foldSection, t.foldSectionDescription, summary, () =>
			evidenceTable(evidence.folds(data.selectedModels, series))
		);
	}

	private classErrors(
		data: SavedRunComparisonProjection,
		format: Format,
		evidence: Evidence
	): TemplateResult {
		const t = this.text.value;
		const models = data.operations.classErrors.models;
		const rows = projectComparisonClassErrors(models);
		const mixed = Boolean(data.operations.mixedEvaluation);
		const bases = new Map(
			models.map(({ num, evaluation }) => [
				num,
				evaluation.protocol.kind === 'one_shot' ? t.oneShotBasis : t.cvBasis
			])
		);
		const chartRows = mixed
			? rows.map((row) => ({
					...row,
					models: row.models.map((model) => ({
						...model,
						label: t.titledValue({
							label: model.label,
							value: bases.get(model.num) ?? ''
						})
					}))
				}))
			: rows;
		const reason = this.reason(data.operations.classErrors.reason);
		return this.section(
			'class-errors',
			t.classSection,
			t.classSectionDescription,
			rows.length
				? html`<app-class-error-bars
						.presentation=${'comparison-summary'}
						.rows=${chartRows}
						.caption=${{ title: t.classTable, takeaway: '' }}
						.formatPercent=${format.percent}
						.formatCount=${format.count}
						.labels=${{
							class: t.class,
							model: t.modelColumn,
							errorRate: t.errorRate,
							unavailable: t.unavailable,
							showData: t.showData,
							xAxis: t.classXAxis,
							yAxis: t.classYAxis,
							errorCountHeading: t.errorCountHeading,
							errorCountCell: (errors: string, total: string) =>
								t.errorCountCell({ errors, total }),
							legendLabel: t.foldLegend,
							description: (values: readonly ClassErrorRowView[]) =>
								t.classDescription({
									values: values
										.flatMap((row) =>
											row.models.map((model) =>
												t.titledValue({
													label: [
														row.label,
														t.numberedModel({
															n: format.count(model.num),
															label: model.label
														})
													].join(', '),
													value:
														model.errorRate === null
															? t.unavailable
															: format.percent(model.errorRate)
												})
											)
										)
										.join(', ')
								})
						}}></app-class-error-bars>`
				: nothing,
			() => evidenceTable(evidence.classErrors(models, rows, mixed)),
			reason
		);
	}

	private pair(data: SavedRunComparisonProjection, format: Format): TemplateResult {
		const t = this.text.value;
		const name = (num: number, label: string) =>
			t.numberedModel({ n: format.count(num), label });
		const [a, b] = data.pair ?? [];
		const first = a ? name(a.num, a.label) : '';
		const second = b ? name(b.num, b.label) : '';
		const reason = this.reason(data.operations.pairwise);
		const target = this.app.value.target ?? t.class;
		return this.section(
			'pair',
			t.pairSection,
			t.pairDescription,
			a && b
				? html`<app-model-pair-picker
						.models=${data.selectedModels.map((model) => ({
							num: model.num,
							color: model.modelColor,
							label: model.label
						}))}
						.pairA=${a.num}
						.pairB=${b.num}
						.labels=${{
							legend: t.models,
							modelA: t.modelA,
							modelB: t.modelB,
							swap: t.swap,
							order: t.order({ a: first, b: second })
						}}
						@app-model-pair-change=${this.pairChanged}></app-model-pair-picker>`
				: nothing,
			a && b && !reason
				? () =>
						html`<app-confusion-delta
							.delta=${comparisonConfusionView(a, b, data.classFilter)}
							.classFilter=${data.classFilter}
							.formatSignedCount=${(value: number) =>
								this.format.value.number(value, {
									signDisplay: 'exceptZero',
									maximumFractionDigits: 0,
									useGrouping: true
								})}
							.labels=${{
								caption: t.confusion({ a: first, b: second }),
								filter: t.filter,
								allClasses: t.allClasses,
								trueClass: t.targetTrue({ target }),
								predictedClass: t.targetPredicted({ target }),
								filterStatus: (label: string | null) =>
									t.filterStatus({ label: label ?? t.allClasses }),
								correct: t.correct,
								takeaway: ''
							}}
							@app-confusion-delta-filter-change=${this
								.filterChanged}></app-confusion-delta>`
				: undefined,
			reason
		);
	}

	private equivalence(
		data: SavedRunComparisonProjection,
		format: Format,
		evidence: Evidence
	): TemplateResult {
		const t = this.text.value;
		const [a, b] = data.pair ?? [];
		const blocked = data.operations.practicalEquivalence;
		if (!a || !b || blocked)
			return this.section(
				'practical-equivalence',
				t.equivalenceSection,
				t.equivalenceDescription,
				nothing,
				undefined,
				this.reason(blocked) ?? t.needSelection
			);
		const { ropeWidth } = data.preferences.ui;
		const analysis = this.analysis.value;
		const active = this.analysisKey === this.pairKey();
		const status = active && analysis.status !== 'idle' ? analysis.status : 'loading';
		const result = active && analysis.status === 'ready' ? analysis.result : null;
		return this.section(
			'practical-equivalence',
			t.equivalenceSection,
			t.equivalenceDescription,
			html`<app-rope-bar
				.presentation=${'comparison-summary'}
				.modelA=${a}
				.modelB=${b}
				.result=${result}
				.status=${status}
				.ropeWidth=${ropeWidth}
				.caption=${{ title: t.equivalenceTable, takeaway: '' }}
				.formatPercent=${format.percent}
				.labels=${{
					width: t.ropeWidth,
					invalidWidth: t.ropeInvalid,
					aHigher: t.aHigher,
					equivalent: t.equivalent,
					bHigher: t.bHigher,
					loading: t.ropeLoading,
					unavailable: t.ropeUnavailable,
					error: t.ropeError,
					retry: t.retry,
					outcome: t.outcome,
					probability: t.probability,
					showData: t.showData,
					xAxis: t.ropeXAxis,
					frequencyHeading: t.frequencyHeading,
					inHundred: (n: number) => t.inHundred({ n: format.count(n) }),
					modelHigher: (label: string) => t.modelHigher({ label }),
					description: (a: string, b: string, ap: number, eq: number, bp: number) =>
						t.ropeDescription({
							a,
							b,
							values: [ap, eq, bp].map(format.percent).join(', ')
						}),
					liveStatus: (status: string, summary: string) =>
						t.ropeStatus({ status, summary })
				}}></app-rope-bar>`,
			() =>
				html`<div class="results-control-group">
						<div class="results-control-field">
							<label for="equivalence-width">${t.ropeWidth}</label>
							<input
								type="number"
								id="equivalence-width"
								required
								min="0.1"
								max="10"
								step="0.1"
								.value=${String(ropeFractionToPoints(ropeWidth))}
								aria-invalid=${String(this.invalidWidth)}
								aria-describedby="equivalence-width-error"
								@input=${this.widthChanged} />
							<div id="equivalence-width-error" aria-live="polite">
								${this.invalidWidth ? t.ropeInvalid : nothing}
							</div>
						</div>
						${status === 'error'
							? html`<button class="btn" type="button" @click=${this.retryAnalysis}>
									${t.retry}
								</button>`
							: nothing}
					</div>
					${result ? evidenceTable(evidence.equivalence(result, a, b)) : nothing}`
		);
	}

	private agreement(
		data: SavedRunComparisonProjection,
		format: Format,
		evidence: Evidence
	): TemplateResult {
		const t = this.text.value;
		const counts = !data.operations.instanceAgreement
			? savedAgreementCounts(data.preferences.owner, data.selectedModels)
			: null;
		const projection = counts ? evidence.agreement(counts) : null;
		if (!counts || !projection || projection.share?.kind !== 'number')
			return this.section(
				'instance-agreement',
				t.agreementSection,
				t.agreementSectionDescription,
				nothing,
				undefined,
				this.reason(data.operations.instanceAgreement) ?? t.noHeldOutRows
			);
		return this.section(
			'instance-agreement',
			t.agreementSection,
			t.agreementSectionDescription,
			html`<ul class="metric-tiles" role="list">
				<li class="metric-tile">
					<a
						class="metric-tile-help-link"
						href=${HELP_ROUTES.instanceAgreement}
						aria-label=${t.understandAgreement}
						>${t.understandMetric}${metricTileHelpIcon}</a
					>
					<div class="metric-tile-value">
						${renderResultMetric('instance-agreement-share', projection.share.text, {
							...projection.share.exact,
							name: t.agreementSection
						})}
					</div>
					<div class="metric-tile-label">${t.agreementShare}</div>
				</li>
			</ul>`,
			() =>
				html`<app-instance-agreement
						.presentation=${'comparison-summary'}
						.counts=${{ counts }}
						.caption=${{ title: t.agreementChart, takeaway: '' }}
						.formatCount=${format.count}
						.formatPercent=${format.percent}
						.labels=${{
							correctModels: t.correctModels,
							rowCount: t.rowCount,
							showData: t.showData,
							bucket: (n: number) => t.bucket({ n: format.count(n) })(n),
							xAxis: (n: number) => t.agreementXAxis({ n: format.count(n) }),
							yAxis: t.agreementYAxis,
							shareHeading: t.shareHeading,
							description: (counts: readonly number[]) =>
								t.agreementDescription({
									values: counts.map(format.count).join(', ')
								})
						}}></app-instance-agreement>
					${evidenceTable(projection.table)}`
		);
	}

	private importance(
		data: SavedRunComparisonProjection,
		format: Format,
		evidence: Evidence
	): TemplateResult {
		const t = this.text.value;
		const { importanceSort, importanceShare, importanceShowAll, ropeWidth } =
			data.preferences.ui;
		const cohorts = [
			{ id: 'cross_validation', title: t.cvBasis },
			{ id: 'one_shot', title: t.oneShotBasis }
		]
			.map(({ id, title }) => ({
				id,
				title,
				models: data.selectedModels.filter(
					({ evaluation }) => evaluation.protocol.kind === id
				)
			}))
			.filter(({ models }) => models.length > 0);
		const mixed = cohorts.length > 1;
		const sort = mixed && importanceSort === 'disagreement' ? 'average' : importanceSort;
		const open = this.opened.has('feature-importance');
		const views = cohorts.map(({ id, title, models }) => ({
			id,
			title,
			view: buildImportanceComparison(models, {
				sort,
				share: importanceShare,
				showAll: importanceShowAll,
				ropeWidth,
				...(open ? {} : { featureLimit: 5 })
			})
		}));
		const labels = this.importanceLabels(format);
		const total = Math.max(0, ...views.map(({ view }) => view.rows.length));
		return this.section(
			'feature-importance',
			t.importanceSection,
			t.importanceSectionDescription,
			html`${repeat(
				views,
				({ id }) => id,
				({ title, view }) =>
					html` ${mixed ? html`<h3>${title}</h3>` : nothing}
						<app-importance-comparison
							.presentation=${'comparison-summary'}
							.view=${view}
							.sort=${sort}
							.share=${importanceShare}
							.showAll=${importanceShowAll}
							.formatDrop=${format.signedPoints}
							.formatSpread=${format.points}
							.formatShare=${format.percent}
							.formatRank=${(rank: number) =>
								t.importanceRankValue({ n: format.count(rank) })}
							.labels=${labels}></app-importance-comparison>`
			)}`,
			() =>
				html` <fieldset class="results-control-group">
						<legend>${t.importanceDisplay}</legend>
						<div class="results-control-fields">
							<div class="results-control-field">
								<label for="feature-order">${t.importanceSort}</label>
								<select
									id="feature-order"
									.value=${live(sort)}
									@change=${(event: Event) =>
										this.updateChoice({
											importanceSort: (
												event.currentTarget as HTMLSelectElement
											).value as ImportanceSort
										})}>
									<option value="average" ?selected=${sort === 'average'}>
										${t.importanceSortAverage}
									</option>
									<option
										value="disagreement"
										?selected=${sort === 'disagreement'}
										?disabled=${mixed}>
										${t.importanceSortDisagreement}
									</option>
									<option
										value="alphabetical"
										?selected=${sort === 'alphabetical'}>
										${t.importanceSortAlphabetical}
									</option>
								</select>
							</div>
							<label class="results-control-choice"
								><input
									type="checkbox"
									.checked=${live(importanceShare)}
									@change=${(event: Event) =>
										this.updateChoice({
											importanceShare: (
												event.currentTarget as HTMLInputElement
											).checked
										})} />${t.importanceShare}</label
							>
						</div>
					</fieldset>
					${total > 15
						? html`<button
								class="btn btn-small"
								type="button"
								@click=${() =>
									this.updateChoice({ importanceShowAll: !importanceShowAll })}>
								${importanceShowAll ? labels.showTop(15) : labels.showAll(total)}
							</button>`
						: nothing}
					${repeat(
						views,
						({ id }) => id,
						({ title, view }) =>
							view.models.some((model) => model.status === 'eligible')
								? html`${mixed ? html`<h3>${title}</h3>` : nothing}
									${evidenceTable(
										evidence.importance(
											view,
											importanceShare,
											mixed
												? t.titledValue({
														label: title,
														value: t.importanceTableCaption
													})
												: undefined
										)
									)}`
								: nothing
					)}`,
			views.length ? this.reason(data.operations.featureImportance.reason) : t.noUsableModel
		);
	}

	private renderComparison(data: SavedRunComparisonProjection): TemplateResult {
		const t = this.text.value;
		const format = createResultsFormatters(this.format.value);
		const options = this.modelOptions(data);
		const evidence = this.evidence(format);
		return html`<div class="comparison-selection">
				${keyed(
					this.ownerKey,
					html`<app-comparison-model-selector
						.models=${options}
						.selected=${data.preferences.ui.selected}
						.labels=${{ models: t.models, limit: t.limit }}
						@app-comparison-selection-change=${this
							.selectionChanged}></app-comparison-model-selector>`
				)}
				${data.candidates.some((model) => model.status === 'loading')
					? html`<p role="status">${t.loading}</p>`
					: nothing}
				${repeat(
					data.candidates
						.filter((model) => model.status !== 'ready')
						.filter((model) => model.recovery),
					(model) => model.num,
					(model) =>
						html` <p class="comparison-recovery">
							${t.numberedModel({ n: format.count(model.num), label: model.label })}:
							${t[model.status]}
							${model.recovery === 'retry'
								? html`<button
										class="btn btn-small"
										type="button"
										value=${model.num}
										@click=${this.retryModel}>
										${t.retry}
									</button>`
								: html`<a href=${`/models/${model.num}`}>${t.modelsLink}</a>`}
						</p>`
				)}
				${data.selectedModels.length < 2 &&
				!data.candidates.some((model) => model.status === 'loading')
					? html`<p>${t.needSelection}</p>`
					: nothing}
			</div>
			${data.selectedModels.length || data.preferences.ui.selected.length
				? this.overview(data, evidence, options)
				: nothing}
			${data.selectedModels.length
				? html` ${this.folds(data, format, evidence)}
					${this.classErrors(data, format, evidence)} ${this.pair(data, format)}
					${this.equivalence(data, format, evidence)}
					${this.agreement(data, format, evidence)}
					${this.importance(data, format, evidence)}`
				: nothing}`;
	}

	override render(): TemplateResult {
		const t = this.text.value;
		const data = this.comparison.value;
		return html` <header class="page-header">
				<h1 tabindex="-1">${t.title}</h1>
				<p>
					${t.description}
					<ui-tooltip>
						<a
							class="help-tip"
							href=${HELP_ROUTES.comparingModels}
							aria-describedby="comparison-help-tip"
							>${t.comparisonHelp}</a
						>
						<span
							class="help-tooltip"
							slot="tooltip"
							id="comparison-help-tip"
							role="tooltip"
							>${t.comparisonHelpSummary}</span
						>
					</ui-tooltip>
				</p>
			</header>
			<div class="page-body" data-testid="results-view">
				<p class="visually-hidden" aria-live="polite">${this.announcement}</p>
				${this.canCompare.value && data
					? this.renderComparison(data)
					: html`<p class="comparison-selection notification">
							${t.blocked} <a href="/models">${t.modelsLink}</a>
						</p>`}
			</div>`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-results-view': AppResultsView;
	}
}
