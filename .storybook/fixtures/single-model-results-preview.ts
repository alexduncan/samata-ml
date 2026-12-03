import { css, html, LitElement, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { resultsStyles } from '../../src/styles/results.styles';
import { tableStyles } from '../../src/styles/table.styles';
import { buttonStyles } from '../../src/styles/button.styles';
import { chicletStyles } from '../../src/styles/chiclet.styles';
import { metricTileStyles } from '../../src/styles/metric-tile.styles';
import { foldSummary } from '../../src/common/evaluation/fold-statistics';
import type { StoredEvaluation, StoredMetric } from '../../src/types/model-evaluation';
import {
	buildBinaryFlowView,
	buildCalibrationView,
	buildClassMetricsRows,
	buildFoldStripView,
	buildThresholdView,
	createResultsFormatters
} from '../../src/features/results/results-view-model';
import {
	englishClassMetricsLabels,
	englishFlowchartLabels,
	englishFoldStripLabels,
	englishReliabilityLabels,
	englishThresholdLabels
} from '../../tests/fixtures/results/labels';
import '../../src/features/results/app-fold-strip';
import '../../src/features/results/app-confusion-flowchart';
import '../../src/features/results/app-class-metrics-table';
import '../../src/features/results/app-threshold-explorer';
import '../../src/features/results/app-reliability-diagram';
import evidence from './single-model-results-evidence.json';

const format = createResultsFormatters({
	number: (value, options) => new Intl.NumberFormat('en-GB', options).format(value)
});
type Case = (typeof evidence)[number];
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

/** Returns one frozen, captured case for the Storybook-only host. */
export function previewCase(index: number): Case {
	return evidence[index]!;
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
		css`
			.confusion-cell {
				padding: 0.75rem;
				text-align: center;
			}
			.confusion-cell strong {
				display: block;
			}
			.not-confused {
				outline: 2px solid currentColor;
				outline-offset: -4px;
			}
			.key {
				margin-block: 0.5rem;
			}
			.legend {
				display: flex;
				justify-content: space-between;
				max-inline-size: 24rem;
			}
			.gradient {
				background: linear-gradient(
					to right,
					var(--surface),
					var(--teal-500),
					var(--blue-600)
				);
				height: 1rem;
				max-inline-size: 24rem;
			}
			@media (forced-colors: active), print {
				.confusion-cell {
					forced-color-adjust: auto;
				}
				.not-confused {
					outline: 2px solid currentColor;
				}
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
		this.evaluation = item.evaluation as unknown as StoredEvaluation;
	}
	private toggle(id: string): void {
		this.open = { ...this.open, [id]: !this.open[id] };
	}
	private section(
		id: string,
		title: string,
		description: string,
		summary: TemplateResult,
		details: TemplateResult
	) {
		const open = Boolean(this.open[id]);
		return html`<section class="results-section" aria-labelledby=${id + '-title'}>
			<header class="results-section-header">
				<h2 id=${id + '-title'} class="results-section-title">${title}</h2>
				<p class="results-section-description">${description}</p>
				<div class="results-section-actions">
					<button
						class="btn btn-secondary"
						aria-expanded=${String(open)}
						aria-controls=${open ? id + '-details' : nothing}
						@click=${() => this.toggle(id)}>
						${open ? 'Hide' : 'Show'} ${title} details
					</button>
				</div>
			</header>
			<div class="results-section-summary">${summary}</div>
			${open
				? html`<div id=${id + '-details'} class="results-section-details">${details}</div>`
				: nothing}
		</section>`;
	}
	private definition(event: Event, id: string): void {
		event.preventDefault();
		this.renderRoot.querySelector<HTMLElement>('#' + id)?.focus();
	}
	private metric(value: StoredMetric, percent = false): string {
		return value.available
			? percent
				? format.percent(value.value)
				: value.value.toFixed(3)
			: `Unavailable: ${value.reason.replaceAll('-', ' ')}`;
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
	override render() {
		const e = this.evaluation,
			report = e.pooled.test,
			model = this.item.model,
			modelName = names[model.modelId!]!;
		const folds = buildFoldStripView(
			e,
			{
				series: modelName,
				mostFrequent: 'Most frequent class',
				stratified: 'Random by class share'
			},
			format
		);
		const threshold = buildThresholdView(e, 'class'),
			calibration = buildCalibrationView(e, format);
		const spread = foldSummary(e.partitions.map((part) => part.test.balancedAccuracy));
		const trainMean =
			e.partitions.reduce((sum, part) => sum + part.train.balancedAccuracy, 0) /
			e.partitions.length;
		const p = e.positiveClassIndex!,
			order = [p, 1 - p],
			max = Math.max(...report.confusionMatrix);
		const matrix = html`<div
				class="table-region"
				role="region"
				tabindex="0"
				aria-label="Pooled confusion matrix">
				<table class="table confusion-matrix">
					<caption>
						Confusion matrix: pooled held-out rows
					</caption>
					<thead>
						<tr>
							<th id="actual-group" rowspan="2" scope="col">Actual class</th>
							<th id="predicted-group" colspan="2" scope="colgroup">
								Predicted class
							</th>
						</tr>
						<tr>
							${order.map(
								(i) =>
									html`<th id=${'predicted-' + i} scope="col">
										${String(e.classLabels[i])}
									</th>`
							)}
						</tr>
					</thead>
					<tbody>
						${order.map(
							(row) =>
								html`<tr>
									<th id=${'actual-' + row} scope="row">
										${String(e.classLabels[row])} (${report.support[row]} rows)
									</th>
									${order.map((col) => {
										const count = report.confusionMatrix[row * 2 + col]!,
											support = report.support[row]!,
											share = count / support;
										const pct = !support
											? 'Undefined'
											: count > 0 && share < 0.001
												? '<0.1%'
												: format.percent(share);
										const tag =
											row === p
												? col === p
													? 'TP'
													: 'FN'
												: col === p
													? 'FP'
													: 'TN';
										return html`<td
											class=${'confusion-cell ' +
											(row === col ? 'not-confused' : '')}
											headers=${`actual-group actual-${row} predicted-group predicted-${col}`}
											data-intensity=${support ? count / max : nothing}>
											<strong>${pct}</strong
											><span>${count} rows · ${tag}</span>
										</td>`;
									})}
								</tr>`
						)}
					</tbody>
				</table>
			</div>
			<p class="key">
				Outlined cells are correct predictions. Intensity shows the number of rows.
			</p>
			<div class="gradient" aria-hidden="true"></div>
			<div class="legend"><span>0</span><span>${max / 2}</span><span>${max}</span></div>`;
		const caption = {
			title: 'Held-out balanced accuracy by fold',
			takeaway: 'Each point represents one held-out fold.'
		};
		const thresholdCaption = {
			title: 'Predicted probabilities by actual class',
			takeaway: 'The cutoff can be explored without changing saved scores.'
		};
		return html`<h1>${modelName} results</h1>
			${this.section(
				'training',
				'Training summary',
				'The saved dataset, model and evaluation method.',
				html`<p>
					${this.item.dataset?.name} · Target
					<span class="chiclet chiclet-mono">class</span>
					<span class="chiclet">categorical</span> · ${modelName} · Four-fold
					Cross-Validation
				</p>`,
				html`<p>
						${report.sampleCount} held-out rows; classes
						${e.classLabels
							.map((label, i) => `${label}: ${report.support[i]}`)
							.join(', ')}.
					</p>
					<p>${model.features.length} features: ${model.features.join(', ')}</p>
					<p>
						${Object.keys(model.hyperparameters.values).length ||
						Object.keys(model.modelOptions).length
							? JSON.stringify({
									...model.modelOptions,
									...model.hyperparameters.values
								})
							: 'Catalogue defaults used.'}
					</p>
					<p>
						Elapsed time: ${format.seconds(model.durationMs)}. Fit and scoring time
						across folds:
						${format.seconds(
							e.partitions.reduce((sum, part) => sum + part.durationMs, 0)
						)}.
					</p>
					<ul>
						${e.partitions.map(
							(part) =>
								html`<li>
									Fold ${part.index + 1}: ${part.trainSampleCount} training rows
									per fold; ${part.testSampleCount} held-out rows.
								</li>`
						)}
					</ul>`
			)}
			${this.section(
				'overview',
				'Overview',
				'Pooled scores across all held-out rows.',
				html`<ul class="metric-tiles">
					<li class="metric-tile">
						<a
							class="metric-tile-help-link"
							href="#balanced-definition"
							@click=${(event: Event) =>
								this.definition(event, 'balanced-definition')}
							>Understand balanced accuracy<svg
								class="icon"
								aria-hidden="true"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor">
								<circle cx="12" cy="12" r="9"></circle>
								<path d="M9 10a3 3 0 1 1 3 3v1m0 2v1"></path></svg
						></a>
						<div class="metric-tile-value">
							${format.percent(report.balancedAccuracy)}
						</div>
						<div class="metric-tile-label">Pooled balanced accuracy</div>
					</li>
					<li class="metric-tile">
						<a
							class="metric-tile-help-link"
							href="#f1-definition"
							@click=${(event: Event) => this.definition(event, 'f1-definition')}
							>Understand Macro-F1<svg
								class="icon"
								aria-hidden="true"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor">
								<circle cx="12" cy="12" r="9"></circle>
								<path d="M9 10a3 3 0 1 1 3 3v1m0 2v1"></path></svg
						></a>
						<div class="metric-tile-value">${format.percent(report.macroF1)}</div>
						<div class="metric-tile-label">Pooled Macro-F1</div>
					</li>
				</ul>`,
				html`<div class="table-region">
						<table class="table">
							<caption class="visually-hidden">
								Other pooled held-out metrics
							</caption>
							<tbody>
								<tr>
									<th colspan="2" scope="rowgroup">Classification Performance</th>
								</tr>
								<tr>
									<th scope="row">Accuracy</th>
									<td>${format.percent(report.accuracy)}</td>
								</tr>
								<tr>
									<th scope="row">Balanced accuracy</th>
									<td>${format.percent(report.balancedAccuracy)}</td>
								</tr>
								<tr>
									<th scope="row">Macro-F1</th>
									<td>${format.percent(report.macroF1)}</td>
								</tr>
								<tr>
									<th scope="row">MCC</th>
									<td>${this.metric(report.mcc)}</td>
								</tr>
							</tbody>
							<tbody>
								<tr>
									<th colspan="2" scope="rowgroup">Ranking Performance</th>
								</tr>
								<tr>
									<th scope="row">ROC-AUC</th>
									<td>${this.metric(report.rocAuc, true)}</td>
								</tr>
								<tr>
									<th scope="row">Average precision</th>
									<td>${this.metric(report.averagePrecision, true)}</td>
								</tr>
							</tbody>
							<tbody>
								<tr>
									<th colspan="2" scope="rowgroup">Probability Quality</th>
								</tr>
								<tr>
									<th scope="row">Log loss</th>
									<td>${this.metric(report.logLoss)}</td>
								</tr>
								<tr>
									<th scope="row">Brier score</th>
									<td>${this.metric(report.brier)}</td>
								</tr>
								<tr>
									<th scope="row">ECE</th>
									<td>
										${calibration
											? calibration.eceText
											: 'Unavailable: probabilities unavailable'}
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p>
						Ranking source:
						${this.item.evaluation.rankingScoreSource === 'decision-function'
							? 'decision function scores'
							: 'probabilities'}.
					</p>
					<p>
						Majority-class accuracy:
						${format.percent(e.pooled.baselines.mostFrequent.accuracy)}.
					</p>
					${trainMean - spread.mean >= 0.1 - 1e-12
						? html`<p class="notification">
								Training fold-mean balanced accuracy ${format.percent(trainMean)}
								exceeds held-out fold mean ${format.percent(spread.mean)} by
								${format.points(trainMean - spread.mean)} percentage points.
							</p>`
						: nothing}`
			)}
			${this.section(
				'folds',
				'Fold scores',
				'Held-out balanced accuracy and reference scores.',
				html`<app-fold-strip
					.series=${folds.series}
					.baselines=${folds.baselines}
					.labels=${englishFoldStripLabels}
					.caption=${caption}
					.formatPercent=${format.percent}></app-fold-strip>`,
				html`<table class="table">
						<caption>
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
							${e.partitions.map(
								(part) =>
									html`<tr>
										<th scope="row">${part.index + 1}</th>
										<td>${format.percent(part.test.balancedAccuracy)}</td>
										<td>${format.seconds(part.durationMs)}</td>
									</tr>`
							)}
						</tbody>
					</table>
					<p>
						Fold mean: ${format.percent(folds.series[0]!.mean)}; held-out fold standard
						deviation:
						${spread.sd === null ? 'Unavailable' : format.percent(spread.sd)}; held-out
						fold interquartile range:
						${spread.iqr === null ? 'Unavailable' : format.percent(spread.iqr)}.
					</p>`
			)}
			${this.section(
				'predictions',
				'Class predictions',
				'Actual and predicted classes on held-out rows.',
				matrix,
				html`<app-confusion-flowchart
						.flow=${buildBinaryFlowView(e, 'class', format)}
						.labels=${englishFlowchartLabels}
						.caption=${{
							title: 'Held-out outcomes',
							takeaway: 'Correct and incorrect predictions.'
						}}></app-confusion-flowchart
					><app-class-metrics-table
						.rows=${buildClassMetricsRows(e, format)}
						.labels=${englishClassMetricsLabels}></app-class-metrics-table>`
			)}
			${this.section(
				'probabilities',
				'Probabilities & threshold',
				'Explore a temporary cutoff for the positive class.',
				threshold
					? html`<app-threshold-explorer
							.explorer=${threshold}
							.labels=${englishThresholdLabels}
							.thresholdIndex=${this.threshold}
							.caption=${thresholdCaption}
							.formatPercent=${format.percent}
							.formatCount=${format.count}
							@app-threshold-change=${(event: CustomEvent<{ index: number }>) => {
								this.threshold = event.detail.index;
							}}></app-threshold-explorer>`
					: html`<p>
							Probability evidence is unavailable for this model; ranking uses
							decision-function scores.
						</p>`,
				threshold
					? html`<p>
								Positive class: ${threshold.positive}. The temporary cutoff does not
								change saved model scores.
							</p>
							<p>
								At ${format.percent(threshold.readouts[this.threshold]!.threshold)}:
								TP ${threshold.readouts[this.threshold]!.tp}, FP
								${threshold.readouts[this.threshold]!.fp}, TN
								${threshold.readouts[this.threshold]!.tn}, FN
								${threshold.readouts[this.threshold]!.fn}; sensitivity
								${format.percent(threshold.readouts[this.threshold]!.tpr)},
								false-positive rate
								${format.percent(threshold.readouts[this.threshold]!.fpr)}.
							</p>`
					: html`<p>No probability cutoff is available.</p>`
			)}
			${this.section(
				'calibration',
				'Calibration',
				'How predicted probabilities relate to observed outcomes.',
				html`<p>
					${calibration
						? `Expected calibration error: ${calibration.eceText}.`
						: 'Unavailable because probability estimates are unavailable.'}
				</p>`,
				html`<app-reliability-diagram
					.calibration=${calibration}
					.labels=${englishReliabilityLabels}
					.caption=${{
						title: 'Reliability of predicted probabilities',
						takeaway: calibration
							? `Expected calibration error is ${calibration.eceText}.`
							: 'Probability estimates are unavailable.'
					}}
					.formatPercent=${format.percent}
					.formatCount=${format.count}></app-reliability-diagram>`
			)}
			<section>
				<h2>Preview definitions</h2>
				<p id="balanced-definition" tabindex="-1">
					Balanced accuracy is the average recall across classes.
				</p>
				<p id="f1-definition" tabindex="-1">
					Macro-F1 is the average F1 score across classes.
				</p>
			</section>`;
	}
}
