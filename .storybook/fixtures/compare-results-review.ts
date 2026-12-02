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
import { roundRopeFrequencies, type RopeBarLabels } from '../../src/features/results/app-rope-bar';
import type { ConfusionDeltaLabels } from '../../src/features/results/app-confusion-delta';
import {
	buildFoldStripView,
	createResultsFormatters,
	type BaselineMark
} from '../../src/features/results/results-view-model';
import {
	agreementCounts,
	classErrorRows,
	comparisonConfusionView,
	comparisonTableRow,
	groupComparisons,
	type ComparisonModel
} from '../../src/features/results/comparison-model';
import { buildImportanceComparison } from '../../src/features/results/importance-comparison-view-model';
import type { ComparisonColumn, ImportanceSort } from '../../src/types/state';
import {
	englishFoldStripLabels,
	englishImportanceLabels,
	englishSummaryLabels,
	importanceFormatters
} from '../../tests/fixtures/results/labels';
import { germanCreditModels, germanCreditRope } from './compare-results-evidence';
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

const capturedOptions: readonly ComparisonControlModelOption[] = germanCreditModels.map(
	(model) => ({
		num: model.num,
		label: model.label,
		color: model.modelColor
	})
);
const edgeOptions: readonly ComparisonControlModelOption[] = [
	...capturedOptions,
	{ num: 4, label: 'Random Forest Classifier', color: 'purple' },
	{ num: 5, label: 'Gradient Boosting Classifier', color: 'red' },
	{ num: 6, label: 'Support Vector Classifier', color: 'green' },
	{ num: 7, label: 'K-Nearest Neighbors', color: 'pink' },
	{ num: 8, label: 'Gaussian Naive Bayes', color: 'sky' },
	{ num: 9, label: 'Bernoulli Naive Bayes', color: 'olive' },
	{ num: 10, label: 'Multinomial Naive Bayes', color: 'neutral' }
];
const unavailableModel: ComparisonControlModelOption = {
	...edgeOptions[9]!,
	unavailableReason: 'Saved result unavailable. Retry loading the result.'
};
const initialWidth = 0.01;
const matchingFolds = 'Unavailable · This analysis needs matching Cross-Validation folds.';
const matchingRows = 'Unavailable · The selected runs did not score the same held-out rows.';
const missingResult = 'Unavailable · No captured evaluation for this model';
const unavailableWidth = 'Unavailable · This preview has no captured result for this width.';
const notApplicable = 'Not applicable';

const number = (value: number, options?: Intl.NumberFormatOptions) =>
	new Intl.NumberFormat('en-GB', options).format(value);
const format = createResultsFormatters({ number });
const signed = new Intl.NumberFormat('en-GB', {
	signDisplay: 'exceptZero',
	maximumFractionDigits: 1
}).format;

type MetricUnit = 'percent' | 'decimal' | 'count' | 'seconds' | 'points' | 'signedPoints';

function numeric(
	value: number | null | undefined,
	unit: MetricUnit,
	reason = notApplicable
): ComparisonMetricCell {
	if (value == null || !Number.isFinite(value)) return { text: reason, kind: 'unavailable' };
	const opts = { maximumSignificantDigits: 21 };
	if (unit === 'points' || unit === 'signedPoints') {
		return {
			kind: 'number',
			text: `${format[unit](value)} pp`,
			exactText: `${number(value * 100, { ...opts, signDisplay: unit === 'signedPoints' ? 'exceptZero' : 'auto' })} pp`
		};
	}
	const exactText =
		unit === 'percent'
			? number(value, { ...opts, style: 'percent' })
			: unit === 'seconds'
				? number(value / 1_000, { ...opts, style: 'unit', unit: 'second' })
				: number(value, opts);
	return { text: format[unit](value), kind: 'number', exactText };
}

function copy(text: string): ComparisonMetricCell {
	return { text, kind: 'text' };
}

function saved(num: number): ComparisonModel | undefined {
	return germanCreditModels.find((model) => model.num === num);
}

function comparable(models: readonly ComparisonModel[]): boolean {
	const [first] = groupComparisons(models);
	return Boolean(first && !first.disabled && first.models.length === models.length);
}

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
	description: (a, b, higher, equivalent, lower) =>
		`${a} scores higher: ${format.percent(higher)}. Equivalent: ${format.percent(equivalent)}. ${b} scores higher: ${format.percent(lower)}.`,
	liveStatus: (status, summary) => status || summary,
	modelHigher: (label) => `${label} scores higher`
};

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
function column(model: ComparisonControlModelOption): ComparisonTableColumn {
	const features = saved(model.num)?.evaluation.featureImportance?.features.length;
	return {
		id: `model:${model.num}`,
		label: model.label,
		swatch: model,
		...(features === undefined ? {} : { featureCountLabel: `${features} features` })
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

function group(
	id: string,
	heading: string | null,
	rows: readonly ComparisonMetricRow[]
): ComparisonTableGroup {
	return { id, heading, rows };
}

function overview(
	selected: readonly ComparisonControlModelOption[],
	expanded: boolean
): ComparisonMetricTableData {
	const columns = selected.map(column);
	const records = selected.map(({ num }) => saved(num));
	const captured = records.filter((model) => model !== undefined);
	const projected = records.map((model) => model && comparisonTableRow(model));
	const canMark = captured.length === selected.length && comparable(captured);
	const measurement = (key: ComparisonColumn, label: string, unit: MetricUnit, rank = false) => {
		const cells = projected.map((model) => model?.metrics[key]);
		const complete = canMark && cells.every((cell) => cell?.value != null);
		const sameRankingSource =
			key !== 'rocAuc' ||
			(captured[0]?.evaluation.outputs.rankingScoreSource != null &&
				captured.every(
					({ evaluation }) =>
						evaluation.outputs.rankingScoreSource ===
						captured[0]!.evaluation.outputs.rankingScoreSource
				));
		const highest =
			rank && complete && sameRankingSource
				? Math.max(...cells.map((cell) => cell!.value!))
				: null;
		const tied =
			highest !== null &&
			cells.filter((cell) => format[unit](cell!.value!) === format[unit](highest)).length !==
				1;
		return row(key, label, columns, (_col, i) => {
			const stored = cells[i];
			const reason = !records[i]
				? missingResult
				: stored?.unavailableReason
					? englishSummaryLabels.reasons[stored.unavailableReason]
					: notApplicable;
			const result = numeric(stored?.value, unit, reason);
			return highest !== null && !tied && stored?.value === highest
				? { ...result, mark: 'Highest comparable value' }
				: result;
		});
	};
	const headline = [
		measurement('balancedAccuracy', 'Balanced accuracy', 'percent', true),
		measurement('macroF1', 'Macro-F1', 'percent', true)
	];
	const groups = [
		group('evaluation', null, [
			row('evaluation-method', 'Evaluation method', columns, (_col, i) => {
				const model = records[i];
				return model
					? copy(
							model.evaluation.protocol.kind === 'one_shot'
								? 'One-Shot · test split'
								: 'Cross-Validation · pooled held-out'
						)
					: numeric(null, 'count', missingResult);
			})
		]),
		group(
			'classification',
			expanded ? 'Classification Performance' : null,
			expanded
				? [
						...headline,
						measurement('accuracy', 'Accuracy', 'percent', true),
						measurement(
							'mcc',
							'Matthews correlation coefficient (MCC)',
							'decimal',
							true
						)
					]
				: headline
		)
	];
	if (expanded)
		groups.push(
			group('ranking', 'Ranking Performance', [
				measurement('rocAuc', 'ROC-AUC', 'percent', true),
				measurement('averagePrecision', 'Average precision', 'percent', true)
			]),
			group('probability', 'Probability Quality', [
				measurement('logLoss', 'Log loss', 'decimal'),
				measurement('brier', 'Brier score', 'decimal'),
				measurement('ece', 'Expected calibration error (ECE)', 'percent')
			]),
			group('counts', 'Classification Counts', [
				measurement('errors', 'Held-out errors', 'count'),
				measurement('falsePositives', 'False positives', 'count'),
				measurement('falseNegatives', 'False negatives', 'count')
			]),
			group('stability', 'Generalisation & Stability', [
				measurement('gap', 'Train–test balanced-accuracy gap', 'signedPoints'),
				measurement('sd', 'Held-out fold standard deviation', 'points'),
				measurement('iqr', 'Held-out fold interquartile range', 'points')
			])
		);
	return { columns, groups, caption: 'Model scores', rowHeading: 'Measure' };
}

function renderTable(table: ComparisonMetricTableData, id?: string) {
	return html`<app-comparison-metric-table
		id=${ifDefined(id)}
		.columns=${table.columns}
		.groups=${table.groups}
		.caption=${table.caption}
		.rowHeading=${table.rowHeading}
		.exactValuesLabel=${'Show exact values'}></app-comparison-metric-table>`;
}

function alertIcon() {
	return html`<svg
		class="icon"
		aria-hidden="true"
		focusable="false"
		viewBox="0 0 24 24"
		fill="currentColor"
		fill-rule="evenodd">
		<path
			d="M13.3 2c1 .4 1.5 1.5 2.5 3.6l5 10c1 2 1.5 2.9 1.3 3.8a3 3 0 0 1-1.2 2q-1 .8-4 .6H7.1q-3.1.1-4-.5a3 3 0 0 1-1.3-2c-.2-1 .3-2 1.3-4l5-9.9q1.3-3 2.5-3.6a3 3 0 0 1 2.6 0M12 16.8a1.3 1.3 0 1 0 0 2.5 1.3 1.3 0 0 0 0-2.6m0-10.3a1 1 0 0 0-.9.5L11 8.1v4.8l.1 1a1 1 0 0 0 1.8 0l.1-1V8.1l-.1-1a1 1 0 0 0-.9-.6"></path>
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
			.review-context {
				margin: 1rem clamp(1rem, 3vw, 2rem);
				color: var(--stone-800);
			}
			.feature-limit,
			.results-section-details > app-comparison-metric-table,
			.results-section-details > h3 {
				margin-block-start: 1rem;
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
	@state() private accessor ropeWidth = initialWidth;
	@state() private accessor retryState: 'error' | 'loading' = 'error';
	@state() private accessor resultRecovered = false;

	/** Give each named canvas a clean set of review choices. */
	protected override willUpdate(changed: PropertyValues<this>): void {
		if (changed.has('scenario')) this.reset();
	}

	/** Fresh mounts start with the published fixture selection and closed Details. */
	override disconnectedCallback(): void {
		this.reset();
		super.disconnectedCallback();
	}

	private reset(): void {
		const initial: readonly [number, number] = this.scenario === 'mixed' ? [2, 3] : [1, 2];
		this.selected = initial;
		this.pair = initial;
		this.opened = new Set();
		this.classFilter = null;
		this.sort = 'average';
		this.share = false;
		this.showAll = false;
		this.ropeWidth = initialWidth;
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

	private foldScores(records: readonly ComparisonModel[]) {
		const views = records
			.filter(({ evaluation }) => evaluation.protocol.kind === 'cross_validation')
			.map(({ evaluation, num, label, modelColor }) => {
				const view = buildFoldStripView(
					evaluation,
					{
						series: label,
						mostFrequent: 'Most frequent class reference',
						stratified: 'Random by class share reference'
					},
					format
				);
				return {
					...view,
					series: { ...view.series[0]!, id: `model:${num}`, num, color: modelColor }
				};
			});
		const baselines: readonly BaselineMark[] =
			comparable(records) && views[0]
				? views[0].baselines.filter((mark) =>
						views.every(
							(view) =>
								view.baselines.find((other) => other.id === mark.id)?.value ===
								mark.value
						)
					)
				: [];
		const columns = records.map((model) =>
			column(capturedOptions.find((option) => option.num === model.num)!)
		);
		const fold = (index: number, timing: boolean) =>
			row(`fold-${index}`, `Fold ${index + 1}`, columns, (_col, i) => {
				const { evaluation } = records[i]!;
				const partition =
					evaluation.protocol.kind === 'cross_validation'
						? evaluation.partitions[index]
						: undefined;
				return numeric(
					timing ? partition?.durationMs : partition?.test.balancedAccuracy,
					timing ? 'seconds' : 'percent',
					'One-Shot · no folds'
				);
			});
		const caption = 'Held-out balanced accuracy by fold';
		const title = 'Fold Scores';
		const description = 'Compare held-out fold scores and recorded training times.';
		const durations = group('duration', 'Durations', [
			row('one-shot-fit', 'One-Shot fit time', columns, (_col, i) =>
				numeric(
					records[i]?.evaluation.protocol.kind === 'one_shot'
						? comparisonTableRow(records[i]!).metrics.fitDuration?.value
						: null,
					'seconds'
				)
			),
			row('cv-total', 'Fit and scoring time across folds', columns, (_col, i) =>
				numeric(
					records[i]?.evaluation.protocol.kind === 'cross_validation'
						? comparisonTableRow(records[i]!).metrics.fitDuration?.value
						: null,
					'seconds'
				)
			)
		]);
		const groups =
			views.length === 0
				? [durations]
				: [
						group(
							'folds',
							'Balanced accuracy',
							views[0]!.series.values.map((_point, i) => fold(i, false))
						),
						group('fold-summary', 'Fold summary', [
							row('mean', 'Mean', columns, (col) =>
								numeric(
									views.find(({ series }) => series.id === col.id)?.series.mean,
									'percent',
									'One-Shot · no folds'
								)
							),
							row('sd', 'Sample standard deviation', columns, (col) =>
								numeric(
									views.find(({ series }) => series.id === col.id)?.series.sd,
									'points',
									'One-Shot · no folds'
								)
							)
						]),
						durations,
						group(
							'partition-timing',
							'Fit and scoring time by fold',
							views[0]!.series.values.map((_point, i) => fold(i, true))
						)
					];
		return this.section(
			'fold-scores',
			title,
			description,
			views.length
				? html`<app-fold-strip
						.presentation=${'comparison-summary'}
						.series=${views.map((view) => view.series)}
						.baselines=${baselines}
						.formatPercent=${format.percent}
						.caption=${{ title: caption, takeaway: '' }}
						.labels=${englishFoldStripLabels}></app-fold-strip>`
				: notice(matchingFolds),
			() =>
				renderTable({
					columns,
					groups,
					caption: 'Fold scores and durations by model',
					rowHeading: 'Fold'
				})
		);
	}

	private classErrors(records: readonly ComparisonModel[]) {
		const rows: ClassErrorRowView[] = classErrorRows([records[0]!]).map((first) => ({
			...first,
			models: records.flatMap(
				(model) =>
					classErrorRows([model]).find((item) => item.label === first.label)?.models ?? []
			)
		}));
		const columns = records.map((model) => {
			const source = column(capturedOptions.find((option) => option.num === model.num)!);
			return this.scenario === 'mixed'
				? {
						...source,
						label: `${model.label} · ${
							model.evaluation.protocol.kind === 'one_shot'
								? 'Test split'
								: 'Pooled held-out'
						}`
					}
				: source;
		});
		const caption = 'Held-out classification errors by actual class';
		return this.section(
			'class-errors',
			'Class Errors',
			'Compare errors by actual class.',
			html`<app-class-error-bars
				.presentation=${'comparison-summary'}
				.rows=${rows}
				.caption=${{ title: caption, takeaway: '' }}
				.formatPercent=${format.percent}
				.labels=${classLabels}></app-class-error-bars>`,
			() =>
				renderTable({
					columns,
					caption: 'Class errors by model',
					rowHeading: 'Actual class',
					groups: [
						...(['errorRate', 'errorCount', 'support'] as const).map((field) =>
							group(
								field,
								field === 'errorRate'
									? 'Error rate'
									: field === 'errorCount'
										? 'Error count'
										: 'Held-out support',
								rows.map((item) =>
									row(String(item.classIndex), item.label, columns, (col) =>
										numeric(
											item.models.find(
												({ num }) => num === col.swatch?.num
											)?.[field],
											field === 'errorRate' ? 'percent' : 'count',
											'Unavailable · No held-out rows'
										)
									)
								)
							)
						)
					]
				})
		);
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
		const [a, b] = [saved(this.pair[0]), saved(this.pair[1])];
		if (!a || !b) return notice(matchingRows);
		const observed = comparisonConfusionView(a, b, this.classFilter);
		if (!observed) return notice(matchingRows);
		const difference = manyClasses
			? {
					...observed,
					labels: landCover,
					counts: Array.from({ length: landCover.length ** 2 }, (_unused, i) =>
						i === landCover.length + 2 ? 3 : i === landCover.length + 1 ? -3 : 0
					),
					shownClassIndices:
						this.classFilter === null
							? landCover.slice(0, 20).map((_label, i) => i)
							: [this.classFilter],
					largest: null
				}
			: observed;
		const labels: ConfusionDeltaLabels = {
			caption: `Confusion differences · ${a.num} ${a.label} minus ${b.num} ${b.label}`,
			filter: 'Actual class',
			allClasses: '20 largest actual classes',
			trueClass: 'Actual class',
			predictedClass: 'Predicted class',
			correct: 'Correct',
			takeaway: '',
			filterStatus: (label) => `Showing ${label ?? 'the 20 largest actual classes'}.`
		};
		return html`<app-confusion-delta
			.delta=${difference}
			.classFilter=${this.classFilter}
			.labels=${labels}
			.formatSignedCount=${signed}
			@app-confusion-delta-filter-change=${(
				event: CustomEvent<{ classFilter: number | null }>
			) => {
				this.classFilter = event.detail.classFilter;
			}}></app-confusion-delta>`;
	}

	private equivalence(recovery = false) {
		const [a, b] = [saved(this.pair[0]), saved(this.pair[1])];
		const eligible = Boolean(
			a && b && a.evaluation.protocol.kind === 'cross_validation' && comparable([a, b])
		);
		const captured = eligible ? germanCreditRope.get(this.ropeWidth) : undefined;
		const result =
			!captured || recovery
				? null
				: a!.num < b!.num
					? captured
					: {
							probabilityHigher: captured.probabilityLower,
							probabilityEquivalent: captured.probabilityEquivalent,
							probabilityLower: captured.probabilityHigher
						};
		const status = recovery ? this.retryState : result ? 'ready' : 'unavailable';
		const title = 'Practical equivalence on matched folds';
		const summary =
			eligible || recovery
				? html`<app-rope-bar
						.presentation=${'comparison-summary'}
						.status=${status}
						.result=${result}
						.ropeWidth=${this.ropeWidth}
						.modelA=${a ?? null}
						.modelB=${b ?? null}
						.labels=${{ ...ropeLabels, unavailable: unavailableWidth }}
						.formatPercent=${format.percent}
						.caption=${{ title, takeaway: '' }}></app-rope-bar>`
				: html``;
		return this.section(
			'equivalence',
			'Practical Equivalence',
			'Compare paired fold scores within a chosen equivalence width.',
			summary,
			() => html`
				<div class="results-control-group">
					<div class="results-control-field">
						<label for="equivalence-width">${ropeLabels.width}</label>
						<input
							type="number"
							id="equivalence-width"
							required
							min="0.1"
							max="10"
							step="0.1"
							.value=${(this.ropeWidth * 100).toFixed(1)}
							@change=${(event: Event) => {
								const input = event.currentTarget as HTMLInputElement;
								if (input.validity.valid)
									this.ropeWidth = Number((input.valueAsNumber / 100).toFixed(3));
								else input.reportValidity();
							}} />
					</div>
					${recovery && status === 'error'
						? html`<button
								class="btn"
								type="button"
								@click=${() => {
									this.retryState = 'loading';
								}}>
								${ropeLabels.retry}
							</button>`
						: nothing}
				</div>
				${result ? this.equivalenceTable(result, a!, b!) : nothing}
			`,
			eligible || recovery ? undefined : matchingFolds
		);
	}

	private equivalenceTable(
		result: NonNullable<ReturnType<typeof germanCreditRope.get>>,
		a: ComparisonModel,
		b: ComparisonModel
	) {
		const values = [
			result.probabilityHigher,
			result.probabilityEquivalent,
			result.probabilityLower
		];
		const frequencies = roundRopeFrequencies(result);
		const labels = [
			`${a.num} ${a.label} scores higher`,
			ropeLabels.equivalent,
			`${b.num} ${b.label} scores higher`
		];
		const columns = [
			{ id: 'probability', label: 'Probability' },
			{ id: 'frequency', label: 'Frequency' }
		];
		return renderTable({
			columns,
			caption: 'Paired fold outcomes',
			rowHeading: 'Outcome',
			groups: [
				group(
					'outcomes',
					null,
					labels.map((label, i) =>
						row(String(i), label, columns, (col) => {
							if (col.id === 'frequency')
								return copy(ropeLabels.inHundred(frequencies[i]!));
							return {
								...numeric(values[i], 'percent'),
								text: format.percent(frequencies[i]! / 100)
							};
						})
					)
				)
			]
		});
	}

	private importance(records: readonly ComparisonModel[]) {
		const opened = this.opened.has('importance');
		const byProtocol = [
			{
				label: 'Cross-Validation',
				models: records.filter(
					({ evaluation }) => evaluation.protocol.kind === 'cross_validation'
				)
			},
			{
				label: 'One-Shot',
				models: records.filter(({ evaluation }) => evaluation.protocol.kind === 'one_shot')
			}
		].filter((cohort) => cohort.models.length > 0);
		const mixed = byProtocol.length > 1;
		const sort = mixed && this.sort === 'disagreement' ? 'average' : this.sort;
		const cohorts = byProtocol.map((cohort) => ({
			...cohort,
			view: buildImportanceComparison(cohort.models, {
				sort,
				share: this.share,
				showAll: this.showAll,
				ropeWidth: this.ropeWidth,
				...(opened ? {} : { featureLimit: 5 })
			})
		}));
		const total = Math.max(...cohorts.map(({ view }) => view.rows.length));
		const labels = {
			...englishImportanceLabels,
			caption: 'How much shuffling each column hurt the model',
			singleHoldoutNote: '',
			variation: '',
			shuffleNoise: '',
			orderCaveat: ''
		};
		return this.section(
			'importance',
			'Feature Importance',
			'Compare how shuffling features changes held-out performance.',
			html`${repeat(
				cohorts,
				({ label }) => label,
				({ label, view }) =>
					html` ${mixed ? html`<h3>${label}</h3>` : nothing}
						<app-importance-comparison
							.presentation=${'comparison-summary'}
							.view=${view}
							.sort=${sort}
							.share=${this.share}
							.showAll=${this.showAll}
							.formatDrop=${importanceFormatters.formatDrop}
							.formatSpread=${importanceFormatters.formatSpread}
							.formatShare=${importanceFormatters.formatShare}
							.formatRank=${importanceFormatters.formatRank}
							.labels=${labels}></app-importance-comparison>`
			)}`,
			() => html`
				<fieldset class="results-control-group">
					<legend>Feature importance display</legend>
					<div class="results-control-fields">
						<div class="results-control-field">
							<label for="feature-order">${labels.sort}</label>
							<select
								id="feature-order"
								.value=${sort}
								@change=${(event: Event) => {
									this.sort = (event.currentTarget as HTMLSelectElement)
										.value as ImportanceSort;
								}}>
								<option value="average" ?selected=${sort === 'average'}>
									${labels.sortAverage}
								</option>
								<option
									value="disagreement"
									?selected=${sort === 'disagreement'}
									?disabled=${mixed}>
									${labels.sortDisagreement}
								</option>
								<option value="alphabetical" ?selected=${sort === 'alphabetical'}>
									${labels.sortAlphabetical}
								</option>
							</select>
						</div>
						<label class="results-control-choice"
							><input
								type="checkbox"
								.checked=${this.share}
								@change=${(event: Event) => {
									this.share = (event.currentTarget as HTMLInputElement).checked;
								}} />
							${labels.share}</label
						>
					</div>
				</fieldset>
				${total > 15
					? html`<button
							class="btn btn-small feature-limit"
							type="button"
							@click=${() => {
								this.showAll = !this.showAll;
							}}>
							${this.showAll
								? 'Show first 15 features'
								: `Show all ${total} features`}
						</button>`
					: nothing}
				${repeat(
					cohorts,
					({ label }) => label,
					({ label, view }) => {
						const columns = view.models
							.filter((model) => model.status === 'eligible')
							.map((model) =>
								column({
									num: model.num,
									label: model.label,
									color: model.modelColor
								})
							);
						if (columns.length === 0) return nothing;
						const groups = view.rows.map((feature) => {
							const metric = (
								name: string,
								value: (
									cell: NonNullable<(typeof feature.cells)[number]>
								) => ComparisonMetricCell
							) =>
								row(name, name, columns, (col) => {
									const index = view.models.findIndex(
										({ num }) => num === col.swatch?.num
									);
									const cell = feature.cells[index];
									return cell
										? value(cell)
										: numeric(null, 'decimal', labels.notUsedByModel);
								});
							const oneShot = view.evaluatedOn === 'single-holdout';
							return group(feature.feature, feature.feature, [
								metric('Rank', (cell) =>
									numeric(cell.rank, 'count', labels.unavailableCell)
								),
								metric('Mean drop', (cell) =>
									numeric(cell.meanImportance, 'signedPoints')
								),
								...(this.share
									? [
											metric('Share of model total', (cell) =>
												numeric(
													cell.share,
													'percent',
													labels.noPositiveShareCell
												)
											)
										]
									: []),
								oneShot
									? metric('Shuffle noise', (cell) =>
											numeric(cell.monteCarloSe, 'points')
										)
									: metric('Variation across folds', (cell) =>
											numeric(
												cell.sdAcrossFolds,
												'points',
												labels.unavailableCell
											)
										),
								metric('Folds with a positive drop', (cell) =>
									copy(`${cell.positiveFolds} of ${cell.folds}`)
								),
								metric('Signal', (cell) =>
									copy(
										cell.signal === 'negative'
											? 'Shuffling helped'
											: cell.signal === 'unclear'
												? 'No reliable effect'
												: feature.disagreement
													? 'Models disagree'
													: 'Consistent effect'
									)
								)
							]);
						});
						return renderTable({
							caption: mixed
								? `${label} feature importance by model`
								: 'Feature importance by model',
							rowHeading: 'Feature and statistic',
							columns,
							groups
						});
					}
				)}
			`
		);
	}

	private agreement(records: readonly ComparisonModel[]) {
		const description = 'See how often models were correct on the same held-out rows.';
		if (!comparable(records)) {
			return this.section(
				'agreement',
				'Instance Agreement',
				description,
				html``,
				undefined,
				matchingRows
			);
		}
		const counts = agreementCounts(records);
		const total = counts.reduce((sum, count) => sum + count, 0);
		const share = numeric(counts.at(-1)! / total, 'percent');
		const columns = [
			{ id: 'count', label: 'Count' },
			{ id: 'share', label: 'Share' }
		];
		const title = 'How many models classified each held-out row correctly';
		return this.section(
			'agreement',
			'Instance Agreement',
			description,
			html`<ul class="metric-tiles" role="list">
				<li class="metric-tile">
					<a
						class="metric-tile-help-link"
						href="#instance-agreement-help"
						@click=${(event: Event) => {
							event.preventDefault();
							const help = this.shadowRoot?.getElementById('instance-agreement-help');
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
							viewBox="0 0 24 24"
							fill="currentColor"
							fill-rule="evenodd">
							<path
								d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 13a1 1 0 1 0 0 2 1 1 0 0 0 0-2m0-10.2A3 3 0 0 0 8.8 9a.8.8 0 0 0 1.4 0q.2-1.6 1.8-1.7T13.8 9q0 .6-.8 1.5l-.3.3-1 1.2a4 4 0 0 0-.4 2 .7.7 0 1 0 1.4 0q0-1.2 1.1-2.2l.3-.3q1.2-1.2 1.2-2.5c0-2-1.4-3.2-3.3-3.2"></path>
						</svg>
					</a>
					<div class="metric-tile-value" title=${ifDefined(share.exactText)}>
						${share.text}
					</div>
					<div class="metric-tile-label">
						Matched rows all selected models classified correctly
					</div>
				</li>
			</ul>`,
			() =>
				html`<app-instance-agreement
						.presentation=${'comparison-summary'}
						.counts=${{ counts }}
						.caption=${{ title, takeaway: '' }}
						.labels=${agreementLabels}
						.formatPercent=${format.percent}></app-instance-agreement
					>${renderTable({
						columns,
						caption: 'Held-out rows by number of correct models',
						rowHeading: 'Correct models',
						groups: [
							group(
								'buckets',
								null,
								counts.map((count, i) =>
									row(String(i), String(i), columns, (col) =>
										col.id === 'count'
											? numeric(count, 'count')
											: numeric(count / total, 'percent')
									)
								)
							)
						]
					})}`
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
			${this.equivalence(true)}
			${this.section(
				'reference',
				'Reference Scores',
				'See which reference predictions can be compared on the selected held-out rows.',
				notice('The selected runs saved different baseline reports.')
			)}
		`;
	}

	protected override render() {
		const states = this.scenario === 'states';
		const context = states
			? 'German Credit Risk with synthetic edge states'
			: 'German Credit Risk · Target: class';
		const options = states
			? this.resultRecovered
				? edgeOptions
				: [...edgeOptions.slice(0, -1), unavailableModel]
			: this.scenario === 'mixed'
				? capturedOptions
				: capturedOptions.slice(0, 2);
		const selected = options.filter((model) => this.selected.includes(model.num));
		const records = germanCreditModels.filter(({ num }) => this.selected.includes(num));
		const pairRecords = this.pair.map(saved).filter((model) => model !== undefined);
		const alignedPair = comparable(pairRecords);
		const alignedSelection = records.length === selected.length && comparable(records);
		const mixed = new Set(records.map(({ evaluation }) => evaluation.protocol.kind)).size > 1;
		const canCompare = selected.length >= 2;
		return html`
			<app-sidebar></app-sidebar>
			<main id="content">
				<header class="page-header">
					<h1 tabindex="-1">Compare Results</h1>
					<p>Compare performance metrics across trained models.</p>
				</header>
				<p class="review-context">${context}</p>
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
								${renderTable(
									overview(selected, this.opened.has('overview')),
									'overview-table'
								)}
							`
						: notice('Select at least two models to compare.'),
					canCompare ? () => html`` : undefined
				)}
				${!canCompare
					? nothing
					: states
						? this.comparisonStates(selected)
						: html`
								${this.foldScores(records)} ${this.classErrors(records)}
								${this.section(
									'pair',
									'Pairwise Comparison',
									'Compare the selected models on the same held-out rows.',
									this.pairPicker(selected),
									() => this.matrix(),
									alignedPair ? undefined : matchingRows
								)}
								${this.equivalence()} ${this.agreement(records)}
							`}
				${canCompare && records.length > 0 ? this.importance(records) : nothing}
				${!states && alignedSelection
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
