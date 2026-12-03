import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { resultsStyles } from '../../styles/results.styles';
import { tableStyles } from '../../styles/table.styles';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import { PlotController, type ChartLibrary, type ChartTokens } from './charts/plot-controller';
import {
	MODEL_COLOR_ENCODING,
	PLOT_SYMBOL_PATHS,
	computeAxisMargin,
	resolveModelMarkStyle,
	truncateLabel
} from './charts/chart-encoding';
import type { BaselineMark, ChartCaption, FoldSeries } from './results-view-model';

const REFERENCE_DASHES = ['5 4', '2 3'] as const;

/** Text supplied by the connected results view. */
export interface FoldStripLabels {
	readonly showTable: string;
	readonly tableCaption: string;
	readonly series: string;
	readonly partition: (index: number) => string;
	readonly score: string;
	readonly time: string;
	readonly mean: string;
	readonly standardDeviation: string;
	readonly xAxis: string;
	readonly intervalNote: string;
	readonly clampedNote: (mean: string, sd: string) => string;
	readonly singleModelClampedNote?: (mean: number, sd: number) => TemplateResult;
	readonly description: (
		series: readonly FoldSeries[],
		baselines: readonly BaselineMark[]
	) => string;
	readonly legendLabel: string;
	readonly baselineColumn: string;
}

/** Empty labels: the parent supplies every string. */
export const DEFAULT_FOLD_STRIP_LABELS: FoldStripLabels = {
	showTable: '',
	tableCaption: '',
	series: '',
	partition: () => '',
	score: '',
	time: '',
	mean: '',
	standardDeviation: '',
	xAxis: '',
	intervalNote: '',
	clampedNote: () => '',
	description: () => '',
	legendLabel: '',
	baselineColumn: ''
};

/**
 * Dot-and-interval strip of held-out scores on a fixed 0 to 100% scale. Every dot, mean mark,
 * spread rule and baseline also appears in the native data table.
 */
@customElement('app-fold-strip')
export class AppFoldStrip extends LitElement {
	static override styles = [
		tableStyles,
		resultsStyles,
		modelSwatchStyles,
		css`
			.fold-model-label {
				display: flex;
				justify-content: flex-start;
				align-items: center;
				gap: 0.5rem;
				block-size: 100%;
				color: var(--stone-800);
				font: 600 0.875rem var(--font-sans);
			}

			.fold-model-label .name {
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
			}

			.fold-reference-legend svg {
				flex: none;
			}

			.fold-reference-legend span {
				overflow-wrap: anywhere;
			}
		`
	];

	/** Rows of dots, one per model. */
	@property({ attribute: false }) accessor series: readonly FoldSeries[] = [];
	/** Dashed baseline rules. */
	@property({ attribute: false }) accessor baselines: readonly BaselineMark[] = [];
	/** Chart title and takeaway. */
	@property({ attribute: false }) accessor caption: ChartCaption | null = null;
	/** Use the chart-only presentation when the comparison host owns the data table. */
	@property({ attribute: false }) accessor presentation:
		| 'default'
		| 'comparison-summary'
		| 'single-model-summary' = 'default';
	/** Formats a 0 to 1 score as a percentage. */
	@property({ attribute: false }) accessor formatPercent: (value: number) => string = String;
	/** Localised text. */
	@property({ attribute: false }) accessor labels: FoldStripLabels = DEFAULT_FOLD_STRIP_LABELS;

	private readonly plot = new PlotController(
		this,
		() => this.renderRoot.querySelector<HTMLElement>('.chart'),
		(chart, tokens, width, fontSize, measureText) =>
			this.draw(chart, tokens, width, fontSize, measureText),
		() => 'description'
	);

	/** Resolves when the current chart has been drawn or abandoned. */
	whenSettled(): Promise<void> {
		return this.updateComplete.then(() => this.plot.whenSettled());
	}

	private seriesLabel(row: FoldSeries): string {
		return row.num === undefined ? row.label : `${row.num} ${row.label}`;
	}

	private get referenceRules() {
		const byValue = new Map<number, string[]>();
		for (const { value, label } of this.baselines) {
			const labels = byValue.get(value);
			if (labels) labels.push(label);
			else byValue.set(value, [label]);
		}
		return Array.from(byValue)
			.sort(([first], [second]) => first - second)
			.map(([value, labels], index) => ({
				value,
				labels,
				dash: REFERENCE_DASHES[index % REFERENCE_DASHES.length]!
			}));
	}

	private draw(
		chart: ChartLibrary,
		tokens: ChartTokens,
		width: number,
		fontSize: number,
		measureText: (text: string) => number
	) {
		const rows = this.series;
		if (rows.length === 0 || !this.caption) return null;
		const single = this.presentation === 'single-model-summary';
		const summary = this.presentation !== 'default';
		const axisColour = summary ? tokens['--stone-800'] : tokens['--chart-axis'];
		const count = rows.length;
		const indexed = rows.map((row, index) => ({
			row,
			index,
			colour:
				row.color && !single
					? resolveModelMarkStyle(row.color, tokens).fill
					: tokens['--chart-1']
		}));
		const spread = indexed.filter(({ row }) => row.sd !== null);
		const needsOutline = ({ row }: (typeof indexed)[number]) =>
			!summary && row.color !== undefined && MODEL_COLOR_ENCODING[row.color].outlineRequired;
		const outlinedSpread = spread.filter(needsOutline);
		const outlinedMeans = indexed.filter(needsOutline);
		const spreadRule = {
			y: ({ index }: (typeof indexed)[number]) => index,
			x1: ({ row }: (typeof indexed)[number]) => Math.max(0, row.mean - row.sd!),
			x2: ({ row }: (typeof indexed)[number]) => Math.min(1, row.mean + row.sd!)
		};
		const meanRule = {
			x: ({ row }: (typeof indexed)[number]) => row.mean,
			y1: ({ index }: (typeof indexed)[number]) => index - 0.25,
			y2: ({ index }: (typeof indexed)[number]) => index + 0.25
		};
		const spreadWidth = 3;
		const meanWidth = 4;
		const outlineWidth = 1.5;
		const sorted = [...this.baselines].sort((a, b) => a.value - b.value);
		const top = count - 0.4;
		const summaryLabelWidth = (label: string) => measureText(label) * 1.15;
		const { margin, labelWidth } = computeAxisMargin(
			rows.map((row) => this.seriesLabel(row)),
			fontSize,
			width,
			summary ? summaryLabelWidth : measureText
		);
		const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1];
		const tickLabelWidth = (tick: number) => measureText(this.formatPercent(tick));
		const marginRight = Math.ceil(Math.max(fontSize * 1.5, tickLabelWidth(1) / 2 + 2));
		const tickSpacing = (width - margin - marginRight) / (ticks.length - 1);
		const widestTick = Math.max(...ticks.map(tickLabelWidth));
		// Stagger labels over as many rows as needed while leaving the ticks and grid at the same x positions.
		const labelRows = Math.min(
			ticks.length,
			Math.ceil((widestTick + 4) / Math.max(1, tickSpacing))
		);
		const rowHeight = Math.ceil(Math.max(fontSize, 12)) + 2;
		const tickLabels =
			labelRows > 1
				? Array.from({ length: labelRows }, (_, row) =>
						chart.text(
							ticks.filter((_, index) => index % labelRows === row),
							{
								x: (tick: number) => tick,
								text: this.formatPercent,
								frameAnchor: 'bottom',
								lineAnchor: 'top',
								ariaLabel: summary ? 'x-axis tick label' : undefined,
								dy: 9 + row * rowHeight
							}
						)
					)
				: [];
		const marginBottom =
			(labelRows > 1 ? 9 + labelRows * rowHeight : 34) + (summary ? rowHeight : 0);
		const graphic = chart.plot({
			width,
			height: 30 + count * 52 + marginBottom,
			marginTop: sorted.length > 0 ? 34 : 14,
			marginBottom,
			marginLeft: single ? Math.ceil(fontSize) : margin,
			marginRight,
			x: {
				domain: [0, 1],
				label: summary ? this.labels.xAxis : null,
				labelAnchor: summary ? 'center' : undefined,
				labelArrow: summary ? 'none' : undefined,
				labelOffset: summary ? marginBottom - fontSize / 2 : undefined,
				tickFormat: labelRows > 1 ? () => '' : this.formatPercent,
				ticks,
				grid: true,
				line: summary,
				tickSize: summary ? 0 : undefined
			},
			y: {
				domain: summary ? [top, -0.6] : [-0.6, top],
				ticks: summary ? [] : indexed.map(({ index }) => index),
				tickFormat: (index: number) =>
					truncateLabel(this.seriesLabel(rows[index]!), labelWidth, measureText),
				label: null,
				line: summary,
				tickSize: summary ? 0 : undefined
			},
			ariaLabel: this.caption.title,
			ariaDescription: this.caption.takeaway,
			style: {
				background: 'transparent',
				color: axisColour,
				fontSize: '0.8125rem'
			},
			marks: [
				...tickLabels,
				...(summary
					? [
							chart.ruleY(
								indexed.slice(1).map(({ index }) => index - 0.5),
								{
									stroke: 'currentColor',
									strokeOpacity: 0.1,
									insetLeft: -margin
								}
							)
						]
					: []),
				...(single
					? this.referenceRules.map(({ value, dash }) =>
							chart.ruleX([value], {
								stroke: tokens['--chart-neutral'],
								strokeDasharray: dash,
								strokeWidth: 1.5
							})
						)
					: [
							chart.ruleX(sorted, {
								x: 'value',
								stroke: tokens['--chart-neutral'],
								strokeDasharray: '5 4',
								strokeWidth: 1.5
							})
						]),
				chart.ruleY(outlinedSpread, {
					...spreadRule,
					stroke: tokens['--stone-900'],
					strokeWidth: spreadWidth + 2 * outlineWidth,
					strokeLinecap: 'round'
				}),
				chart.ruleY(spread, {
					...spreadRule,
					stroke: ({ colour }: { colour: string }) => colour,
					strokeWidth: spreadWidth
				}),
				chart.ruleX(outlinedMeans, {
					...meanRule,
					stroke: tokens['--stone-900'],
					strokeWidth: meanWidth + 2 * outlineWidth,
					strokeLinecap: 'round'
				}),
				chart.ruleX(indexed, {
					...meanRule,
					stroke: ({ colour }: { colour: string }) => colour,
					strokeWidth: meanWidth
				}),
				...indexed.map(({ row, index }) => {
					const style =
						row.color && !single ? resolveModelMarkStyle(row.color, tokens) : null;
					return chart.dot(row.values, {
						x: 'score',
						y: () => index,
						r: 5,
						symbol: style?.symbol ?? 'circle',
						fill: style?.dotFill ?? tokens['--chart-1'],
						stroke: summary && !style?.stroked ? 'none' : (style?.dotStroke ?? 'none'),
						strokeWidth: style?.dotStrokeWidth ?? 1
					});
				}),
				chart.text(spread.length ? [this.labels.intervalNote] : [], {
					frameAnchor: 'top',
					text: (value: string) => value,
					fill: axisColour
				})
			]
		});
		if (summary && !single) {
			const scale = graphic.scale('y');
			const root = graphic instanceof SVGSVGElement ? graphic : graphic.querySelector('svg');
			if (root && scale) {
				for (const { row, index } of indexed) {
					const document = root.ownerDocument;
					const label = document.createElementNS(
						'http://www.w3.org/2000/svg',
						'foreignObject'
					);
					label.setAttribute('y', String(Number(scale.apply(index)) - fontSize));
					label.setAttribute('width', String(margin - 6));
					label.setAttribute('height', String(fontSize * 2));
					label.setAttribute('aria-hidden', 'true');
					const content = document.createElement('div');
					content.className = 'fold-model-label';
					if (row.num !== undefined && row.color) {
						const swatch = document.createElement('span');
						swatch.className = `swatch swatch-${row.color}`;
						swatch.textContent = String(row.num);
						content.append(swatch);
					}
					const name = document.createElement('span');
					name.className = 'name';
					name.textContent =
						row.num !== undefined && row.color ? row.label : this.seriesLabel(row);
					content.append(name);
					label.append(content);
					root.append(label);
				}
			}
		}
		return graphic;
	}

	override render() {
		if (this.series.length === 0 || !this.caption) return nothing;
		const { labels, formatPercent } = this;
		const single = this.presentation === 'single-model-summary';
		const summary = this.presentation !== 'default';
		return html`
			<figure class=${summary ? 'comparison-summary-chart results-chart' : nothing}>
				<figcaption>
					<span class="caption-title"
						>${single && this.series[0]?.num !== undefined && this.series[0]?.color
							? html`<span class=${`swatch swatch-${this.series[0].color}`}
										>${this.series[0].num}</span
									>
									<span class="step-model-name">${this.series[0].label}</span> `
							: nothing}<span>${this.caption.title}</span></span
					>
					${summary ? nothing : html`<span class="muted">${this.caption.takeaway}</span>`}
				</figcaption>
				<p class="visually-hidden" id="description">
					${labels.description(this.series, this.baselines)}
				</p>
				${single && this.baselines.length
					? html`<ul class="chart-legend fold-reference-legend">
							${this.referenceRules.map(
								({ labels, dash }) =>
									html`<li>
										<svg aria-hidden="true" width="24" height="12">
											<line
												x2="24"
												y1="6"
												y2="6"
												stroke="var(--chart-neutral)"
												stroke-width="1.5"
												stroke-dasharray=${dash}></line>
										</svg>
										<span>${labels.join(' / ')}</span>
									</li>`
							)}
						</ul>`
					: nothing}
				${!summary && this.series.some((row) => row.color)
					? html`<ul class="chart-legend" aria-label=${labels.legendLabel}>
							${repeat(
								this.series.filter((row) => row.color),
								(row) => row.id,
								(row) => {
									const encoding = MODEL_COLOR_ENCODING[row.color!];
									return html`<li>
										${row.num === undefined
											? nothing
											: html`<span
													class=${`swatch swatch-${row.color} ${encoding.outlineRequired ? 'amber' : ''}`}
													>${row.num}</span
												>`}
										<svg
											aria-hidden="true"
											viewBox="-8 -8 16 16"
											width="16"
											height="16">
											<path
												d=${PLOT_SYMBOL_PATHS[encoding.symbol]}
												fill=${encoding.stroked
													? 'none'
													: `var(${encoding.token})`}
												stroke=${encoding.stroked
													? `var(${encoding.token})`
													: encoding.outlineRequired
														? 'var(--stone-900)'
														: 'none'}
												stroke-width=${encoding.stroked
													? 2
													: encoding.outlineRequired
														? 1.5
														: 0}></path></svg
										>${row.label}
									</li>`;
								}
							)}
						</ul>`
					: nothing}
				${repeat(
					this.series.filter(
						(row) => row.sd !== null && (row.mean - row.sd < 0 || row.mean + row.sd > 1)
					),
					(row) => row.id,
					(row) =>
						html`<p class="fold-clamped-note">
							${single && labels.singleModelClampedNote
								? labels.singleModelClampedNote(row.mean, row.sd!)
								: labels.clampedNote(
										formatPercent(row.mean),
										formatPercent(row.sd!)
									)}
						</p>`
				)}
				${summary
					? html`<div
							class="comparison-chart-scroll"
							role="region"
							tabindex="0"
							aria-label=${this.caption.title}>
							<div class="chart"></div>
						</div>`
					: html`<div class="chart"></div>`}
				${summary
					? nothing
					: html`<p class="chart-axis-label">${labels.xAxis}</p>
							${this.baselines.map(
								(mark) => html`<p>${mark.label}: ${formatPercent(mark.value)}</p>`
							)}`}
				${summary
					? nothing
					: html`<details>
							<summary>${labels.showTable}</summary>
							<div
								class="table-region"
								role="region"
								tabindex="0"
								aria-labelledby="caption">
								<table class="table table-compact">
									<caption id="caption">
										${labels.tableCaption}
									</caption>
									<thead>
										<tr>
											<th scope="col">${labels.series}</th>
											<th scope="col" class="number">${labels.score}</th>
											<th scope="col" class="number">${labels.time}</th>
										</tr>
									</thead>
									<tbody>
										${repeat(
											this.series,
											(row) => row.id,
											(row) => html`
												${row.values.map(
													(value, index) => html`
														<tr>
															<th scope="row">
																${this.seriesLabel(row)}:
																${labels.partition(index + 1)}
															</th>
															<td class="number">
																${formatPercent(value.score)}
															</td>
															<td class="number">
																${value.timingLabel}
															</td>
														</tr>
													`
												)}
												<tr>
													<th scope="row">
														${this.seriesLabel(row)}: ${labels.mean}
													</th>
													<td class="number">
														${formatPercent(row.mean)}
													</td>
													<td></td>
												</tr>
												${row.sd === null
													? nothing
													: html`
															<tr>
																<th scope="row">
																	${this.seriesLabel(row)}:
																	${labels.standardDeviation}
																</th>
																<td class="number">
																	${formatPercent(row.sd)}
																</td>
																<td></td>
															</tr>
														`}
											`
										)}
										${repeat(
											this.baselines,
											(mark) => mark.id,
											(mark) => html`
												<tr>
													<th scope="row">${mark.label}</th>
													<td class="number">
														${formatPercent(mark.value)}
													</td>
													<td></td>
												</tr>
											`
										)}
									</tbody>
								</table>
							</div>
						</details>`}
			</figure>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-fold-strip': AppFoldStrip;
	}
}
