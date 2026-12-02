import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { repeat } from 'lit/directives/repeat.js';
import type { ComparisonControlModelOption } from '../../src/features/results/app-comparison-model-selector';
import type {
	ComparisonMetricCell,
	ComparisonMetricRow,
	ComparisonMetricTableData,
	ComparisonTableColumn,
	ComparisonTableGroup
} from '../../src/features/results/app-comparison-metric-table';
import type {
	ClassErrorBarsLabels,
	ClassErrorRowView
} from '../../src/features/results/app-class-error-bars';
import type { InstanceAgreementLabels } from '../../src/features/results/app-instance-agreement';
import type { RopeBarLabels } from '../../src/features/results/app-rope-bar';
import type { ConfusionDeltaLabels } from '../../src/features/results/app-confusion-delta';
import type { BaselineMark, FoldSeries } from '../../src/features/results/results-view-model';
import { buildImportanceComparison } from '../../src/features/results/importance-comparison-view-model';
import type { ImportanceSort } from '../../src/types/state';
import { importanceScenario } from '../../tests/fixtures/results/importance-scenarios';
import {
	englishFoldStripLabels,
	englishImportanceLabels,
	importanceFormatters
} from '../../tests/fixtures/results/labels';
import { buttonStyles } from '../../src/styles/button.styles';
import { metricTileStyles } from '../../src/styles/metric-tile.styles';
import { notificationStyles } from '../../src/styles/notification.styles';
import { pageHeaderStyles } from '../../src/styles/page-header.styles';
import { resultsStyles } from '../../src/styles/results.styles';
import '../../src/features/shell/app-sidebar';
import '../../src/features/results/app-comparison-metric-table';
import '../../src/features/results/app-comparison-model-selector';
import '../../src/features/results/app-model-pair-picker';
import '../../src/features/results/app-fold-strip';
import '../../src/features/results/app-class-error-bars';
import '../../src/features/results/app-importance-comparison';
import '../../src/features/results/app-confusion-delta';
import '../../src/features/results/app-instance-agreement';
import '../../src/features/results/app-rope-bar';

/** The three local fixture canvases of the comparison redesign. */
export type ComparisonReviewScenario = 'aligned' | 'mixed' | 'states';

const models: readonly ComparisonControlModelOption[] = [
	{ num: 1, label: 'Logistic Regression', color: 'amber' },
	{ num: 2, label: 'Decision Tree', color: 'blue' },
	{ num: 3, label: 'Multi-layer Perceptron Classifier', color: 'teal' },
	{ num: 4, label: 'Random Forest Classifier', color: 'purple' },
	{ num: 5, label: 'Gradient Boosting Classifier', color: 'red' },
	{ num: 6, label: 'Support Vector Classifier', color: 'green' },
	{ num: 7, label: 'K-Nearest Neighbors', color: 'pink' },
	{ num: 8, label: 'Gaussian Naive Bayes', color: 'sky' },
	{ num: 9, label: 'Bernoulli Naive Bayes', color: 'olive' },
	{ num: 10, label: 'Multinomial Naive Bayes', color: 'neutral' }
];
const unavailableModel: ComparisonControlModelOption = {
	...models[9]!,
	unavailableReason: 'Saved result unavailable. Retry loading the result.'
};
const baselineColumns: readonly ComparisonTableColumn[] = [
	{ id: 'baseline:most-frequent', label: 'Most frequent class baseline' },
	{ id: 'baseline:class-share', label: 'Random by class share baseline' }
];
const baselineMarks: readonly BaselineMark[] = baselineColumns.map(({ id, label }, i) => ({
	id,
	label,
	value: i === 0 ? 1 / 3 : 0.325
}));
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 })
	.format;
const points = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format;
const signed = new Intl.NumberFormat('en-GB', {
	signDisplay: 'exceptZero',
	maximumFractionDigits: 1
}).format;
const formatPoints = (value: number) => `${points(value * 100)} pp`;

const matchingFolds = 'Unavailable · This analysis needs matching Cross-Validation folds.';
const matchingRows = 'Unavailable · The selected runs did not score the same held-out rows.';
const noSavedRanking = 'Unavailable · No saved ranking scores';
const noSavedProbabilities = 'Unavailable · No saved probabilities';
const notApplicable = 'Not applicable';

const classLabels: ClassErrorBarsLabels = {
	class: 'Actual class',
	model: 'Model',
	errorRate: 'Error rate',
	unavailable: 'Unavailable',
	showData: 'Show data table',
	xAxis: 'Error rate (%)',
	yAxis: 'Actual class',
	errorCountHeading: 'Error count',
	errorCountCell: (errors, total) => `${errors} of ${total}`,
	legendLabel: 'Models in this comparison',
	description: (rows) => `Error rates for ${rows.map((row) => row.label).join(', ')}.`
};
const agreementLabels: InstanceAgreementLabels = {
	correctModels: 'Correct models',
	rowCount: 'Held-out rows',
	showData: 'Show data table',
	bucket: (correct) => String(correct),
	xAxis: (total) => `Correct models (out of ${total})`,
	yAxis: 'Held-out rows',
	shareHeading: 'Share',
	description: (counts) =>
		counts.map((count, i) => `${i} correct models: ${count} rows`).join('. ')
};
const ropeLabels: RopeBarLabels = {
	width: 'Equivalence width (percentage points)',
	invalidWidth: 'Enter 0.1 to 10 percentage points.',
	aHigher: 'Model A scores higher',
	bHigher: 'Model B scores higher',
	equivalent: 'Within the equivalence width',
	loading: 'Analysing paired folds…',
	unavailable: matchingFolds,
	error: 'The paired analysis failed. Other results are still available.',
	retry: 'Retry analysis',
	outcome: 'Outcome',
	probability: 'Probability',
	showData: 'Show data table',
	xAxis: 'Probability (%)',
	frequencyHeading: 'Frequency',
	inHundred: (count) => `${count} in 100`,
	description: (a, b, low, equivalent, high) =>
		`${a} scores higher in ${low} of 100, equivalent in ${equivalent}, ${b} scores higher in ${high}.`,
	liveStatus: (status, summary) => status || summary,
	modelHigher: (label) => `${label} scores higher`
};

const threeClasses = ['Setosa', 'Versicolor', 'Virginica'];
const landCover = [
	'Bare ground',
	'Broadleaf forest',
	'Coniferous forest',
	'Cropland',
	'Dune',
	'Evergreen forest',
	'Flooded vegetation',
	'Grassland',
	'Heath',
	'Industrial',
	'Lake',
	'Marsh',
	'Meadow',
	'Mixed forest',
	'Orchard',
	'Pasture',
	'Peatland',
	'Reedbed',
	'Residential',
	'River',
	'Saltmarsh',
	'Scrub'
];
const widthChoices = { narrow: 0.005, initial: 0.01, wide: 0.02 };
const foldEvidence = {
	first: { scores: [0.83, 0.847, 0.883, 0.852], mean: 0.853, sd: 0.022 },
	second: { scores: [0.88, 0.87, 0.91, 0.87], mean: 0.8825, sd: 0.019 }
};

function column(model: ComparisonControlModelOption): ComparisonTableColumn {
	return {
		id: `model:${model.num}`,
		label: model.label,
		featureCountLabel: '4 features',
		swatch: model
	};
}

function row(
	id: string,
	label: string,
	columns: readonly ComparisonTableColumn[],
	cell: (column: ComparisonTableColumn, index: number) => ComparisonMetricCell
): ComparisonMetricRow {
	return {
		id,
		label,
		cells: Object.fromEntries(columns.map((col, i) => [col.id, cell(col, i)]))
	};
}

function data(
	text: string | null,
	reason = notApplicable,
	kind: 'text' | 'number' = 'number'
): ComparisonMetricCell {
	return text === null ? { text: reason, kind: 'unavailable' } : { text, kind };
}

function group(
	id: string,
	heading: string | null,
	rows: readonly ComparisonMetricRow[]
): ComparisonTableGroup {
	return { id, heading, rows };
}

function modelValue(column: ComparisonTableColumn, a: string, b: string): string {
	return column.swatch?.num === 2 ? b : a;
}

function overview(
	selected: readonly ComparisonControlModelOption[],
	scenario: ComparisonReviewScenario,
	expanded: boolean
): ComparisonMetricTableData {
	const aligned = scenario === 'aligned';
	const columns = [...selected.map(column), ...(aligned ? baselineColumns : [])];
	const scoped = aligned ? 'Cross-Validation · pooled held-out' : 'One-Shot · test split';
	const classification = (
		id: string,
		title: string,
		a: string,
		b: string,
		baseline: readonly string[],
		best = false
	) =>
		row(id, title, columns, (col, i) => {
			if (!col.swatch) return data(baseline[i - selected.length] ?? null, noSavedRanking);
			return {
				...data(modelValue(col, a, b)),
				...(best && aligned && selected.length === 2 && col.swatch.num === 2
					? { mark: 'Best' }
					: {})
			};
		});
	const metric = (id: string, title: string, a: string, b: string, reason = notApplicable) =>
		row(id, title, columns, (col) =>
			col.swatch
				? data(
						scenario === 'mixed' &&
							col.swatch.num === 2 &&
							reason === noSavedProbabilities
							? null
							: modelValue(col, a, b),
						reason
					)
				: data(null, reason)
		);
	const core = [
		classification('balanced', 'Balanced accuracy', '86.7%', '88.3%', ['33.3%', '32.5%'], true),
		classification('f1', 'Macro-F1', '86.5%', '88.6%', ['18.2%', '32.4%'], true)
	];
	const groups = [
		group('evaluation', null, [
			row('evaluation-method', 'Evaluation method', columns, (col) =>
				data(
					scenario === 'mixed' && col.swatch?.num !== 1
						? 'Cross-Validation · pooled held-out'
						: scoped,
					notApplicable,
					'text'
				)
			)
		]),
		group(
			'classification',
			expanded ? 'Classification Performance' : null,
			expanded
				? [
						...core,
						classification(
							'accuracy',
							'Accuracy',
							'87.5%',
							'90%',
							['37.5%', '32.5%'],
							true
						),
						classification(
							'mcc',
							'Matthews correlation coefficient (MCC)',
							'0.81',
							'0.85',
							['0', '−0.01'],
							true
						)
					]
				: core
		),
		...(expanded
			? [
					group('ranking', 'Ranking Performance', [
						classification('roc', 'ROC-AUC', '92.4%', '92.4%', ['50%']),
						classification('ap', 'Average precision', '91.1%', '90.5%', [], false)
					]),
					group('probability', 'Probability Quality', [
						metric('log-loss', 'Log loss', '0.322', '0.401', noSavedProbabilities),
						metric('brier', 'Brier score', '0.136', '0.152', noSavedProbabilities),
						metric(
							'ece',
							'Expected calibration error (ECE)',
							'4.2%',
							'5.1%',
							noSavedProbabilities
						)
					]),
					group('counts', 'Classification Counts', [
						classification('errors', 'Held-out errors', '10', '8', ['50', '54']),
						...(scenario === 'states'
							? [
									metric('false-positive', 'False positives', '4', '3'),
									metric('false-negative', 'False negatives', '6', '5')
								]
							: [])
					]),
					group('stability', 'Generalisation & Stability', [
						metric('gap', 'Train–test balanced-accuracy gap', '+4.3 pp', '+6.8 pp'),
						row('sd', 'Held-out fold standard deviation', columns, (col) =>
							col.swatch && !(scenario === 'mixed' && col.swatch.num === 1)
								? data(modelValue(col, '2.2 pp', '1.7 pp'))
								: data(null)
						),
						row('iqr', 'Held-out fold interquartile range', columns, (col) =>
							col.swatch && !(scenario === 'mixed' && col.swatch.num === 1)
								? data(modelValue(col, '1.3 pp', '1.8 pp'))
								: data(null)
						)
					])
				]
			: [])
	];
	return { columns, groups, caption: 'Model scores and baselines', rowHeading: 'Measure' };
}

function renderTable(table: ComparisonMetricTableData) {
	return html`<app-comparison-metric-table
		id="overview-table"
		.columns=${table.columns}
		.groups=${table.groups}
		.caption=${table.caption}
		.rowHeading=${table.rowHeading}></app-comparison-metric-table>`;
}

function alertIcon() {
	return html`<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
		<path
			d="M12 3 2 21h20L12 3Zm0 6v5m0 3v1"
			fill="none"
			stroke="currentColor"
			stroke-width="1.75"
			stroke-linecap="round"
			stroke-linejoin="round"></path>
	</svg>`;
}

function notice(message: string, type: 'alert' | 'info' = 'alert') {
	return html`<div class=${`notification notification-${type}`}>
		${alertIcon()}
		<p class="notification-text">${message}</p>
	</div>`;
}

/** Fixture-only comparison page. Choices and evidence are local to the canvas. */
@customElement('app-compare-results-review')
export class AppCompareResultsReview extends LitElement {
	static override styles = [
		buttonStyles,
		metricTileStyles,
		notificationStyles,
		pageHeaderStyles,
		resultsStyles,
		css`
			main {
				margin-inline-start: var(--sidebar-width);
			}
			@media (width <= 50rem) {
				main {
					margin-inline-start: 0;
				}
			}
			app-comparison-model-selector {
				margin: 1.5rem clamp(1rem, 3vw, 2rem);
			}
			.icon {
				flex: none;
				inline-size: 1.5rem;
				block-size: 1.5rem;
			}
			:host([hidden]) {
				display: none;
			}
		`
	];

	/** Review scenario to load into the canvas. */
	@property({ attribute: false }) accessor scenario: ComparisonReviewScenario = 'aligned';

	@state() private accessor selected: readonly number[] = [1, 2];
	@state() private accessor pair: readonly [number, number] = [1, 2];
	@state() private accessor opened = new Set<string>();
	@state() private accessor classFilter: number | null = null;
	@state() private accessor sort: ImportanceSort = 'average';
	@state() private accessor share = false;
	@state() private accessor showAll = false;
	@state() private accessor ropeWidth = widthChoices.initial;
	@state() private accessor retryState: 'error' | 'loading' = 'error';
	@state() private accessor resultRecovered = false;

	/** Give each named canvas a clean set of review choices. */
	protected override willUpdate(changed: PropertyValues<this>): void {
		if (changed.has('scenario') && changed.get('scenario') !== undefined) this.reset();
	}

	/** Fresh mounts start with the published fixture selection and closed Details. */
	override disconnectedCallback(): void {
		this.reset();
		super.disconnectedCallback();
	}

	private reset(): void {
		this.selected = [1, 2];
		this.pair = [1, 2];
		this.opened = new Set();
		this.classFilter = null;
		this.sort = 'average';
		this.share = false;
		this.showAll = false;
		this.ropeWidth = widthChoices.initial;
		this.retryState = 'error';
		this.resultRecovered = false;
	}

	private commitSelection(event: CustomEvent<{ selected: number[] }>): void {
		this.selected = event.detail.selected;
		if (this.selected.length < 2) {
			this.opened = new Set([...this.opened].filter((section) => section === 'overview'));
		}
		const [a, b] = this.selected;
		if (
			a !== undefined &&
			b !== undefined &&
			!this.pair.every((num) => this.selected.includes(num))
		) {
			this.pair = [a, b];
		}
	}

	private commitPair(event: CustomEvent<{ pairA: number; pairB: number }>): void {
		this.pair = [event.detail.pairA, event.detail.pairB];
		this.classFilter = null;
	}

	private toggle(id: string, button: HTMLButtonElement): void {
		const opened = new Set(this.opened);
		if (opened.has(id)) {
			const focused = this.shadowRoot?.activeElement;
			if (focused && this.shadowRoot?.getElementById(`${id}-details`)?.contains(focused))
				button.focus();
			opened.delete(id);
		} else {
			opened.add(id);
		}
		this.opened = opened;
	}

	private section(
		id: string,
		title: string,
		description: string,
		summary: TemplateResult,
		details?: () => TemplateResult,
		unavailable?: string
	) {
		const open = this.opened.has(id) && !unavailable;
		const isOverview = id === 'overview';
		const controls =
			isOverview && details ? 'overview-table' : open ? `${id}-details` : undefined;
		const showButton = details || unavailable;
		return html`<section class="results-section" aria-labelledby=${`${id}-heading`}>
			<header class="results-section-header">
				<h2 class="results-section-title" id=${`${id}-heading`}>${title}</h2>
				<p class="results-section-description">${description}</p>
				${showButton
					? html`<div class="results-section-actions">
							<button
								class="btn"
								type="button"
								aria-expanded=${String(open)}
								aria-controls=${ifDefined(controls)}
								?disabled=${Boolean(unavailable)}
								@click=${(event: Event) =>
									this.toggle(id, event.currentTarget as HTMLButtonElement)}>
								${open ? 'Hide' : 'Show'} details<span class="visually-hidden">
									for ${title}</span
								>
							</button>
						</div>`
					: nothing}
			</header>
			<div class="results-section-summary">
				${summary}${unavailable ? notice(unavailable) : nothing}
			</div>
			${open && details && !isOverview
				? html`<div class="results-section-details" id=${`${id}-details`}>
						${details()}
					</div>`
				: nothing}
		</section>`;
	}

	private foldScores(selected: readonly ComparisonControlModelOption[]) {
		const mixed = this.scenario === 'mixed';
		const series: FoldSeries[] = selected
			.filter(({ num }) => !mixed || num !== 1)
			.map(({ num, label, color }) => {
				const { scores, mean, sd } = num === 1 ? foldEvidence.first : foldEvidence.second;
				return {
					num,
					label,
					color,
					id: `model:${num}`,
					values: scores.map((score, i) => ({
						score,
						timingLabel: `${points(0.35 + i / 20)} s`
					})),
					mean,
					sd
				};
			});
		const baselines = mixed ? [] : baselineMarks;
		const columns = [...selected.map(column), ...(mixed ? [] : baselineColumns)];
		const fold = (index: number, timing: boolean) =>
			row(`fold-${index}`, `Fold ${index + 1}`, columns, (col) => {
				const point = series.find((item) => item.id === col.id)?.values[index];
				return point
					? data(timing ? point.timingLabel : percent(point.score))
					: data(null, col.swatch ? 'One-Shot · no folds' : 'No per-fold reference');
			});
		const caption = 'Held-out balanced accuracy by fold';
		const comparisonTable: ComparisonMetricTableData = {
			columns,
			caption,
			rowHeading: 'Fold',
			groups: [
				group(
					'folds',
					'Balanced accuracy',
					[0, 1, 2, 3].map((index) => fold(index, false))
				),
				group('fold-summary', 'Fold summary', [
					row('mean', 'Mean', columns, (col) => {
						const mean =
							series.find((item) => item.id === col.id)?.mean ??
							baselines.find((item) => item.id === col.id)?.value;
						return mean === undefined
							? data(null, 'One-Shot · no folds')
							: data(percent(mean));
					}),
					row('sd', 'Sample standard deviation', columns, (col) => {
						const sd = series.find((item) => item.id === col.id)?.sd;
						return sd == null ? data(null) : data(formatPoints(sd));
					})
				]),
				group(
					'timing',
					'Fit and scoring time by fold',
					[0, 1, 2, 3].map((index) => fold(index, true))
				)
			]
		};
		return html`
			<h3>Durations</h3>
			<ul>
				${repeat(
					selected,
					(model) => model.num,
					(model) =>
						html`<li>
							${model.label} ·
							${mixed && model.num === 1
								? 'Fit time: 0.35 s'
								: 'Fit and scoring time across folds: 1.7 s'}
						</li>`
				)}
			</ul>
			${series.length > 0
				? html`<app-fold-strip
						.series=${series}
						.baselines=${baselines}
						.formatPercent=${percent}
						.caption=${{ title: caption, takeaway: '' }}
						.labels=${englishFoldStripLabels}
						.comparisonTable=${comparisonTable}></app-fold-strip>`
				: notice(matchingFolds)}
		`;
	}

	private classErrors(selected: readonly ComparisonControlModelOption[]) {
		const mixed = this.scenario === 'mixed';
		const rows: ClassErrorRowView[] = threeClasses.map((label, classIndex) => ({
			label,
			classIndex,
			models: selected.map(({ num, label: model, color }) => {
				const counts = num === 1 ? [0, 3, 7] : [1, 2, 5];
				const support = num === 1 ? [25, 30, 25][classIndex]! : [30, 25, 25][classIndex]!;
				const errorCount =
					mixed && classIndex === 2 && num === 1 ? null : counts[classIndex]!;
				return {
					num,
					label: model,
					modelColor: color,
					errorCount,
					support: errorCount === null ? null : support,
					errorRate: errorCount === null ? null : errorCount / support
				};
			})
		}));
		const columns = selected.map((model) => ({
			...column(model),
			label: mixed
				? `${model.label} · ${model.num === 1 ? 'Test split' : 'Pooled held-out'}`
				: model.label
		}));
		const caption = 'Held-out classification errors by actual class';
		const comparisonTable: ComparisonMetricTableData = {
			columns,
			caption,
			rowHeading: 'Actual class',
			groups: [
				group(
					'rates',
					'Error rate',
					rows.map((item) =>
						row(String(item.classIndex), item.label, columns, (_col, i) => {
							const value = item.models[i]?.errorRate;
							return value == null
								? data(null, 'Unavailable · No held-out rows')
								: data(percent(value));
						})
					)
				),
				group(
					'counts',
					'Error count',
					rows.map((item) =>
						row(String(item.classIndex), item.label, columns, (_col, i) => {
							const model = item.models[i];
							return !model || model.errorCount === null || model.support === null
								? data(null, 'Unavailable · No held-out rows')
								: data(`${model.errorCount} of ${model.support}`);
						})
					)
				)
			]
		};
		return html`<app-class-error-bars
			.rows=${rows}
			.caption=${{ title: caption, takeaway: '' }}
			.formatPercent=${percent}
			.labels=${classLabels}
			.comparisonTable=${comparisonTable}></app-class-error-bars>`;
	}

	private pairPicker(selected: readonly ComparisonControlModelOption[]) {
		const [a, b] = this.pair;
		const name = (num: number) => selected.find((model) => model.num === num)?.label ?? '';
		return html`<app-model-pair-picker
			.models=${selected}
			.pairA=${a}
			.pairB=${b}
			.labels=${{
				legend: 'Models to compare',
				modelA: 'Model A',
				modelB: 'Model B',
				swap: 'Swap',
				order: `Model A: ${a} · ${name(a)}. Model B: ${b} · ${name(b)}.`
			}}
			@app-model-pair-change=${this.commitPair}></app-model-pair-picker>`;
	}

	private matrix(manyClasses = false) {
		const labels = manyClasses ? landCover : threeClasses;
		const reversed = this.pair[0] > this.pair[1];
		const sign = reversed ? -1 : 1;
		const [labelA, labelB] = this.pair.map(
			(num) => models.find((model) => model.num === num)!.label
		);
		const [trueIndex, predictedIndex] = [1, 2];
		const largest = { trueIndex, predictedIndex, count: 3 * sign };
		const counts = Array.from({ length: labels.length ** 2 }, (_, index) => {
			if (index === trueIndex * labels.length + predictedIndex) return 3 * sign;
			if (index === trueIndex * (labels.length + 1)) return -3 * sign;
			return 0;
		});
		const presentation: ConfusionDeltaLabels = {
			caption: `Confusion differences · ${labelA} minus ${labelB}`,
			filter: 'Actual class',
			allClasses: '20 largest actual classes',
			trueClass: 'Actual class',
			predictedClass: 'Predicted class',
			correct: 'Correct',
			takeaway: `${labels[trueIndex]} predicted as ${labels[predictedIndex]}: ${signed(largest.count)} rows.`,
			filterStatus: (label) => `Showing ${label ?? 'the 20 largest actual classes'}.`
		};
		return html`<app-confusion-delta
			.delta=${{
				labelA,
				labelB,
				labels,
				counts,
				largest,
				shownClassIndices:
					this.classFilter === null
						? labels.slice(0, 20).map((_label, i) => i)
						: [this.classFilter]
			}}
			.classFilter=${this.classFilter}
			.labels=${presentation}
			.formatSignedCount=${signed}
			@app-confusion-delta-filter-change=${(
				event: CustomEvent<{ classFilter: number | null }>
			) => {
				this.classFilter = event.detail.classFilter;
			}}></app-confusion-delta>`;
	}

	private equivalence(recovery = false) {
		const [a, b] = this.pair;
		const identity = (num: number) => {
			const model = models.find((item) => item.num === num)!;
			return { num, label: model.label, modelColor: model.color };
		};
		const middle =
			this.ropeWidth < widthChoices.initial
				? 0.1
				: this.ropeWidth >= widthChoices.wide
					? 0.35
					: 0.2;
		const below = a < b ? 0.68 - (middle - 0.2) : 0.12;
		return html`<app-rope-bar
			.status=${recovery ? this.retryState : 'ready'}
			.result=${recovery
				? null
				: {
						probabilityLower: below,
						probabilityEquivalent: middle,
						probabilityHigher: 1 - below - middle
					}}
			.ropeWidth=${this.ropeWidth}
			.modelA=${identity(a)}
			.modelB=${identity(b)}
			.labels=${ropeLabels}
			.formatPercent=${percent}
			.caption=${{ title: 'Practical equivalence on matched folds', takeaway: '' }}
			@app-rope-width-change=${(event: CustomEvent<{ ropeWidth: number }>) => {
				this.ropeWidth = event.detail.ropeWidth;
			}}
			@app-rope-retry=${() => {
				this.retryState = 'loading';
			}}></app-rope-bar>`;
	}

	private importance(selected: readonly ComparisonControlModelOption[]) {
		const mixed = this.scenario === 'mixed';
		const many = importanceScenario('many-features');
		const names = new Set(many[0]!.evaluation.featureImportance!.features.slice(0, 16));
		const cv = many.map((model) => {
			const raw = model.evaluation.featureImportance!;
			const indices = Array.from(raw.features.keys()).filter((i) =>
				names.has(raw.features[i]!)
			);
			const features = indices.map((i) => raw.features[i]!);
			return {
				...model,
				evaluation: {
					...model.evaluation,
					featureImportance: {
						...raw,
						features,
						partitions: raw.partitions.map((partition) => ({
							...partition,
							importances: Float64Array.from(
								indices.flatMap((i) =>
									Array.from(
										partition.importances.subarray(
											i * partition.nRepeats,
											(i + 1) * partition.nRepeats
										)
									)
								)
							)
						}))
					}
				}
			};
		});
		const shot = importanceScenario('one-shot');
		const cohorts = mixed
			? [
					{
						label: 'Cross-Validation',
						source: cv,
						selected: selected.filter((item) => item.num !== 1)
					},
					{
						label: 'One-Shot',
						source: shot,
						selected: selected.filter((item) => item.num === 1)
					}
				]
			: [{ label: '', source: cv, selected }];
		return html`${cohorts.map((cohort) => {
			if (cohort.selected.length === 0) return nothing;
			const view = buildImportanceComparison(
				cohort.selected.map((model) => ({
					...(cohort.source.find((value) => value.num === model.num) ??
						cohort.source[0]!),
					num: model.num,
					label: model.label,
					modelColor: model.color
				})),
				{
					sort: this.sort,
					share: this.share,
					showAll: this.showAll,
					ropeWidth: this.ropeWidth
				}
			);
			const columns = view.models
				.filter((model) => model.status === 'eligible')
				.map((model) =>
					column({ num: model.num, label: model.label, color: model.modelColor })
				);
			const table: ComparisonMetricTableData = {
				columns,
				caption: cohort.label
					? `${cohort.label} feature importance by model`
					: 'Feature importance by model',
				rowHeading: 'Feature and statistic',
				groups: view.rows.map((feature) => {
					const metric = (
						name: string,
						value: (cell: NonNullable<(typeof feature.cells)[number]>) => string | null
					) =>
						row(name, name, columns, (col) => {
							const index = view.models.findIndex(
								(model) => `model:${model.num}` === col.id
							);
							const cell = feature.cells[index];
							return cell
								? data(value(cell), englishImportanceLabels.unavailableCell)
								: data(null, englishImportanceLabels.notUsedByModel);
						});
					return group(feature.feature, feature.feature, [
						metric('Rank', (cell) => (cell.rank === null ? null : String(cell.rank))),
						metric('Mean drop', (cell) => `${signed(cell.meanImportance * 100)} pp`),
						...(this.share
							? [
									metric('Share of model total', (cell) =>
										cell.share === null ? null : percent(cell.share)
									)
								]
							: []),
						...(view.evaluatedOn === 'single-holdout'
							? [metric('Shuffle noise', (cell) => formatPoints(cell.monteCarloSe))]
							: [
									metric('Variation across folds', (cell) =>
										cell.sdAcrossFolds === null
											? null
											: formatPoints(cell.sdAcrossFolds)
									)
								]),
						metric(
							'Folds with a positive drop',
							(cell) => `${cell.positiveFolds} of ${cell.folds}`
						),
						metric('Note', (cell) =>
							cell.signal === 'negative'
								? 'Shuffling helped'
								: cell.signal === 'unclear'
									? 'No reliable effect'
									: feature.disagreement
										? 'Models disagree'
										: 'Consistent effect'
						)
					]);
				})
			};
			return html`${cohort.label ? html`<h3>${cohort.label}</h3>` : nothing}
				<app-importance-comparison
					.view=${view}
					.sort=${this.sort}
					.share=${this.share}
					.showAll=${this.showAll}
					.formatDrop=${importanceFormatters.formatDrop}
					.formatSpread=${importanceFormatters.formatSpread}
					.formatShare=${importanceFormatters.formatShare}
					.formatRank=${importanceFormatters.formatRank}
					.labels=${{
						...englishImportanceLabels,
						chartLabel: 'Feature importance display',
						showTop: (count: number) => `Show first ${count} features`
					}}
					.comparisonTable=${table}
					@app-importance-sort-change=${(
						event: CustomEvent<{ sort: ImportanceSort }>
					) => {
						this.sort = event.detail.sort;
					}}
					@app-importance-share-change=${(event: CustomEvent<{ share: boolean }>) => {
						this.share = event.detail.share;
					}}
					@app-importance-show-all-change=${(
						event: CustomEvent<{ showAll: boolean }>
					) => {
						this.showAll = event.detail.showAll;
					}}></app-importance-comparison>`;
		})}`;
	}

	private agreement(selectedCount: number) {
		const counts = Array.from({ length: selectedCount + 1 }, (_unused, i) =>
			i === selectedCount ? 68 : i <= 1 ? 6 : 0
		);
		const title = 'How many models classified each held-out row correctly';
		return this.section(
			'agreement',
			'Instance Agreement',
			'See how often the models were correct on the same held-out rows.',
			html`<ul class="metric-tiles" role="list">
					<li class="metric-tile">
						<a
							class="metric-tile-help-link"
							href="#instance-agreement-help"
							@click=${(event: Event) => {
								event.preventDefault();
								const help =
									this.shadowRoot?.getElementById('instance-agreement-help');
								if (help instanceof HTMLDetailsElement) {
									help.open = true;
									help.querySelector('summary')?.focus();
								}
							}}>
							Understand metric<span class="visually-hidden">
								for instance agreement</span
							>
							<svg
								class="icon"
								aria-hidden="true"
								focusable="false"
								viewBox="0 0 24 24">
								<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" />
								<path
									d="M9.5 9.5c0-3 5-3 5 0 0 1.5-2.5 2-2.5 3.5m0 2v1"
									fill="none"
									stroke="currentColor" />
							</svg>
						</a>
						<div class="metric-tile-value">85%</div>
						<div class="metric-tile-label">
							Matched rows all selected models classified correctly
						</div>
					</li>
				</ul>
				<p>6 matched rows were missed by every model.</p>`,
			() =>
				html`<app-instance-agreement
					.counts=${{ counts }}
					.caption=${{ title, takeaway: '' }}
					.labels=${agreementLabels}
					.formatPercent=${percent}></app-instance-agreement>`
		);
	}

	private comparisonStates(selected: readonly ComparisonControlModelOption[]) {
		return html`
			${this.section(
				'pair',
				'Pairwise Comparison',
				'Inspect prediction count differences for a dataset with many actual classes.',
				this.pairPicker(selected),
				() => this.matrix(true)
			)}
			${this.section(
				'saved-results',
				'Saved results',
				'Recover a saved result to include it in the comparison.',
				this.resultRecovered
					? notice('Saved result loaded.', 'info')
					: html` ${notice('Could not load a saved result.')}
							<button
								class="btn"
								type="button"
								@click=${() => {
									this.resultRecovered = true;
								}}>
								Retry loading result
							</button>`
			)}
			${this.section(
				'equivalence',
				'Practical Equivalence',
				'Check whether matching fold scores suggest a meaningful difference.',
				html``,
				() => this.equivalence(true)
			)}
			${this.section(
				'reference',
				'Reference Scores',
				'See which reference predictions can be compared on the selected held-out rows.',
				notice('The selected runs saved different baseline reports.')
			)}
		`;
	}

	protected override render() {
		const options =
			this.scenario === 'states' && !this.resultRecovered
				? [...models.slice(0, -1), unavailableModel]
				: models;
		const selected = options.filter((model) => this.selected.includes(model.num));
		const mixed = this.scenario === 'mixed';
		const expanded = this.opened.has('overview');
		const canCompare = selected.length >= 2;
		return html`
			<app-sidebar></app-sidebar>
			<main id="content">
				<header class="page-header">
					<h1 tabindex="-1">Compare Results</h1>
					<p>Compare performance metrics across trained models.</p>
				</header>
				<app-comparison-model-selector
					.models=${options}
					.selected=${this.selected}
					.labels=${{
						models: 'Select Models to Compare',
						limit: 'Select eight models or fewer to update the comparison.'
					}}
					@app-comparison-selection-change=${this
						.commitSelection}></app-comparison-model-selector>
				${this.section(
					'overview',
					'Overview',
					'Compare headline scores and evaluation methods across the selected models.',
					canCompare
						? html`
								${mixed
									? notice(
											'These models used different evaluation methods. Compare individual scores in their own context.'
										)
									: nothing}
								<p>
									<strong>Best-value marks</strong> · A mark appears only for a
									unique best value among comparable models.
								</p>
								${renderTable(overview(selected, this.scenario, expanded))}
							`
						: notice('Select at least two models to compare.'),
					canCompare ? () => html`` : undefined
				)}
				${!canCompare
					? nothing
					: this.scenario === 'states'
						? this.comparisonStates(selected)
						: html`
								${this.section(
									'fold-scores',
									'Fold Scores',
									'Inspect variation across held-out folds and compare saved timings.',
									html`<p>
										${mixed
											? 'Only Cross-Validation runs have held-out folds.'
											: 'The selected runs share four held-out folds.'}
									</p>`,
									() => this.foldScores(selected)
								)}
								${this.section(
									'class-errors',
									'Class Errors',
									'Compare the errors each model made for each actual class.',
									html``,
									() => this.classErrors(selected)
								)}
								${this.section(
									'pair',
									'Pairwise Comparison',
									'Compare the selected models on the same held-out rows.',
									this.pairPicker(selected),
									() => this.matrix(),
									mixed ? matchingRows : undefined
								)}
								${this.section(
									'equivalence',
									'Practical Equivalence',
									'Assess how often the paired scores differ by a meaningful amount.',
									html``,
									() => this.equivalence(),
									mixed ? matchingFolds : undefined
								)}
								${mixed
									? this.section(
											'agreement',
											'Instance Agreement',
											'See how often the models were correct on the same held-out rows.',
											html``,
											undefined,
											matchingRows
										)
									: this.agreement(selected.length)}
							`}
				${canCompare
					? this.section(
							'importance',
							'Feature Importance',
							'See how shuffling features changed each model’s held-out score.',
							html``,
							() => this.importance(selected)
						)
					: nothing}
				${this.scenario === 'aligned' && canCompare
					? html`<details class="results-section" id="instance-agreement-help">
							<summary>Instance Agreement Help preview</summary>
							<p>
								Instance agreement counts how many selected models independently
								classify each matched held-out row correctly.
							</p>
						</details>`
					: nothing}
			</main>
		`;
	}
}
