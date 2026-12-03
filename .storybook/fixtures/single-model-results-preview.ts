import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { resultsStyles } from '../../src/styles/results.styles';
import { tableStyles } from '../../src/styles/table.styles';
import { buttonStyles } from '../../src/styles/button.styles';
import { chicletStyles } from '../../src/styles/chiclet.styles';
import { metricTileStyles } from '../../src/styles/metric-tile.styles';
import { metricTileHelpIcon } from '../../src/styles/metric-tile-help-icon';
import { HELP_ROUTES } from '../../src/router/help-routes';
import { modelSwatchStyles } from '../../src/styles/model-swatch.styles';
import { pageHeaderStyles } from '../../src/styles/page-header.styles';
import { foldSummary } from '../../src/common/evaluation/fold-statistics';
import type { StoredEvaluation, StoredMetric } from '../../src/types/model-evaluation';
import { MODEL_COLORS, type HyperparameterValue, type ModelColor } from '../../src/types/state';
import { isClassifierId } from '../../src/features/models/model-catalogue';
import { getModelDocument } from '../../src/features/models/model-documents';
import { flatOptionMessages } from '../../src/features/models/model-option-copy';
import { normaliseModelOptions } from '../../src/features/models/model-options';
import { getOptionPolicy } from '../../src/features/models/model-presentation-policy';
import {
	buildImportanceComparison,
	importanceModelStatus
} from '../../src/features/results/importance-comparison-view-model';
import { numberedImportanceTable } from '../../src/features/results/comparison-tables';
import '../../src/features/results/app-importance-comparison';
import '../../src/features/results/app-comparison-metric-table';
import {
	buildBinaryFlowView,
	buildCalibrationView,
	buildFoldStripView,
	buildThresholdView,
	createResultsFormatters,
	type ThresholdView
} from '../../src/features/results/results-view-model';
import {
	createResultNumberFormatter,
	focusResultTableMetric,
	moveResultTableMetric,
	renderResultMetric,
	type MetricUnit
} from '../../src/features/results/result-metric-value';
import {
	englishClassMetricsLabels,
	englishImportanceLabels,
	englishFoldStripLabels,
	englishReliabilityLabels,
	englishThresholdLabels
} from '../../tests/fixtures/results/labels';
import '../../src/features/results/app-fold-strip';
import '../../src/features/results/app-confusion-flowchart';
import '../../src/features/results/app-threshold-explorer';
import '../../src/features/results/app-reliability-diagram';
import evidence from './single-model-results-evidence.json';

const number = {
	number: (value: number, options?: Intl.NumberFormatOptions) =>
		new Intl.NumberFormat('en-GB', options).format(value)
};
const format = createResultsFormatters(number);
const numeric = createResultNumberFormatter(
	number,
	{
		notApplicable: 'Unavailable',
		noUnits: 'no units',
		percentUnit: 'percent',
		shortPercentagePoints: 'pp',
		percentagePoints: (count) => (count === 1 ? 'percentage point' : 'percentage points'),
		rowUnit: (count) => (count === 1 ? 'row' : 'rows'),
		secondUnit: (count) => (count === 1 ? 'second' : 'seconds')
	},
	'en-GB'
);

function exactValue(label: string, value: number, unit: 'percent' | 'count') {
	const formatted = numeric(value, unit);
	return formatted.kind === 'number' ? { name: label, ...formatted.exact } : formatted.text;
}

type Case = (typeof evidence)[number] & { modelNum: number; modelColour: ModelColor };
const names: Record<string, string> = {
	'logistic-regression': 'Logistic Regression',
	'decision-tree-classifier': 'Decision Tree',
	'k-neighbors-classifier': 'K-Nearest Neighbours',
	'gaussian-nb': 'Gaussian Naive Bayes',
	'multinomial-nb': 'Multinomial Naive Bayes',
	'bernoulli-nb': 'Bernoulli Naive Bayes',
	'mlp-classifier': 'Multilayer Perceptron',
	'support-vector-classifier': 'Support Vector Classifier'
};
const optionMessages = flatOptionMessages();

type Metric = {
	id: string;
	label: string;
	value: number | null;
	unit: MetricUnit;
	reason?: string;
};

function storedMetric(id: string, label: string, value: StoredMetric, unit: MetricUnit): Metric {
	return value.available
		? { id, label, value: value.value, unit }
		: {
				id,
				label,
				value: null,
				unit,
				reason: `Unavailable: ${value.reason.replaceAll('-', ' ')}`
			};
}

function valueTemplate(metric: Metric, tabIndex = 0, className = '', labelId = '') {
	const n = numeric(metric.value, metric.unit, metric.reason);
	return n.kind === 'number'
		? renderResultMetric(
				metric.id,
				n.text,
				{ name: metric.label, ...n.exact },
				tabIndex,
				className,
				labelId
			)
		: n.text;
}

function renderMetricRow(metric: Metric, tabIndex: number) {
	return html`<tr>
		<th scope="row" class="cell-label">${metric.label}</th>
		${metricCell(metric, tabIndex)}
	</tr>`;
}

function metricCell(metric: Metric, tabIndex: number) {
	const className =
		metric.value === null
			? 'cell-note'
			: metric.unit === 'percent'
				? 'cell-percentage'
				: 'cell-float';
	return html`<td class=${className}>${valueTemplate(metric, tabIndex)}</td>`;
}

function optionValue(name: string, value: HyperparameterValue): string {
	if (value === null) return optionMessages[`opt.${name}.choice.null`] ?? 'None';
	if (Array.isArray(value)) return value.map((part) => number.number(part)).join(', ');
	return (
		optionMessages[`opt.${name}.choice.${String(value)}`] ??
		(typeof value === 'number'
			? number.number(value, { maximumSignificantDigits: 21 })
			: typeof value === 'boolean'
				? value
					? 'Yes'
					: 'No'
				: value)
	);
}

/** Returns one frozen, captured case for the Storybook-only host. */
export function previewCase(index: number): Case {
	return { ...evidence[index]!, modelNum: index + 1, modelColour: MODEL_COLORS[index]! };
}

/** Local, store-free workbench for reviewing the proposed single-model results layout. */
@customElement('app-single-model-results-preview')
export class AppSingleModelResultsPreview extends LitElement {
	static override styles = [
		resultsStyles,
		tableStyles,
		buttonStyles,
		chicletStyles,
		metricTileStyles,
		modelSwatchStyles,
		pageHeaderStyles,
		css`
			.model-results {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.25rem 0.5rem;
			}

			.training-summary {
				margin-inline: min(2rem, 5%);
				margin-block: 0 2rem;
				border: 1px solid var(--stone-300);
				border-radius: 0.5rem;
				background-color: var(--stone-100);
				padding: 0.75rem;
			}

			.training-summary > summary {
				min-block-size: 0;
				color: var(--stone-800);
				font-weight: bold;
			}

			.training-summary[open] > summary {
				margin-block-end: 0.5rem;
			}

			.description-list {
				display: grid;
				grid-template-columns: minmax(0, 10rem) minmax(0, 40rem);
				align-items: stretch;
				margin: 0;
			}

			.description-list > :is(dt, dd) {
				border-block-end: 1px solid var(--stone-300);
				padding-block: 0.5rem;
				font-size: 0.875rem;
			}

			.description-list > dt {
				display: flex;
				align-items: center;
				padding-inline-end: 1rem;
				font-weight: 600;
				overflow-wrap: anywhere;
			}

			.description-list > dd {
				margin: 0;
				min-inline-size: 0;
				overflow-wrap: anywhere;
			}

			.description-list > :is(dt:last-of-type, dd:last-child) {
				border-block-end: none;
			}

			.description-list dd > :first-child {
				margin-block-start: 0;
			}

			.description-list .chiclet {
				margin-inline-start: 0.5rem;
			}

			.classification-performance,
			.classification-performance .table {
				max-inline-size: 30rem;
			}
		`
	];
	@state() private accessor open: Record<string, boolean> = {};
	@state() private accessor threshold = 50;
	private readonly item: Case;
	private readonly evaluation: StoredEvaluation;

	constructor(item: Case) {
		super();
		this.item = item;
		const source = item.evaluation as unknown as StoredEvaluation & {
			featureImportance: null | { partitions: { importances: number[] }[] };
		};
		this.evaluation = {
			...source,
			featureImportance: source.featureImportance
				? {
						...source.featureImportance,
						partitions: source.featureImportance.partitions.map((part) => ({
							...part,
							importances: Float64Array.from(part.importances)
						}))
					}
				: null
		} as StoredEvaluation;
	}

	private importance(modelName: string) {
		const run = {
			num: this.item.modelNum,
			label: modelName,
			modelColor: this.item.modelColour,
			evaluation: this.evaluation
		};
		const status = importanceModelStatus(run);
		const message =
			status === 'legacy'
				? 'This older result did not save feature importance.'
				: status === 'below-baseline'
					? 'Feature importance is unavailable because the model did not beat the most-frequent baseline.'
					: 'Feature importance is unavailable for this saved result.';
		if (status !== 'eligible')
			return this.section(
				'importance',
				'Feature Importance',
				'See how shuffling each feature changes held-out performance.',
				html`<p>${message}</p>`,
				html``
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
				? 'Shuffle standard error'
				: 'Standard deviation across folds';
		const table = numberedImportanceTable(
			view,
			number,
			{
				notApplicable: 'Unavailable',
				noUnits: 'no units',
				percentUnit: 'percent',
				shortPercentagePoints: 'pp',
				percentagePoints: (count) =>
					count === 1 ? 'percentage point' : 'percentage points',
				rowUnit: (count) => (count === 1 ? 'row' : 'rows'),
				secondUnit: (count) => (count === 1 ? 'second' : 'seconds'),
				caption: 'Held-out feature importance',
				feature: 'Feature',
				drop: 'Mean drop',
				variation,
				unavailable: 'Unavailable'
			},
			'en-GB'
		);
		const labels = {
			...englishImportanceLabels,
			caption: 'How much shuffling each feature changed held-out balanced accuracy',
			axisDrop: 'Drop in balanced accuracy (percentage points)',
			legend: 'Model',
			noEffect: 'No improvement',
			description: () =>
				`How much shuffling each feature changed held-out balanced accuracy. ${variation}.`
		};
		return this.section(
			'importance',
			'Feature Importance',
			'See how shuffling each feature changes held-out performance.',
			html`<app-importance-comparison
					.presentation=${'comparison-summary'}
					.view=${view}
					.share=${false}
					.formatDrop=${format.signedPoints}
					.formatSpread=${format.points}
					.formatShare=${format.percent}
					.labels=${labels}></app-importance-comparison>
				<p>${variation}</p>`,
			html`<app-comparison-metric-table
				.columns=${table.columns}
				.groups=${table.groups}
				.caption=${table.caption}
				.rowHeading=${table.rowHeading}></app-comparison-metric-table>`
		);
	}

	private section(
		id: string,
		title: string,
		description: string,
		summary: TemplateResult,
		details: TemplateResult
	) {
		const open = Boolean(this.open[id]);
		const button = open ? 'Hide details' : 'Show details';
		return html`<section class="results-section" aria-labelledby=${id + '-title'}>
			<header class="results-section-header">
				<h2 id=${id + '-title'} class="results-section-title">${title}</h2>
				<p class="results-section-description">${description}</p>
				<div class="results-section-actions">
					<button
						class="btn"
						type="button"
						aria-label=${`${button} for ${title}`}
						aria-expanded=${String(open)}
						aria-controls=${open ? id + '-details' : nothing}
						@click=${() => {
							this.open = { ...this.open, [id]: !open };
						}}>
						${button}
					</button>
				</div>
			</header>
			<div class="results-section-summary">${summary}</div>
			${open
				? html`<div id=${id + '-details'} class="results-section-details">${details}</div>`
				: nothing}
		</section>`;
	}

	override updated(): void {
		for (const cell of this.renderRoot.querySelectorAll<HTMLElement>('[data-intensity]')) {
			const t = Number(cell.dataset.intensity);
			if (!Number.isFinite(t) || t < 0 || t > 1) continue;
			const stops = [
				[255, 255, 255],
				[20, 184, 166],
				[37, 99, 235]
			];
			const half = t <= 0.5 ? 0 : 1,
				f = half === 0 ? t * 2 : (t - 0.5) * 2;
			const rgb = stops[half]!.map((n, i) => Math.round(n + (stops[half + 1]![i]! - n) * f));
			const linear = rgb.map((n) => {
				const c = n / 255;
				return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
			});
			const luminance = 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
			cell.style.backgroundColor = `rgb(${rgb.join(', ')})`;
			cell.style.color =
				(luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05)
					? 'var(--model-swatch-ink)'
					: 'var(--surface)';
		}
	}

	private training(modelName: string) {
		const { dataset, model, target } = this.item;
		const evaluation = this.evaluation;
		const {
			classLabels,
			pooled: { test }
		} = evaluation;
		const sourceCount = dataset?.rowCount ?? 0;
		const classCountsKnown = test.sampleCount === sourceCount && sourceCount > 0;
		const column = dataset?.columns.find((column) => column.name === target);
		const id = model.modelId ?? '';
		const document = isClassifierId(id) ? getModelDocument(id) : null;
		const effective =
			document &&
			normaliseModelOptions(
				document,
				{ ...model.modelOptions, ...model.hyperparameters.values },
				{ rowCount: sourceCount, classCount: classLabels.length }
			).effective;
		const options =
			document?.options.filter(({ name }) => {
				const policy = getOptionPolicy(document.id, name);
				return (
					policy &&
					policy.kind !== 'alias' &&
					policy.kind !== 'hidden' &&
					effective?.[name] !== undefined &&
					(!policy.activeWhen || policy.activeWhen(effective))
				);
			}) ?? [];

		return html`<details class="training-summary">
			<summary>Training Details</summary>
			<dl class="description-list">
				<dt>Dataset</dt>
				<dd>${dataset?.name}</dd>
				<dt>Model</dt>
				<dd>${modelName}</dd>
				<dt>Source Records</dt>
				<dd>
					${valueTemplate({
						id: 'source-count',
						label: 'Source Records',
						value: sourceCount,
						unit: 'count'
					})}
				</dd>
				<dt>Target</dt>
				<dd>
					<p><strong>${target}</strong><span class="chiclet">${column?.type}</span></p>
					${classCountsKnown
						? html`<div
								class="table-region"
								role="region"
								tabindex="0"
								aria-labelledby="source-class-caption">
								<table
									class="table table-compact results-evidence-table"
									@focusin=${focusResultTableMetric}
									@keydown=${moveResultTableMetric}>
									<caption id="source-class-caption">
										Target Class Distribution
									</caption>
									<thead>
										<tr>
											<th scope="col">Class</th>
											<th scope="col">Rows</th>
											<th scope="col">Proportion</th>
										</tr>
									</thead>
									<tbody>
										${classLabels.map((classLabel, index) => {
											const count = test.support[index]!;
											return html`<tr>
												<th scope="row">${classLabel}</th>
												${metricCell(
													{
														id: `source-class-${index}`,
														label: `${classLabel} source rows`,
														value: count,
														unit: 'count'
													},
													index === 0 ? 0 : -1
												)}
												${metricCell(
													{
														id: `source-share-${index}`,
														label: `${classLabel} proportion`,
														value: count / sourceCount,
														unit: 'percent'
													},
													-1
												)}
											</tr>`;
										})}
									</tbody>
								</table>
							</div>`
						: html`<p>Source class distribution unavailable.</p>`}
				</dd>
				<dt>Selected Features</dt>
				<dd>
					<ul>
						${repeat(
							model.features,
							(feature) => feature,
							(feature) => html`<li>${feature}</li>`
						)}
					</ul>
				</dd>
				<dt>Training Strategy</dt>
				<dd>
					${evaluation.protocol.kind === 'cross_validation'
						? `${evaluation.protocol.folds}-fold Cross-Validation`
						: `One-Shot (${format.percent(evaluation.protocol.testRatio)} held out)`}
				</dd>
				<dt>Hyperparameters</dt>
				<dd>
					<div
						class="table-region"
						role="region"
						tabindex="0"
						aria-label="Hyperparameters">
						<table class="table table-compact">
							<thead>
								<tr>
									<th scope="col">Parameter</th>
									<th scope="col">Selected Value</th>
								</tr>
							</thead>
							<tbody>
								${repeat(
									options,
									({ name }) => name,
									({ name }) =>
										html`<tr>
											<th scope="row">
												${optionMessages[`opt.${name}.name`] ?? name}
											</th>
											<td>${optionValue(name, effective![name]!)}</td>
										</tr>`
								)}
							</tbody>
						</table>
					</div>
				</dd>
				<dt>Training Rows</dt>
				<dd>
					<ul>
						${repeat(
							evaluation.partitions,
							(fold) => fold.index,
							(fold) =>
								html`<li>
									Fold ${fold.index + 1}:
									${valueTemplate({
										id: `train-${fold.index}`,
										label: `Fold ${fold.index + 1} training rows`,
										value: fold.trainSampleCount,
										unit: 'count'
									})}
									rows
								</li>`
						)}
					</ul>
				</dd>
				<dt>Held-out Rows</dt>
				<dd>
					${valueTemplate({
						id: 'held-out-count',
						label: 'Held-out Rows',
						value: test.sampleCount,
						unit: 'count'
					})}
				</dd>
			</dl>
		</details>`;
	}

	private tile(metric: Metric, href: string) {
		return html`<li class="metric-tile">
			<a
				class="metric-tile-help-link"
				href=${href}
				aria-label=${`Understand Metric: ${metric.label}`}>
				Understand Metric${metricTileHelpIcon}
			</a>
			<div class="metric-tile-value">${valueTemplate(metric)}</div>
			<div class="metric-tile-label">${metric.label}</div>
		</li>`;
	}

	private overview() {
		const evaluation = this.evaluation;
		const report = evaluation.pooled.test;
		const ranked = [
			storedMetric('roc', 'ROC-AUC', report.rocAuc, 'percent'),
			storedMetric('ap', 'Average precision', report.averagePrecision, 'percent')
		];
		const ece: Metric = {
			id: 'ece',
			label: 'Expected calibration error',
			value: evaluation.curves.calibration?.expectedCalibrationError ?? null,
			unit: 'percent',
			reason: 'Unavailable: probabilities unavailable'
		};
		const quality = [
			storedMetric('loss', 'Log loss', report.logLoss, 'decimal'),
			storedMetric('brier', 'Brier score', report.brier, 'decimal'),
			ece
		];
		const micro: Metric = {
			id: 'accuracy',
			label: 'Accuracy',
			value: report.accuracy,
			unit: 'percent'
		};
		const balanced: Metric = {
			id: 'bal',
			label: 'Pooled balanced accuracy',
			value: report.balancedAccuracy,
			unit: 'percent'
		};
		const f1: Metric = {
			id: 'macro',
			label: 'Pooled Macro-F1',
			value: report.macroF1,
			unit: 'percent'
		};
		const classification = [
			micro,
			balanced,
			f1,
			storedMetric('mcc', 'Matthews correlation coefficient (MCC)', report.mcc, 'decimal')
		];
		const heldOutMean = foldSummary(
			evaluation.partitions.map((fold) => fold.test.balancedAccuracy)
		).mean;
		const trainMean = foldSummary(
			evaluation.partitions.map((fold) => fold.train.balancedAccuracy)
		).mean;
		const gap = trainMean - heldOutMean;

		return this.section(
			'overview',
			'Overview',
			'Pooled scores across all held-out rows.',
			html`<ul class="metric-tiles" role="list">
				${this.tile({ ...balanced, id: 'tile-bal' }, HELP_ROUTES.balancedAccuracy)}
				${this.tile({ ...f1, id: 'tile-macro' }, HELP_ROUTES.macroF1)}
			</ul>`,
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
							Classification Performance
						</caption>
						<tbody>
							${classification.map((metric, i) =>
								renderMetricRow(metric, i === 0 ? 0 : -1)
							)}
						</tbody>
						<tbody data-comparison-detail>
							<tr>
								<th scope="rowgroup" colspan="2" class="cell-subheading">
									Ranking Performance
								</th>
							</tr>
							${ranked.map((metric) => renderMetricRow(metric, -1))}
						</tbody>
						<tbody data-comparison-detail>
							<tr>
								<th scope="rowgroup" colspan="2" class="cell-subheading">
									Probability Quality
								</th>
							</tr>
							${quality.map((metric) => renderMetricRow(metric, -1))}
						</tbody>
					</table>
				</div>
				${gap >= 0.1 - 1e-12
					? html`<p class="notification">
							Training fold-mean balanced accuracy exceeds the held-out fold mean by
							${valueTemplate({
								id: 'train-gap',
								label: 'Training and held-out balanced accuracy gap',
								value: gap,
								unit: 'points'
							})}.
						</p>`
					: nothing}`
		);
	}

	private folds(modelName: string) {
		const e = this.evaluation;
		const foldNames = {
			series: modelName,
			mostFrequent: 'Most frequent class',
			stratified: 'Random by class share'
		};
		const folds = buildFoldStripView(e, foldNames, format);
		const spread = foldSummary(e.partitions.map((part) => part.test.balancedAccuracy));
		const summaries: Metric[] = [
			{
				id: 'fold-mean',
				label: 'Fold mean balanced accuracy',
				value: spread.mean,
				unit: 'percent'
			},
			{
				id: 'fold-sd',
				label: 'Held-out fold standard deviation',
				value: spread.sd,
				unit: 'points'
			},
			{
				id: 'fold-iqr',
				label: 'Held-out fold interquartile range',
				value: spread.iqr,
				unit: 'points'
			},
			{
				id: 'elapsed',
				label: 'Elapsed time',
				value: this.item.model.durationMs,
				unit: 'seconds'
			},
			{
				id: 'fit-score',
				label: 'Fit and scoring time across folds',
				value: e.partitions.reduce((sum, fold) => sum + fold.durationMs, 0),
				unit: 'seconds'
			}
		];
		const baselines = folds.baselines.map((baseline) => ({
			id: 'baseline-' + baseline.id,
			label: `${baseline.label} balanced accuracy reference`,
			value: baseline.value,
			unit: 'percent' as const
		}));
		return this.section(
			'folds',
			'Fold scores',
			'Held-out balanced accuracy and reference scores.',
			html`<app-fold-strip
				.series=${folds.series.map((series) => ({
					...series,
					num: this.item.modelNum,
					color: this.item.modelColour
				}))}
				.baselines=${folds.baselines}
				.labels=${{
					...englishFoldStripLabels,
					singleModelClampedNote: (mean: number, sd: number) =>
						html`Mean
						${valueTemplate({
							id: 'fold-clamped-mean',
							label: 'Fold mean balanced accuracy',
							value: mean,
							unit: 'percent'
						})}
						±
						${valueTemplate({
							id: 'fold-clamped-sd',
							label: 'Held-out fold standard deviation',
							value: sd,
							unit: 'points'
						})}.
						The interval extends beyond the score range.`
				}}
				.presentation=${'single-model-summary'}
				.caption=${{
					title: 'Held-out balanced accuracy by fold',
					takeaway: 'Each point represents one held-out fold.'
				}}
				.formatPercent=${format.percent}></app-fold-strip>`,
			html`<div
					class="table-region"
					role="region"
					tabindex="0"
					aria-labelledby="fold-table-caption">
					<table
						class="table table-compact results-evidence-table"
						@focusin=${focusResultTableMetric}
						@keydown=${moveResultTableMetric}>
						<caption id="fold-table-caption">
							Scores and timing per fold
						</caption>
						<thead>
							<tr>
								<th scope="col">Fold</th>
								<th scope="col">Balanced accuracy</th>
								<th scope="col">Fit and scoring time</th>
							</tr>
						</thead>
						<tbody>
							${repeat(
								e.partitions,
								(fold) => fold.index,
								(fold, i) =>
									html`<tr>
										<th scope="row">${fold.index + 1}</th>
										${metricCell(
											{
												id: `fold-score-${i}`,
												label: `Fold ${fold.index + 1} balanced accuracy`,
												value: fold.test.balancedAccuracy,
												unit: 'percent'
											},
											i === 0 ? 0 : -1
										)}
										${metricCell(
											{
												id: `fold-time-${i}`,
												label: `Fold ${fold.index + 1} fit and scoring time`,
												value: fold.durationMs,
												unit: 'seconds'
											},
											-1
										)}
									</tr>`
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
							Fold summary and references
						</caption>
						<tbody>
							${[...summaries, ...baselines].map((metric, i) =>
								renderMetricRow(metric, i === 0 ? 0 : -1)
							)}
						</tbody>
					</table>
				</div>`
		);
	}

	private modelIdentity(modelName: string, large = false) {
		const { modelNum, modelColour } = this.item;
		const sizeClass = large ? ' swatch-large' : '';
		return html`<span class=${`swatch${sizeClass} swatch-${modelColour}`}>${modelNum}</span>
			<span class="step-model-name">${modelName}</span>`;
	}

	private confusionMatrix(modelName: string) {
		const {
			classLabels,
			positiveClassIndex,
			pooled: { test }
		} = this.evaluation;
		const counts = test.confusionMatrix;
		if (
			classLabels.length !== 2 ||
			(positiveClassIndex !== 0 && positiveClassIndex !== 1) ||
			counts.length !== 4 ||
			counts.some((n) => !Number.isSafeInteger(n) || n < 0) ||
			counts.reduce((sum, n) => sum + n, 0) !== test.sampleCount ||
			test.sampleCount === 0
		) {
			return html`<p>Confusion matrix unavailable.</p>`;
		}
		const order = [positiveClassIndex, 1 - positiveClassIndex];
		const outcomes = [
			['True Positive', 'False Negative'],
			['False Positive', 'True Negative']
		];
		const max = Math.max(...counts);
		const label = (index: number) =>
			html`${index === positiveClassIndex ? 'Positive' : 'Negative'} (${classLabels[index]})`;

		return html`
			<figure class="comparison-summary-chart results-chart confusion-figure">
				<figcaption class="caption-title" id="confusion-caption">
					${this.modelIdentity(modelName)} Confusion Matrix from Pooled Held-out Rows
				</figcaption>
				<div
					class="table-region"
					role="region"
					tabindex="0"
					aria-labelledby="confusion-caption">
					<div class="confusion-layout">
						<table
							class="confusion-matrix"
							aria-labelledby="confusion-caption"
							@focusin=${focusResultTableMetric}
							@keydown=${moveResultTableMetric}>
							<colgroup>
								<col class="actual-columns" span="2" />
							</colgroup>
							<colgroup>
								<col class="predicted-columns" span="2" />
							</colgroup>
							<thead>
								<tr>
									<td rowspan="2" colspan="2"></td>
									<th id="predicted-group" scope="colgroup" colspan="2">
										<span>Predicted Class</span>
									</th>
								</tr>
								<tr>
									${order.map(
										(col) =>
											html`<th id=${`predicted-${col}`} scope="col">
												<span>${label(col)}</span>
											</th>`
									)}
								</tr>
							</thead>
							<tbody>
								${order.map(
									(row, i) =>
										html`<tr>
											${i === 0
												? html`<th
														id="actual-group"
														scope="rowgroup"
														rowspan="2">
														<span>Actual Class</span>
													</th>`
												: nothing}
											<th id=${`actual-${row}`} scope="row">
												<span>${label(row)}</span>
											</th>
											${order.map((col, j) => {
												const count = counts[row * 2 + col]!;
												const id = `confusion-${row}-${col}`;
												const name = outcomes[i]![j]!;
												return html`<td
													headers=${`actual-group actual-${row} predicted-group predicted-${col}`}
													data-intensity=${count / max}>
													<div
														class=${row === col
															? 'confusion-cell not-confused'
															: 'confusion-cell'}>
														<span
															class="confusion-label"
															id=${`${id}-label`}
															>${name}</span
														>
														${valueTemplate(
															{
																id,
																label: name,
																value: count,
																unit: 'count'
															},
															i === 0 && j === 0 ? 0 : -1,
															'confusion-value',
															`${id}-label`
														)}
													</div>
												</td>`;
											})}
										</tr>`
								)}
							</tbody>
						</table>
						<aside class="confusion-matrix-legend" aria-label="Rows">
							<div class="gradient" aria-hidden="true"></div>
							<div class="legend">
								<span>0</span><span>${number.number(max / 2)}</span>
								<span>${format.count(max)}</span>
							</div>
						</aside>
					</div>
				</div>
			</figure>
		`;
	}

	private classPredictions(modelName: string) {
		const e = this.evaluation;
		const report = e.pooled.test;
		const labels = englishClassMetricsLabels;
		const headings = [labels.support, labels.precision, labels.recall, labels.f1];
		return this.section(
			'predictions',
			'Class predictions',
			'Actual and predicted classes on held-out rows.',
			this.confusionMatrix(modelName),
			html`<app-confusion-flowchart
					.flow=${buildBinaryFlowView(e, this.item.target, format)}
					.labels=${{
						rowHeading: (row: { actual: string }) => row.actual,
						outcome: (outcome: { predicted: string }) =>
							`Predicted class: ${outcome.predicted}`
					}}
					.caption=${{
						title: 'Held-out outcomes',
						takeaway: 'Actual classes grouped by predicted class.'
					}}></app-confusion-flowchart>
				<div
					class="table-region"
					role="region"
					tabindex="0"
					aria-labelledby="class-metric-caption">
					<table
						class="table table-compact results-evidence-table"
						@focusin=${focusResultTableMetric}
						@keydown=${moveResultTableMetric}>
						<caption id="class-metric-caption">
							${labels.caption}
						</caption>
						<thead>
							<tr>
								<th scope="col">${labels.class}</th>
								${headings.map((heading) => html`<th scope="col">${heading}</th>`)}
							</tr>
						</thead>
						<tbody>
							${e.classLabels.map((classLabel, index) => {
								const cells = [
									report.support[index]!,
									report.precisionPerClass[index]!,
									report.recallPerClass[index]!,
									report.f1PerClass[index]!
								];
								return html`<tr>
									<th scope="row">${classLabel}</th>
									${cells.map((value, i) =>
										metricCell(
											{
												id: `class-${index}-${i}`,
												label: `${classLabel} ${headings[i]}`,
												value,
												unit: i === 0 ? 'count' : 'percent'
											},
											index === 0 && i === 0 ? 0 : -1
										)
									)}
								</tr>`;
							})}
						</tbody>
					</table>
				</div>`
		);
	}

	private thresholdExplorer(explorer: ThresholdView | null, presentation: 'summary' | 'details') {
		return html`<app-threshold-explorer
			.explorer=${explorer}
			.labels=${{ ...englishThresholdLabels, exactValue }}
			.presentation=${presentation}
			.thresholdIndex=${this.threshold}
			.caption=${{
				title: 'Predicted probabilities by actual class',
				takeaway: 'Distribution of held-out probabilities for the positive class.'
			}}
			.formatPercent=${format.percent}
			.formatCount=${format.count}
			@app-threshold-change=${(event: CustomEvent<{ index: number }>) => {
				this.threshold = event.detail.index;
			}}></app-threshold-explorer>`;
	}

	private probabilities() {
		const threshold = buildThresholdView(this.evaluation, this.item.target);
		return this.section(
			'probabilities',
			'Probabilities & threshold',
			'Explore a temporary cutoff for the positive class.',
			this.thresholdExplorer(threshold, 'summary'),
			this.thresholdExplorer(threshold, 'details')
		);
	}

	private calibration() {
		const calibration = buildCalibrationView(this.evaluation, format);
		return this.section(
			'calibration',
			'Calibration',
			'Predicted probabilities and observed outcomes.',
			html`<ul class="metric-tiles" role="list">
				${this.tile(
					{
						id: 'calibration-ece',
						label: 'Expected calibration error (ECE)',
						value: calibration?.ece ?? null,
						unit: 'percent',
						reason: englishReliabilityLabels.unavailable
					},
					HELP_ROUTES.expectedCalibrationError
				)}
			</ul>`,
			html`<app-reliability-diagram
				.calibration=${calibration}
				.labels=${{ ...englishReliabilityLabels, exactValue }}
				.tablePresentation=${'inline'}
				.caption=${{
					title: 'Reliability of predicted probabilities',
					takeaway: 'Observed outcomes by mean predicted probability.'
				}}
				.formatPercent=${format.percent}
				.formatCount=${format.count}></app-reliability-diagram>`
		);
	}

	override render() {
		const modelName = names[this.item.model.modelId ?? ''] ?? 'Classifier';
		return html`<header class="page-header">
				<h1 class="model-results" tabindex="-1">
					${this.modelIdentity(modelName, true)} Results
				</h1>
			</header>
			${this.training(modelName)} ${this.overview()} ${this.folds(modelName)}
			${this.classPredictions(modelName)} ${this.probabilities()} ${this.calibration()}
			${this.importance(modelName)}`;
	}
}
