import { count, params } from '@nanostores/i18n';
import { StoreController } from '@nanostores/lit';
import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { $format, i18n } from '../../i18n';
import { $appState, setComparisonUi } from '../../stores/app.store';
import { $canCompare } from '../../stores/predicates';
import { comparisonOwner, ownedComparisonResults } from '../../stores/comparison-preferences';
import {
	$comparison,
	$ropeAnalysis,
	clearRopeAnalysis,
	loadComparisonResults,
	requestComparisonAnalysis,
	retryComparisonAnalysis,
	retryComparisonResults,
	selectComparisonGroup,
	selectComparisonModels
} from '../../stores/comparison.store';
import { pageHeaderStyles } from '../../styles/page-header.styles';
import { notificationStyles } from '../../styles/notification.styles';
import { buttonStyles } from '../../styles/button.styles';
import { resultsStyles } from '../../styles/results.styles';
import type { ComparisonColumn } from '../../types/state';
import type {
	ComparisonRowView,
	ComparisonColumnView,
	ComparisonSortChangeDetail
} from './app-comparison-table';
import type {
	ComparisonGroupChangeDetail,
	ComparisonSelectionChangeDetail,
	GroupOptionView
} from './app-comparison-controls';
import type { ModelOptionView } from './app-comparison-controls';
import type { ModelPairChangeDetail } from './app-model-pair-picker';
import type { ConfusionDeltaFilterChangeDetail } from './app-confusion-delta';
import type { RopeWidthChangeDetail } from './app-rope-bar';
import {
	buildFoldStripView,
	createResultsFormatters,
	type FoldSeries,
	type BaselineMark
} from './results-view-model';
import './app-comparison-controls';
import './app-comparison-table';
import './app-model-pair-picker';
import './app-fold-strip';
import './app-class-error-bars';
import './app-confusion-delta';
import './app-rope-bar';
import './app-instance-agreement';
import './app-importance-comparison';
import type {
	ImportanceShareChangeDetail,
	ImportanceShowAllChangeDetail,
	ImportanceSortChangeDetail
} from './app-importance-comparison';
import {
	buildImportanceComparison,
	type ImportanceComparisonView
} from './importance-comparison-view-model';
import { RESULT_TERM_COPY } from './result-term-copy';
import { StickyHeaderController } from '../shell/sticky-header-controller';

const resultTerms = Object.entries(RESULT_TERM_COPY).filter(
	([, term]) => term.surface === 'both' || term.surface === 'comparison'
);
const resultTermMessages: Record<`term.${string}`, string> = {};
for (const [id, term] of resultTerms) {
	resultTermMessages[`term.${id}.name`] = term.term;
	resultTermMessages[`term.${id}.definition`] = term.definition;
	if ('expansion' in term) resultTermMessages[`term.${id}.expansion`] = term.expansion;
}

const messages = i18n('app-results-view', {
	...resultTermMessages,
	resultTermsSummary: 'What do these results terms mean?',
	title: 'Compare Results',
	description: 'Compare performance metrics across trained models.',
	blocked: 'Train at least two models to compare their results.',
	modelsLink: 'Go to Models',
	loading: 'Loading model results…',
	different: 'These models were evaluated on different rows and cannot be compared together.',
	legacy: 'This model was trained before detailed results were saved. Train it again to compare it.',
	lost: 'The saved results are no longer available. Train this model again.',
	error: 'The saved results could not be read.',
	retry: 'Retry',
	group: 'Evaluation group',
	models: 'Models to compare',
	limit: 'Select up to eight models.',
	groupCv: params<{ n: string }>(
		count({ one: 'Cross-validation: {n} model', many: 'Cross-validation: {n} models' })
	),
	groupShot: params<{ n: string }>(
		count({ one: 'One-Shot: {n} model', many: 'One-Shot: {n} models' })
	),
	groupSingle: params<{ group: string }>('{group} — another model is needed'),
	groupInconsistent: params<{ group: string }>(
		'{group} — stored evaluation data is inconsistent'
	),
	model: params<{ n: string }>('Model {n}'),
	needSelection: 'Select at least two models to compare.',
	table: 'Comparison of held-out results',
	modelColumn: 'Model',
	baseline: 'Baseline',
	unavailable: 'Unavailable',
	mostFrequent: 'Most frequent class',
	stratified: 'Random by class share',
	baselineMismatch:
		'A baseline is unavailable because its saved reports differ across these models.',
	balancedAccuracy: 'Balanced accuracy',
	macroF1: 'Macro-F1',
	mcc: 'MCC',
	accuracy: 'Accuracy',
	rocAuc: 'ROC-AUC',
	averagePrecision: 'Average precision',
	logLoss: 'Log loss (lower is better)',
	brier: 'Brier score (lower is better)',
	ece: 'ECE (lower is better)',
	gap: 'Train–test gap',
	sd: 'Standard deviation',
	iqr: 'Interquartile range',
	falsePositives: 'False positives (lower is better)',
	falseNegatives: 'False negatives (lower is better)',
	errors: 'Errors (lower is better)',
	fitDuration: 'Fit time (lower is better)',
	cvDuration: 'Fit + score across folds (lower is better)',
	showData: 'Show data table',
	foldTitle: 'Balanced accuracy across partitions',
	foldTakeaway: 'Each unconnected dot is a held-out partition.',
	foldXAxis: 'Balanced accuracy (%, higher is better)',
	foldInterval: 'Mean ± 1 SD',
	foldClamped: params<{ mean: string; sd: string }>(
		'Mean {mean} ± {sd} extends beyond the score range.'
	),
	foldDescription: params<{ values: string }>('Fold scores and baselines: {values}.'),
	numberedModel: params<{ n: string; label: string }>('{n} {label}'),
	foldLegend: 'Models',
	foldTable: 'Held-out balanced accuracy by partition',
	series: 'Model',
	partition: params<{ n: string }>('Partition {n}'),
	score: 'Balanced accuracy',
	time: 'Time',
	mean: 'Mean',
	standardDeviation: 'Standard deviation',
	classTitle: 'Errors by class',
	classTakeaway: 'Compare the share of held-out rows misclassified in each class.',
	classXAxis: 'Error rate (%, lower is better)',
	classYAxis: 'Class and model',
	errorCountHeading: 'Errors',
	errorCountCell: params<{ errors: string; total: string }>('{errors} of {total}'),
	classDescription: params<{ values: string }>('Class error rates and counts: {values}.'),
	classDataTakeaway: params<{ className: string; model: string; rate: string }>(
		'{model} has an error rate of {rate} for {className}.'
	),
	selectionStatus: params<{ n: string }>('Comparison selection updated: {n} models.'),
	groupStatus: 'Comparison group updated.',
	pairHeading: 'Pair comparison and confusion differences',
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
	trueClass: 'True class',
	predictedClass: 'Predicted class',
	correct: 'correct',
	noDifferences: 'No differences',
	difference: params<{ actual: string; predicted: string; value: string }>(
		'{actual} predicted as {predicted}: {value}.'
	),
	ropeTitle: 'Practical equivalence',
	ropeWidth: 'Equivalence width (percentage points)',
	ropeInvalid: 'Enter a value from 0.1 to 10 in steps of 0.1.',
	ropeXAxis: 'Posterior probability (%)',
	frequencyHeading: 'Frequency',
	inHundred: params<{ n: string }>('{n} in 100'),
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
	ropeTakeaway: params<{ a: string; b: string; width: string; folds: string }>(
		'{a} and {b} are compared over {folds} folds with a practical-equivalence width of {width}.'
	),
	agreementTitle: 'Instance agreement',
	agreementTakeaway: params<{ n: string }>(
		count({
			one: '{n} row was missed by every model.',
			many: '{n} rows were missed by every model.'
		})
	),
	correctModels: 'Correct models',
	rowCount: 'Rows',
	agreementXAxis: params<{ n: string }>('Models correct (out of {n})'),
	agreementYAxis: 'Rows',
	shareHeading: 'Share (%)',
	agreementDescription: params<{ values: string }>('Agreement counts: {values}.'),
	bucket: params<{ n: string }>(count({ one: '{n} model correct', many: '{n} models correct' })),
	importanceHeading: 'Feature importance',
	importanceHeldOut: 'Computed on held-out data',
	importanceIntro:
		'Each dot shows how much a model’s balanced accuracy dropped when one column’s values were shuffled in rows the model never trained on.',
	importanceCaveatSummary: 'What this does and does not tell you',
	importanceCaveatModel:
		'It describes how each model behaves, not cause and effect in the real world.',
	importanceCaveatBetter:
		'A column that matters little to one model could matter more to a better model.',
	importanceCaveatShared: 'Columns that move together share credit unpredictably.',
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
	importanceDrop: 'Drop',
	importanceVariationColumn: 'Variation',
	importanceShuffleNoiseColumn: 'Shuffle noise',
	importanceHurt: 'Hurt in',
	importanceNote: 'Note',
	importanceHurtIn: params<{ positive: string; folds: string }>('{positive} of {folds}'),
	importanceNoEffectNote: 'No reliable effect',
	importanceDisagreementNote: 'Models disagree',
	importanceNoEffectAndDisagreement: 'No reliable effect; models disagree',
	importanceNotUsed: 'Not used by this model',
	importanceNoShareCell: 'No share',
	importanceUnavailableCell: 'Unavailable',
	importanceNoneNote: 'None',
	importanceRankValue: params<{ n: string }>('#{n}'),
	noWinner: 'There is no automatic winner. Compare the measures and their trade-offs.'
});

type ComparisonData = ReturnType<typeof $comparison.get>;
interface Views {
	groups: GroupOptionView[];
	models: ModelOptionView[];
	rows: ComparisonRowView[];
	baselines: ComparisonRowView[];
	columns: ComparisonColumnView[];
	series: FoldSeries[];
	marks: BaselineMark[];
	importance: ImportanceComparisonView | null;
}

/** Connected comparison route. */
@customElement('app-results-view')
export class AppResultsView extends LitElement {
	static override styles = [
		pageHeaderStyles,
		notificationStyles,
		buttonStyles,
		resultsStyles,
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

			h2 {
				overflow-wrap: anywhere;
			}
			section + section {
				margin-block-start: 1rem;
			}
			.rope-section {
				min-block-size: 18rem;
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
	private views: Views = {
		groups: [],
		models: [],
		rows: [],
		baselines: [],
		columns: [],
		series: [],
		marks: [],
		importance: null
	};
	private waiters = new Set<() => void>();
	private analysisKey = '';
	private pendingEffect: Promise<void> | null = null;
	@state() private accessor announcement = '';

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
		const pairKey = () => {
			const { pairA, pairB } = this.comparison.value;
			return pairA && pairB
				? JSON.stringify([
						pairA.num,
						pairB.num,
						pairA.evaluation.partitionFingerprint,
						this.app.value.results.ui.ropeWidth
					])
				: null;
		};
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
						!this.comparison.value.unavailableModels.some(
							(item) => item.reason === 'loading'
						) &&
						(!this.comparison.value.pairA ||
							!this.comparison.value.pairB ||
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
		for (const check of [...this.waiters]) check();
	}

	override willUpdate(_changed: PropertyValues<this>): void {
		this.views = this.buildViews(this.comparison.value);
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

	private updateResultResources(): void {
		if (this.canCompare.value) {
			void loadComparisonResults();
			const owner = comparisonOwner(this.app.value);
			const group = this.comparison.value.activeGroup;
			if (owner && group && this.app.value.results.ui.fingerprint === null)
				selectComparisonGroup(owner, group.fingerprint);
			const { pairA: a, pairB: b } = this.comparison.value;
			const key = JSON.stringify([
				a?.num,
				a?.evaluation.partitionFingerprint,
				this.app.value.models.find((model) => model.num === a?.num)?.resultRevision,
				b?.num,
				b?.evaluation.partitionFingerprint,
				this.app.value.models.find((model) => model.num === b?.num)?.resultRevision,
				this.app.value.results.ui.ropeWidth
			]);
			if (key !== this.analysisKey) {
				this.analysisKey = key;
				requestComparisonAnalysis();
			}
		} else if (this.analysisKey) {
			this.analysisKey = '';
			clearRopeAnalysis();
		}
	}

	private buildViews(data: ComparisonData): Views {
		const t = this.text.value,
			format = createResultsFormatters(this.format.value),
			ui = ownedComparisonResults(this.app.value, this.app.value).ui;
		const groups = data.groups.map((group) => {
			const n = group.models.length;
			const base =
				group.protocol === 'one_shot'
					? t.groupShot({ n: format.count(n) })(n)
					: t.groupCv({ n: format.count(n) })(n);
			const text =
				group.reason === 'single-model'
					? t.groupSingle({ group: base })
					: group.reason === 'inconsistent'
						? t.groupInconsistent({ group: base })
						: base;
			return {
				fingerprint: group.fingerprint,
				protocol: group.protocol,
				modelCount: n,
				disabled: group.disabled,
				reason: group.reason,
				text
			};
		});
		const name = (num: number) =>
			data.activeGroup?.models.find((model) => model.num === num)?.label ??
			t.model({ n: format.count(num) });
		const models = (data.activeGroup?.models ?? []).map((model) => ({
			num: model.num,
			label: name(model.num),
			color: model.modelColor
		}));
		const selected = (data.activeGroup?.models ?? []).filter((model) =>
			data.selected.includes(model.num)
		);
		const binary = selected[0]?.evaluation.classLabels.length === 2;
		const cv = selected[0]?.evaluation.protocol.kind === 'cross_validation';
		const ids: ComparisonColumn[] = [
			'balancedAccuracy',
			'macroF1',
			'mcc',
			'accuracy',
			'rocAuc',
			'averagePrecision',
			'logLoss',
			'brier',
			'ece',
			'gap',
			'sd',
			'iqr',
			...(binary ? (['falsePositives', 'falseNegatives'] as const) : []),
			'errors',
			'fitDuration'
		];
		const lower = new Set<ComparisonColumn>([
			'logLoss',
			'brier',
			'ece',
			'falsePositives',
			'falseNegatives',
			'errors',
			'fitDuration'
		]);
		const columns = ids.map((id) => ({
			id,
			label: id === 'fitDuration' && cv ? t.cvDuration : t[id],
			lowerIsBetter: lower.has(id)
		}));
		const row = (source: (typeof data.tableRows)[number]): ComparisonRowView => ({
			...source,
			label:
				source.kind === 'baseline'
					? source.id === 'mostFrequent'
						? t.mostFrequent
						: t.stratified
					: name(Number(source.id)),
			metrics: Object.fromEntries(
				Object.entries(source.metrics).map(([key, cell]) => {
					const value = cell.value;
					const text =
						value === null
							? t.unavailable
							: key === 'fitDuration'
								? format.seconds(value)
								: ['falsePositives', 'falseNegatives', 'errors'].includes(key)
									? format.count(value)
									: ['mcc', 'logLoss', 'brier'].includes(key)
										? format.decimal(value)
										: format.percent(value);
					return [key, { ...cell, text }];
				})
			)
		});
		const series: FoldSeries[] = [];
		let marks: BaselineMark[] = [];
		for (const model of selected) {
			const evaluation = {
				...model.evaluation,
				partitions: model.evaluation.partitions.toSorted((a, b) => a.index - b.index)
			};
			const fold = buildFoldStripView(
				evaluation,
				{ series: name(model.num), mostFrequent: t.mostFrequent, stratified: t.stratified },
				format
			);
			series.push({
				...fold.series[0]!,
				id: String(model.num),
				num: model.num,
				color: model.modelColor
			});
			if (marks.length === 0)
				marks = fold.baselines.filter(
					(mark) =>
						!data.baselines.mismatched.includes(
							mark.id === 'most-frequent' ? 'mostFrequent' : 'stratified'
						)
				);
		}
		return {
			groups,
			models,
			rows: data.tableRows.map(row),
			baselines: data.baselines.rows.map(row),
			columns,
			series,
			marks,
			importance:
				data.pairA && data.pairB
					? buildImportanceComparison(
							selected.map((model) => ({ ...model, label: name(model.num) })),
							{
								sort: ui.importanceSort,
								share: ui.importanceShare,
								showAll: ui.importanceShowAll,
								ropeWidth: ui.ropeWidth
							}
						)
					: null
		};
	}

	private groupChanged(event: CustomEvent<ComparisonGroupChangeDetail>): void {
		this.announcement = this.text.value.groupStatus;
		const owner = comparisonOwner(this.app.value);
		if (owner) selectComparisonGroup(owner, event.detail.fingerprint);
	}
	private selectionChanged(event: CustomEvent<ComparisonSelectionChangeDetail>): void {
		this.announcement = this.text.value.selectionStatus({
			n: this.format.value.number(event.detail.selected.length)
		});
		const owner = comparisonOwner(this.app.value);
		if (owner) selectComparisonModels(owner, event.detail.selected);
	}
	private sortChanged(event: CustomEvent<ComparisonSortChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, { sort: event.detail.sort });
	}
	private pairChanged(event: CustomEvent<ModelPairChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, event.detail);
	}
	private filterChanged(event: CustomEvent<ConfusionDeltaFilterChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, event.detail);
	}
	private widthChanged(event: CustomEvent<RopeWidthChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, event.detail);
	}
	private importanceSortChanged(event: CustomEvent<ImportanceSortChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, { importanceSort: event.detail.sort });
	}
	private importanceShareChanged(event: CustomEvent<ImportanceShareChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, { importanceShare: event.detail.share });
	}
	private importanceShowAllChanged(event: CustomEvent<ImportanceShowAllChangeDetail>): void {
		const owner = comparisonOwner(this.app.value);
		if (owner) setComparisonUi(owner, { importanceShowAll: event.detail.showAll });
	}
	private retryAnalysis(): void {
		retryComparisonAnalysis();
	}
	private retryModel(event: Event): void {
		void retryComparisonResults(Number((event.currentTarget as HTMLButtonElement).value));
	}

	private renderTerms() {
		const text = this.text.value as typeof this.text.value & typeof resultTermMessages;
		return html`
			<details class="terms-disclosure">
				<summary>${text.resultTermsSummary}</summary>
				<dl>
					${repeat(
						resultTerms,
						([id]) => id,
						([id, term]) => {
							const label = text[`term.${id}.name`];
							const expansion =
								'expansion' in term ? text[`term.${id}.expansion`] : undefined;
							return html`
								<dt>
									${expansion
										? html`<abbr title=${expansion}>${label}</abbr>`
										: id === 'f1'
											? label
											: html`<dfn>${label}</dfn>`}
								</dt>
								<dd>
									${expansion ? html`${expansion}. ` : nothing}${text[
										`term.${id}.definition`
									]}
								</dd>
							`;
						}
					)}
				</dl>
			</details>
		`;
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

	override render() {
		const t = this.text.value,
			data = this.comparison.value,
			views = this.views;
		const format = createResultsFormatters(this.format.value),
			ui = ownedComparisonResults(this.app.value, this.app.value).ui;
		const a = data.pairA,
			b = data.pairB;
		const name = (num: number) =>
			data.activeGroup?.models.find((model) => model.num === num)?.label ??
			t.model({ n: format.count(num) });
		const signed = (value: number) =>
			this.format.value.number(value, {
				signDisplay: 'exceptZero',
				maximumFractionDigits: 0,
				useGrouping: true
			});
		const numberedModel = (num: number, label: string) =>
			t.numberedModel({ n: format.count(num), label });
		const numberedName = (num: number) => numberedModel(num, name(num));
		const foldLabel = (row: FoldSeries) =>
			row.num === undefined ? row.label : numberedModel(row.num, row.label);
		const diff = data.confusionView;
		const takeaway = diff?.largest
			? t.difference({
					actual: diff.labels[diff.largest.trueIndex]!,
					predicted: diff.labels[diff.largest.predictedIndex]!,
					value: signed(diff.largest.count)
				})
			: t.noDifferences;
		const analysis = this.analysis.value;
		const ropeStatus = analysis.status === 'idle' ? 'loading' : analysis.status;
		const classValues = data.classErrors.flatMap((row) =>
			row.models.map((model) => ({
				className: row.label,
				model: numberedModel(model.num, model.label),
				rate: model.errorRate
			}))
		);
		const greatestClassError = classValues
			.filter((value): value is typeof value & { rate: number } => value.rate !== null)
			.toSorted((a, b) => b.rate - a.rate)[0];
		return html`
			<header class="page-header">
				<h1 tabindex="-1">${t.title}</h1>
				<p>${t.description}</p>
			</header>
			<section class="page-body" data-testid="results-view">
				<p class="visually-hidden" aria-live="polite">${this.announcement}</p>
				${!this.canCompare.value
					? html`<p class="notification">
							${t.blocked} <a href="/models">${t.modelsLink}</a>
						</p>`
					: html`
							${data.unavailableModels.some((item) => item.reason === 'loading')
								? html`<p role="status">${t.loading}</p>`
								: nothing}
							${repeat(
								data.unavailableModels.filter((item) => item.reason !== 'loading'),
								(item) => item.num,
								(item) =>
									html` <p>
										${name(item.num)}:
										${item.reason === 'legacy'
											? t.legacy
											: item.reason === 'lost'
												? t.lost
												: t.error}
										${item.reason === 'error'
											? html`<button
													type="button"
													value=${item.num}
													@click=${this.retryModel}>
													${t.retry}
												</button>`
											: html`<a href="/models">${t.modelsLink}</a>`}
									</p>`
							)}
							${!data.activeGroup &&
							!data.unavailableModels.some((item) => item.reason === 'loading')
								? html`<p>${t.different}</p>`
								: nothing}
							${!data.activeGroup && views.groups.length
								? html`<ul>
										${repeat(
											views.groups,
											(group) => group.fingerprint,
											(group) => html`<li>${group.text}</li>`
										)}
									</ul>`
								: nothing}
							${views.groups.length
								? html`<app-comparison-controls
										.groups=${views.groups}
										.fingerprint=${data.activeGroup?.fingerprint ?? null}
										.models=${views.models}
										.selected=${data.selected}
										.labels=${{
											group: t.group,
											models: t.models,
											limit: t.limit
										}}
										@app-comparison-group-change=${this.groupChanged}
										@app-comparison-selection-change=${this
											.selectionChanged}></app-comparison-controls>`
								: nothing}
							${data.activeGroup && data.selected.length < 2
								? html`<p>${t.needSelection}</p>`
								: nothing}
							${a && b
								? html`
										<section>
											<h2>${t.table}</h2>
											<app-comparison-table
												.rows=${views.rows}
												.baselines=${views.baselines}
												.columns=${views.columns}
												.sort=${ui.sort}
												.labels=${{
													caption: t.table,
													model: t.modelColumn,
													baseline: t.baseline,
													unavailable: t.unavailable
												}}
												@app-comparison-sort-change=${this
													.sortChanged}></app-comparison-table>
											${this.renderTerms()}
											${data.baselines.mismatched.length
												? html`<p>${t.baselineMismatch}</p>`
												: nothing}
										</section>
										<section>
											<h2>${t.foldTitle}</h2>
											<app-fold-strip
												.series=${views.series}
												.baselines=${views.marks}
												.caption=${{
													title: t.foldTitle,
													takeaway: `${t.foldTakeaway} ${views.series.map((row) => `${foldLabel(row)}: ${format.percent(row.mean)}`).join('; ')}`
												}}
												.formatPercent=${format.percent}
												.labels=${{
													showTable: t.showData,
													tableCaption: t.foldTable,
													series: t.series,
													partition: (n: number) =>
														t.partition({ n: format.count(n) }),
													score: t.score,
													time: t.time,
													mean: t.mean,
													standardDeviation: t.standardDeviation,
													xAxis: t.foldXAxis,
													intervalNote: t.foldInterval,
													clampedNote: (mean: string, sd: string) =>
														t.foldClamped({ mean, sd }),
													description: (
														series: readonly FoldSeries[],
														baselines: readonly BaselineMark[]
													) =>
														t.foldDescription({
															values: [
																...series.map(
																	(row) =>
																		`${foldLabel(row)}: ${format.percent(row.mean)}`
																),
																...baselines.map(
																	(mark) =>
																		`${mark.label}: ${format.percent(mark.value)}`
																)
															].join('; ')
														}),
													legendLabel: t.foldLegend,
													baselineColumn: t.baseline
												}}></app-fold-strip>
										</section>
										<section>
											<h2>${t.classTitle}</h2>
											<app-class-error-bars
												.rows=${data.classErrors.map((row) => ({
													...row,
													models: row.models.map((model) => ({
														...model,
														label: name(model.num)
													}))
												}))}
												.caption=${{
													title: t.classTitle,
													takeaway: greatestClassError
														? t.classDataTakeaway({
																className:
																	greatestClassError.className,
																model: greatestClassError.model,
																rate: format.percent(
																	greatestClassError.rate
																)
															})
														: t.classTakeaway
												}}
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
													errorCountCell: (
														errors: string,
														total: string
													) => t.errorCountCell({ errors, total }),
													legendLabel: t.foldLegend,
													description: (rows: typeof data.classErrors) =>
														t.classDescription({
															values: rows
																.flatMap((row) =>
																	row.models.map(
																		(model) =>
																			`${row.label}, ${numberedModel(model.num, model.label)}: ${model.errorRate === null ? t.unavailable : format.percent(model.errorRate)}`
																	)
																)
																.join('; ')
														})
												}}></app-class-error-bars>
										</section>
										<section>
											<h2>${t.pairHeading}</h2>
											<app-model-pair-picker
												.models=${views.models.filter((model) =>
													data.selected.includes(model.num)
												)}
												.pairA=${a.num}
												.pairB=${b.num}
												.labels=${{
													modelA: t.modelA,
													modelB: t.modelB,
													swap: t.swap,
													order: t.order({
														a: numberedName(a.num),
														b: numberedName(b.num)
													})
												}}
												@app-model-pair-change=${this
													.pairChanged}></app-model-pair-picker>
											<app-confusion-delta
												.delta=${diff}
												.classFilter=${data.classFilter}
												.formatSignedCount=${signed}
												.labels=${{
													caption: t.confusion({
														a: numberedName(a.num),
														b: numberedName(b.num)
													}),
													filter: t.filter,
													allClasses: t.allClasses,
													trueClass: t.targetTrue({
														target: this.app.value.target ?? t.class
													}),
													predictedClass: t.targetPredicted({
														target: this.app.value.target ?? t.class
													}),
													filterStatus: (label: string | null) =>
														t.filterStatus({
															label: label ?? t.allClasses
														}),
													correct: t.correct,
													takeaway
												}}
												@app-confusion-delta-filter-change=${this
													.filterChanged}></app-confusion-delta>
										</section>
										<section class="rope-section">
											<h2>${t.ropeTitle}</h2>
											<app-rope-bar
												.modelA=${a}
												.modelB=${b}
												.result=${analysis.status === 'ready'
													? analysis.result
													: null}
												.status=${ropeStatus}
												.ropeWidth=${ui.ropeWidth}
												.caption=${{
													title: t.ropeTitle,
													takeaway: t.ropeTakeaway({
														a: numberedName(a.num),
														b: numberedName(b.num),
														width: format.points(ui.ropeWidth),
														folds: format.count(
															a.evaluation.partitions.length
														)
													})
												}}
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
													inHundred: (n: number) =>
														t.inHundred({ n: format.count(n) }),
													modelHigher: (label: string) =>
														t.modelHigher({ label }),
													description: (
														a: string,
														b: string,
														ap: number,
														eq: number,
														bp: number
													) =>
														t.ropeDescription({
															a,
															b,
															values: [ap, eq, bp]
																.map(format.percent)
																.join(', ')
														}),
													liveStatus: (status: string, summary: string) =>
														t.ropeStatus({ status, summary })
												}}
												@app-rope-width-change=${this.widthChanged}
												@app-rope-retry=${this
													.retryAnalysis}></app-rope-bar>
										</section>
										<section>
											<h2>${t.agreementTitle}</h2>
											<app-instance-agreement
												.counts=${{ counts: data.agreement }}
												.caption=${{
													title: t.agreementTitle,
													takeaway: t.agreementTakeaway({
														n: format.count(data.agreement[0] ?? 0)
													})(data.agreement[0] ?? 0)
												}}
												.formatCount=${format.count}
												.formatPercent=${format.percent}
												.labels=${{
													correctModels: t.correctModels,
													rowCount: t.rowCount,
													showData: t.showData,
													bucket: (n: number) =>
														t.bucket({ n: format.count(n) })(n),
													xAxis: (n: number) =>
														t.agreementXAxis({ n: format.count(n) }),
													yAxis: t.agreementYAxis,
													shareHeading: t.shareHeading,
													description: (counts: readonly number[]) =>
														t.agreementDescription({
															values: counts
																.map(format.count)
																.join(', ')
														})
												}}></app-instance-agreement>
										</section>
										<section>
											<h2>${t.importanceHeading}</h2>
											<p>${t.importanceHeldOut}</p>
											<p>${t.importanceIntro}</p>
											<details class="terms-disclosure">
												<summary>${t.importanceCaveatSummary}</summary>
												<ul>
													<li>${t.importanceCaveatModel}</li>
													<li>${t.importanceCaveatBetter}</li>
													<li>${t.importanceCaveatShared}</li>
												</ul>
											</details>
											<app-importance-comparison
												.view=${views.importance}
												.sort=${ui.importanceSort}
												.share=${ui.importanceShare}
												.showAll=${ui.importanceShowAll}
												.formatDrop=${format.signedPoints}
												.formatSpread=${format.points}
												.formatShare=${format.percent}
												.formatRank=${(rank: number) =>
													t.importanceRankValue({
														n: format.count(rank)
													})}
												.labels=${this.importanceLabels(format)}
												@app-importance-sort-change=${this
													.importanceSortChanged}
												@app-importance-share-change=${this
													.importanceShareChanged}
												@app-importance-show-all-change=${this
													.importanceShowAllChanged}></app-importance-comparison>
										</section>
										<p>${t.noWinner}</p>
									`
								: nothing}
						`}
			</section>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-results-view': AppResultsView;
	}
}
