import { LitElement, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { tableStyles } from '../../styles/table.styles';
import { resultsStyles } from '../../styles/results.styles';
import { PlotController, type ChartLibrary, type ChartTokens } from './charts/plot-controller';
import type { ChartCaption } from './results-view-model';
import type { ModelColor } from '../../types/state';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import {
	MODEL_COLOR_ENCODING,
	PLOT_SYMBOL_PATHS,
	computeAxisMargin,
	resolveModelMarkStyle,
	truncateLabel
} from './charts/chart-encoding';

/** Per-model error rates for one true class. */
export interface ClassErrorRowView {
	classIndex: number;
	label: string;
	models: readonly {
		num: number;
		label: string;
		modelColor: ModelColor;
		errorRate: number | null;
		errorCount: number | null;
		support: number | null;
	}[];
}
/** Text for the chart and its data table. */
export interface ClassErrorBarsLabels {
	class: string;
	model: string;
	errorRate: string;
	unavailable: string;
	showData: string;
	xAxis: string;
	yAxis: string;
	errorCountHeading: string;
	errorCountCell: (errors: string, total: string) => string;
	legendLabel: string;
	description: (rows: readonly ClassErrorRowView[]) => string;
}
/** Empty labels supplied until translations are provided. */
export const DEFAULT_CLASS_ERROR_BARS_LABELS: ClassErrorBarsLabels = {
	class: '',
	model: '',
	errorRate: '',
	unavailable: '',
	showData: '',
	xAxis: '',
	yAxis: '',
	errorCountHeading: '',
	errorCountCell: () => '',
	legendLabel: '',
	description: () => ''
};

/** Per-class error rates, with direct labels and a data table. */
@customElement('app-class-error-bars')
export class AppClassErrorBars extends LitElement {
	static override styles = [tableStyles, resultsStyles, modelSwatchStyles];
	@property({ attribute: false }) accessor rows: readonly ClassErrorRowView[] = [];
	@property({ attribute: false }) accessor caption: ChartCaption | null = null;
	/** Use the chart-only presentation when the comparison host owns the data table. */
	@property({ attribute: false }) accessor presentation: 'default' | 'comparison-summary' =
		'default';
	@property({ attribute: false }) accessor formatPercent: (value: number) => string = String;
	@property({ attribute: false }) accessor formatCount: (value: number) => string = String;
	@property({ attribute: false }) accessor labels: ClassErrorBarsLabels =
		DEFAULT_CLASS_ERROR_BARS_LABELS;

	private readonly plot = new PlotController(
		this,
		() => this.renderRoot.querySelector<HTMLElement>('.chart'),
		(chart, tokens, width, fontSize, measureText) =>
			this.draw(chart, tokens, width, fontSize, measureText),
		() => 'description'
	);

	/** Resolves when the current chart is drawn or abandoned. */
	whenSettled(): Promise<void> {
		return this.updateComplete.then(() => this.plot.whenSettled());
	}

	private draw(
		chart: ChartLibrary,
		tokens: ChartTokens,
		width: number,
		fontSize: number,
		measureText: (text: string) => number
	) {
		if (!this.caption || this.rows.length === 0) return null;
		const summary = this.presentation === 'comparison-summary';
		const axisColour = summary ? 'var(--stone-800)' : tokens['--chart-axis'];
		let nextIndex = 0;
		const groups = this.rows.map((row) => {
			const start = nextIndex;
			nextIndex += row.models.length;
			return { start, centre: (start + nextIndex - 1) / 2, label: row.label };
		});
		const values = this.rows.flatMap((row, groupIndex) =>
			row.models.map((model, modelIndex) => ({
				key: `${row.classIndex}:${model.num}`,
				index: groups[groupIndex]!.start + modelIndex,
				label: `${model.num} · ${row.label} · ${model.label}`,
				value: model.errorRate,
				style: resolveModelMarkStyle(model.modelColor, tokens)
			}))
		);
		const available = values.filter((value) => value.value !== null);
		const { margin, labelWidth } = computeAxisMargin(
			summary ? groups.map((group) => group.label) : values.map((value) => value.label),
			fontSize,
			width,
			measureText
		);
		const axisMarginLeft = margin + (summary ? Math.ceil(fontSize * 1.5) : 0);
		const axisMarginBottom = summary ? Math.ceil(fontSize * 3.25) : undefined;
		return chart.plot({
			width,
			height: Math.max(
				100,
				values.length * Math.ceil(fontSize * (summary ? 1.85 : 2.5)) + 50
			),
			marginLeft: axisMarginLeft,
			marginBottom: axisMarginBottom,
			marginRight: Math.ceil(
				Math.max(fontSize * 2, measureText(this.formatPercent(1)) + fontSize)
			),
			x: {
				domain: [0, 1],
				zero: true,
				ticks: [0, 0.2, 0.4, 0.6, 0.8, 1],
				grid: true,
				label: summary ? this.labels.xAxis : null,
				labelAnchor: summary ? 'center' : undefined,
				labelArrow: summary ? 'none' : undefined,
				labelOffset:
					axisMarginBottom === undefined ? undefined : axisMarginBottom - fontSize / 2,
				tickFormat: this.formatPercent,
				tickSize: summary ? 0 : undefined
			},
			y: summary
				? {
						domain: [values.length - 0.5, -0.5],
						ticks: groups.map((group) => group.centre),
						tickFormat: (centre: number) =>
							truncateLabel(
								groups.find((group) => group.centre === centre)?.label ?? '',
								labelWidth,
								measureText
							),
						tickSize: 0,
						tickPadding: 6,
						label: this.labels.yAxis,
						labelAnchor: 'center',
						labelArrow: 'none',
						labelOffset: axisMarginLeft - fontSize / 2
					}
				: {
						domain: values.map((value) => value.key),
						label: null,
						tickFormat: (key: string) =>
							truncateLabel(
								values.find((value) => value.key === key)?.label ?? '',
								labelWidth,
								measureText
							)
					},
			ariaLabel: this.caption.title,
			ariaDescription: this.caption.takeaway,
			style: {
				background: 'transparent',
				color: axisColour,
				fontSize: '0.8125rem'
			},
			marks: [
				...(summary
					? [
							chart.ruleY(
								groups.slice(1).map((group) => group.start - 0.5),
								{
									stroke: 'currentColor',
									strokeOpacity: 0.1,
									insetLeft: -margin
								}
							),
							chart.rectX(available, {
								x1: 0,
								x2: 'value',
								y1: (value) => value.index - 0.35,
								y2: (value) => value.index + 0.35,
								fill: (value) => value.style.fill
							})
						]
					: [
							chart.barX(available, {
								x: 'value',
								y: 'key',
								fill: (value) => value.style.fill,
								stroke: (value) => value.style.barStroke,
								strokeWidth: (value) => value.style.barStrokeWidth
							})
						]),
				chart.text(available, {
					x: 'value',
					y: summary ? 'index' : 'key',
					text: (value: { value: number | null }) => this.formatPercent(value.value!),
					textAnchor: 'start',
					dx: 4,
					fill: axisColour
				}),
				...(summary
					? [
							chart.frame({ anchor: 'bottom', stroke: axisColour }),
							chart.frame({ anchor: 'left', stroke: axisColour })
						]
					: [])
			]
		});
	}

	override render() {
		if (!this.caption || this.rows.length === 0) return nothing;
		const summary = this.presentation === 'comparison-summary';
		return html` <figure class=${summary ? 'comparison-summary-chart' : nothing}>
			<figcaption>
				<span class="caption-title">${this.caption.title}</span>
				${summary ? nothing : html`<span class="muted">${this.caption.takeaway}</span>`}
			</figcaption>
			<p id="description" class="visually-hidden">${this.labels.description(this.rows)}</p>
			<ul class="chart-legend" aria-label=${this.labels.legendLabel}>
				${(this.rows[0]?.models ?? []).map((model) => {
					const encoding = MODEL_COLOR_ENCODING[model.modelColor];
					return html`<li>
						<span
							class=${`swatch swatch-${model.modelColor} ${model.modelColor === 'amber' ? 'amber' : ''}`}
							>${model.num}</span
						>
						${summary
							? nothing
							: html`<svg
									aria-hidden="true"
									viewBox="-8 -8 16 16"
									width="16"
									height="16">
									<path
										d=${PLOT_SYMBOL_PATHS[encoding.symbol]}
										fill=${encoding.stroked ? 'none' : `var(${encoding.token})`}
										stroke=${encoding.stroked
											? `var(${encoding.token})`
											: encoding.outlineRequired
												? 'var(--stone-900)'
												: 'var(--surface)'}
										stroke-width=${encoding.stroked ? 2 : 1.5}></path>
								</svg>`}
						${model.label}
					</li>`;
				})}
			</ul>
			${summary ? nothing : html`<p class="chart-axis-label">${this.labels.yAxis}</p>`}
			${summary
				? html`<div
						class="comparison-chart-scroll"
						role="region"
						tabindex="0"
						aria-label=${this.caption.title}>
						<div class="chart"></div>
					</div>`
				: html`<div class="chart"></div>`}
			${summary ? nothing : html`<p class="chart-axis-label">${this.labels.xAxis}</p>`}
			${summary
				? nothing
				: html`<details>
						<summary>${this.labels.showData}</summary>
						<div
							class="table-region"
							role="region"
							tabindex="0"
							aria-labelledby="caption">
							<table class="table table-compact">
								<caption id="caption">
									${this.caption.title}
								</caption>
								<thead>
									<tr>
										<th scope="col">${this.labels.class}</th>
										<th scope="col">${this.labels.model}</th>
										<th scope="col">${this.labels.errorRate}</th>
										<th scope="col">${this.labels.errorCountHeading}</th>
									</tr>
								</thead>
								<tbody>
									${repeat(
										this.rows,
										(row) => row.classIndex,
										(row) =>
											repeat(
												row.models,
												(model) => model.num,
												(model) =>
													html` <tr>
														<th scope="row">${row.label}</th>
														<td>${model.num} ${model.label}</td>
														<td class="number">
															${model.errorRate === null
																? this.labels.unavailable
																: this.formatPercent(
																		model.errorRate
																	)}
														</td>
														<td class="number">
															${model.errorCount === null ||
															model.support === null
																? this.labels.unavailable
																: this.labels.errorCountCell(
																		this.formatCount(
																			model.errorCount
																		),
																		this.formatCount(
																			model.support
																		)
																	)}
														</td>
													</tr>`
											)
									)}
								</tbody>
							</table>
						</div>
					</details>`}
		</figure>`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-class-error-bars': AppClassErrorBars;
	}
}
