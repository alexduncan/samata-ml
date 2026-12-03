import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { TOP_N } from '../../config/feature-importance';
import { buttonStyles } from '../../styles/button.styles';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import { resultsStyles } from '../../styles/results.styles';
import { tableStyles } from '../../styles/table.styles';
import type { ImportanceSort } from '../../types/state';
import {
	MODEL_COLOR_ENCODING,
	PLOT_SYMBOL_PATHS,
	computeAxisMargin,
	resolveModelMarkStyle,
	truncateLabel
} from './charts/chart-encoding';
import { PlotController, type ChartLibrary, type ChartTokens } from './charts/plot-controller';
import type {
	ImportanceCell,
	ImportanceComparisonView,
	ImportanceModel,
	ImportanceRow
} from './importance-comparison-view-model';

/** Text supplied by the connected results view; every field defaults to an empty string. */
export interface ImportanceComparisonLabels {
	readonly sort: string;
	readonly sortAverage: string;
	readonly sortDisagreement: string;
	readonly sortAlphabetical: string;
	readonly share: string;
	readonly liveStatus: (
		view: ImportanceComparisonView,
		sort: ImportanceSort,
		share: boolean,
		showAll: boolean
	) => string;
	readonly legend: string;
	readonly notCompared: string;
	readonly legacy: string;
	readonly unavailable: string;
	readonly fewerShuffles: string;
	readonly noPositiveShare: string;
	readonly noneBeatBaseline: string;
	readonly noneAvailable: string;
	readonly noPositiveShareEmpty: string;
	readonly chartLabel: string;
	readonly description: (view: ImportanceComparisonView, share: boolean) => string;
	readonly caption: string;
	readonly axisDrop: string;
	readonly axisShare: string;
	readonly noEffect: string;
	readonly disagreementFeature: (feature: string) => string;
	readonly variation: string;
	readonly shuffleNoise: string;
	readonly singleHoldoutNote: string;
	readonly orderCaveat: string;
	readonly showAll: (count: number) => string;
	readonly showTop: (count: number) => string;
	readonly showData: string;
	readonly tableCaption: string;
	readonly feature: string;
	readonly model: string;
	readonly rank: string;
	readonly shareCol: string;
	readonly drop: string;
	readonly variationCol: string;
	readonly shuffleNoiseCol: string;
	readonly hurt: string;
	readonly note: string;
	readonly hurtIn: (positiveFolds: number, folds: number) => string;
	readonly noEffectNote: string;
	readonly disagreementNote: string;
	readonly noEffectAndDisagreement: string;
	readonly notUsedByModel: string;
	readonly noPositiveShareCell: string;
	readonly unavailableCell: string;
	readonly noneNote: string;
}

/** Empty labels: the parent supplies every string. */
export const DEFAULT_IMPORTANCE_COMPARISON_LABELS: ImportanceComparisonLabels = {
	sort: '',
	sortAverage: '',
	sortDisagreement: '',
	sortAlphabetical: '',
	share: '',
	liveStatus: () => '',
	legend: '',
	notCompared: '',
	legacy: '',
	unavailable: '',
	fewerShuffles: '',
	noPositiveShare: '',
	noneBeatBaseline: '',
	noneAvailable: '',
	noPositiveShareEmpty: '',
	chartLabel: '',
	description: () => '',
	caption: '',
	axisDrop: '',
	axisShare: '',
	noEffect: '',
	disagreementFeature: () => '',
	variation: '',
	shuffleNoise: '',
	singleHoldoutNote: '',
	orderCaveat: '',
	showAll: () => '',
	showTop: () => '',
	showData: '',
	tableCaption: '',
	feature: '',
	model: '',
	rank: '',
	shareCol: '',
	drop: '',
	variationCol: '',
	shuffleNoiseCol: '',
	hurt: '',
	note: '',
	hurtIn: () => '',
	noEffectNote: '',
	disagreementNote: '',
	noEffectAndDisagreement: '',
	notUsedByModel: '',
	noPositiveShareCell: '',
	unavailableCell: '',
	noneNote: ''
};

/** Detail of `app-importance-sort-change`. */
export interface ImportanceSortChangeDetail {
	readonly sort: ImportanceSort;
}

/** Detail of `app-importance-share-change`. */
export interface ImportanceShareChangeDetail {
	readonly share: boolean;
}

/** Detail of `app-importance-show-all-change`. */
export interface ImportanceShowAllChangeDetail {
	readonly showAll: boolean;
}

const SORTS: readonly ImportanceSort[] = ['average', 'disagreement', 'alphabetical'];

/**
 * Dot plot of held-out feature importance per raw column, one dot per eligible model, with a
 * native data table holding every plotted value. Presentational: the parent owns the choices.
 *
 * @fires app-importance-sort-change - The learner chose another row order.
 * @fires app-importance-share-change - The learner switched between drops and shares.
 * @fires app-importance-show-all-change - The learner showed or hid the lower rows.
 */
@customElement('app-importance-comparison')
export class AppImportanceComparison extends LitElement {
	static override styles = [
		resultsStyles,
		tableStyles,
		buttonStyles,
		modelSwatchStyles,
		css`
			:host {
				display: block;
			}

			:host([hidden]) {
				display: none;
			}

			.controls {
				display: flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.5rem 1rem;
				margin-block-end: 0.5rem;
			}

			.controls label {
				display: inline-flex;
				flex-wrap: wrap;
				align-items: center;
				gap: 0.5rem;
				max-inline-size: 100%;
			}

			.controls select {
				box-sizing: border-box;
				max-inline-size: 100%;
				block-size: 1.75rem;
			}

			.controls input[type='checkbox'] {
				margin: 0;
				inline-size: 24px;
				block-size: 24px;
			}

			.chart-legend li {
				flex-wrap: wrap;
			}

			.chart-legend li > span + span {
				margin-inline-start: 0.25rem;
			}

			.toggle {
				margin-block: 0.5rem;
			}
		`
	];

	/** The summarised models and rows, or null before anything is available. */
	@property({ attribute: false }) accessor view: ImportanceComparisonView | null = null;
	/** Use the chart-only presentation when the comparison host owns the controls and table. */
	@property({ attribute: false }) accessor presentation: 'default' | 'comparison-summary' =
		'default';
	/** Current row order. */
	@property({ attribute: false }) accessor sort: ImportanceSort = 'average';
	/** Whether values are shown as shares of each model's total instead of drops. */
	@property({ attribute: false }) accessor share = false;
	/** Whether every row is charted instead of the top rows. */
	@property({ attribute: false }) accessor showAll = false;
	/** Formats a signed drop in balanced accuracy. */
	@property({ attribute: false }) accessor formatDrop: (value: number) => string = String;
	/** Formats an unsigned spread in balanced accuracy. */
	@property({ attribute: false }) accessor formatSpread: (value: number) => string = String;
	/** Formats a 0 to 1 share as a percentage. */
	@property({ attribute: false }) accessor formatShare: (value: number) => string = String;
	/** Formats a one-based rank. */
	@property({ attribute: false }) accessor formatRank: (rank: number) => string = String;
	/** Localised text. */
	@property({ attribute: false }) accessor labels: ImportanceComparisonLabels =
		DEFAULT_IMPORTANCE_COMPARISON_LABELS;

	@state() private accessor liveAnnouncement = '';

	private announceNext = false;

	private readonly plot = new PlotController(
		this,
		() => this.renderRoot.querySelector<HTMLElement>('.chart'),
		(chart, tokens, width, fontSize, measureText) =>
			this.draw(chart, tokens, width, fontSize, measureText),
		() => 'chart-desc'
	);

	/** Resolves when the current chart has been drawn or abandoned. */
	whenSettled(): Promise<void> {
		return this.updateComplete.then(() => this.plot.whenSettled());
	}

	override willUpdate(changed: PropertyValues<this>): void {
		if (
			this.announceNext &&
			this.view &&
			(changed.has('view') ||
				changed.has('sort') ||
				changed.has('share') ||
				changed.has('showAll'))
		) {
			this.announceNext = false;
			this.liveAnnouncement = this.labels.liveStatus(
				this.view,
				this.sort,
				this.share,
				this.showAll
			);
		}
	}

	private get shownRows(): readonly ImportanceRow[] {
		return this.view ? this.view.rows.slice(0, this.view.shownRowCount) : [];
	}

	private value(cell: ImportanceCell): number | null {
		return this.share ? cell.share : cell.meanImportance;
	}

	private whisker(cell: ImportanceCell): number {
		if (!this.view) return 0;
		return this.view.evaluatedOn === 'single-holdout'
			? cell.monteCarloSe
			: (cell.sdAcrossFolds ?? 0);
	}

	private draw(
		chart: ChartLibrary,
		tokens: ChartTokens,
		width: number,
		fontSize: number,
		measureText: (text: string) => number
	) {
		const { view, labels, share } = this;
		const rows = this.shownRows;
		if (!view || !view.xDomain || rows.length === 0) return null;
		const summary = this.presentation === 'comparison-summary';
		const axisColour = summary ? 'var(--stone-800)' : tokens['--chart-axis'];
		const domain = [view.xDomain[0], view.xDomain[1]];
		const eligible = view.models
			.map((model, index) => ({ model, index }))
			.filter(({ model }) => model.status === 'eligible');
		if (eligible.length === 0) return null;
		const fullLabels = rows.map((row) =>
			row.disagreement ? labels.disagreementFeature(row.feature) : row.feature
		);
		const { margin, labelWidth } = computeAxisMargin(fullLabels, fontSize, width, measureText);
		const byFeature = new Map(rows.map((row) => [row.feature, row]));
		const tickLabel = (feature: string): string => {
			const row = byFeature.get(feature);
			if (!row?.disagreement) return truncateLabel(feature, labelWidth, measureText);
			const full = labels.disagreementFeature(feature);
			if (measureText(full) <= labelWidth) return full;
			const markerWidth = measureText(full) - measureText(feature);
			return labels.disagreementFeature(
				truncateLabel(feature, Math.max(0, labelWidth - markerWidth), measureText)
			);
		};
		const showBand = !share && domain[0]! < 0;
		const marginRight = 16;
		// Text beside the plot is shortened to the space it has, so it never leaves the SVG.
		const axisLabel = truncateLabel(
			share ? labels.axisShare : labels.axisDrop,
			Math.max(0, width - margin - marginRight),
			measureText
		);
		const bandLabel = truncateLabel(
			labels.noEffect,
			Math.max(0, width - margin - marginRight - 12),
			measureText
		);
		const points = (index: number) =>
			rows.flatMap((row) => {
				const cell = row.cells[index];
				const value = cell ? this.value(cell) : null;
				return cell && value !== null ? [{ feature: row.feature, value, cell }] : [];
			});
		const spans = rows.flatMap((row) => {
			const values = row.cells.flatMap((cell) => {
				const value = cell ? this.value(cell) : null;
				return value === null ? [] : [value];
			});
			return values.length >= 2
				? [{ feature: row.feature, min: Math.min(...values), max: Math.max(...values) }]
				: [];
		});
		const height = 60 + rows.length * 34;
		const marginTop = showBand ? 26 : 10;
		const marginBottom = summary ? Math.ceil(fontSize * 3.25) : 52;
		const marks = [
			...(showBand
				? [
						chart.rectX([{ x1: domain[0]!, x2: 0 }], {
							x1: 'x1',
							x2: 'x2',
							fill: tokens['--stone-100']
						}),
						chart.text([bandLabel], {
							x: () => domain[0]!,
							text: (value: string) => value,
							textAnchor: 'start',
							frameAnchor: 'top',
							lineAnchor: 'bottom',
							dx: 4,
							dy: -4,
							fill: axisColour
						})
					]
				: []),
			...(summary
				? [
						chart.ruleY(rows.slice(1), {
							y: 'feature',
							dy: -(height - marginTop - marginBottom) / (2 * rows.length),
							stroke: 'currentColor',
							strokeOpacity: 0.1,
							insetLeft: -margin
						})
					]
				: []),
			chart.ruleX([0], { stroke: axisColour, strokeWidth: 1.5 }),
			chart.ruleY(spans, {
				y: 'feature',
				x1: 'min',
				x2: 'max',
				stroke: tokens['--chart-grid'],
				strokeWidth: 1.5
			}),
			...(share
				? []
				: eligible.flatMap(({ model, index }) => {
						const style = resolveModelMarkStyle(model.modelColor, tokens);
						const stroke =
							!summary && MODEL_COLOR_ENCODING[model.modelColor].outlineRequired
								? tokens['--stone-900']
								: style.fill;
						const data = points(index).flatMap(({ feature, value, cell }) => {
							const reach = this.whisker(cell);
							return reach > 0
								? [{ feature, low: value - reach, high: value + reach }]
								: [];
						});
						return [
							chart.ruleY(data, {
								y: 'feature',
								x1: 'low',
								x2: 'high',
								stroke,
								strokeWidth: 1.5
							})
						];
					})),
			...eligible.map(({ model, index }) => {
				const style = resolveModelMarkStyle(model.modelColor, tokens);
				return chart.dot(points(index), {
					x: 'value',
					y: 'feature',
					r: 5,
					symbol: style.symbol,
					fill: style.dotFill,
					stroke: summary && !style.stroked ? 'none' : style.dotStroke,
					strokeWidth: style.dotStrokeWidth
				});
			}),
			...(summary
				? [
						chart.frame({ anchor: 'bottom', stroke: axisColour }),
						chart.frame({ anchor: 'left', stroke: axisColour })
					]
				: [])
		];
		return chart.plot({
			width,
			height,
			marginTop,
			marginBottom,
			marginLeft: margin,
			marginRight,
			x: {
				domain,
				grid: true,
				insetLeft: 8,
				insetRight: 8,
				label: axisLabel,
				labelAnchor: 'center',
				labelArrow: 'none',
				tickFormat: share ? this.formatShare : this.formatDrop,
				tickSize: summary ? 0 : undefined,
				labelOffset: summary ? marginBottom - fontSize / 2 : undefined
			},
			y: {
				domain: rows.map((row) => row.feature),
				...(summary ? { type: 'point', padding: 0.5, round: false } : {}),
				label: null,
				tickFormat: tickLabel,
				tickSize: summary ? 0 : undefined
			},
			ariaLabel: summary ? labels.caption : labels.chartLabel,
			style: {
				background: 'transparent',
				// Fixed so text anchors keep their meaning when the page direction changes.
				direction: 'ltr',
				color: axisColour,
				fontSize: '0.8125rem'
			},
			marks
		});
	}

	private emit<T>(name: string, detail: T): void {
		this.announceNext = true;
		this.dispatchEvent(new CustomEvent<T>(name, { detail, bubbles: true, composed: true }));
	}

	private handleSort(event: Event): void {
		const sort = (event.target as HTMLSelectElement).value as ImportanceSort;
		this.emit<ImportanceSortChangeDetail>('app-importance-sort-change', { sort });
	}

	private handleShare(event: Event): void {
		const share = (event.target as HTMLInputElement).checked;
		this.emit<ImportanceShareChangeDetail>('app-importance-share-change', { share });
	}

	private handleShowAll(): void {
		this.emit<ImportanceShowAllChangeDetail>('app-importance-show-all-change', {
			showAll: !this.showAll
		});
	}

	private renderLegendItem(model: ImportanceModel) {
		const { labels, share } = this;
		const encoding = MODEL_COLOR_ENCODING[model.modelColor];
		const outlined = this.presentation === 'default' && encoding.outlineRequired;
		const fewer =
			model.nRepeatsUsed !== null &&
			model.nRepeatsRequested !== null &&
			model.nRepeatsUsed < model.nRepeatsRequested;
		return html`<li>
			<span class="swatch swatch-${model.modelColor}" aria-hidden="true">${model.num}</span>
			${model.status === 'eligible'
				? html`<svg aria-hidden="true" viewBox="-8 -8 16 16" width="16" height="16">
						<path
							d=${PLOT_SYMBOL_PATHS[encoding.symbol]}
							fill=${encoding.stroked ? 'none' : `var(${encoding.token})`}
							stroke=${encoding.stroked
								? `var(${encoding.token})`
								: outlined
									? 'var(--stone-900)'
									: 'none'}
							stroke-width=${encoding.stroked ? 2 : outlined ? 1.5 : 0}></path>
					</svg>`
				: nothing}
			<span>${model.label}</span>
			${model.status === 'below-baseline'
				? html`<span>${labels.notCompared}</span>`
				: nothing}
			${model.status === 'legacy' ? html`<span>${labels.legacy}</span>` : nothing}
			${model.status === 'unavailable' ? html`<span>${labels.unavailable}</span>` : nothing}
			${fewer ? html`<span>${labels.fewerShuffles}</span>` : nothing}
			${share && model.status === 'eligible' && !model.hasPositiveShare
				? html`<span>${labels.noPositiveShare}</span>`
				: nothing}
		</li>`;
	}

	private cellNote(cell: ImportanceCell, row: ImportanceRow): string {
		const { labels } = this;
		if (cell.meanImportance < 0)
			return row.disagreement ? labels.noEffectAndDisagreement : labels.noEffectNote;
		return row.disagreement ? labels.disagreementNote : labels.noneNote;
	}

	private renderTable(view: ImportanceComparisonView, eligible: readonly ImportanceModel[]) {
		const { labels, share } = this;
		const single = view.evaluatedOn === 'single-holdout';
		const indexOf = new Map(view.models.map((model, index) => [model.num, index]));
		return html`<details>
			<summary>${labels.showData}</summary>
			<div class="table-region" role="region" tabindex="0" aria-labelledby="table-caption">
				<table class="table table-compact">
					<caption id="table-caption">
						${labels.tableCaption}
					</caption>
					<thead>
						<tr>
							<th scope="col">${labels.feature}</th>
							<th scope="col">${labels.model}</th>
							<th scope="col" class="number">${labels.rank}</th>
							${share
								? html`<th scope="col" class="number">${labels.shareCol}</th>`
								: nothing}
							<th scope="col" class="number">${labels.drop}</th>
							<th scope="col" class="number">
								${single ? labels.shuffleNoiseCol : labels.variationCol}
							</th>
							<th scope="col">${labels.hurt}</th>
							<th scope="col">${labels.note}</th>
						</tr>
					</thead>
					${repeat(
						view.rows,
						(row) => row.feature,
						(row) =>
							html`<tbody>
								${eligible.map((model, position) => {
									const cell = row.cells[indexOf.get(model.num)!] ?? null;
									return html`<tr>
										${position === 0
											? html`<th scope="rowgroup" rowspan=${eligible.length}>
													${row.feature}
												</th>`
											: nothing}
										<th scope="row">
											<span
												class="swatch swatch-${model.modelColor}"
												aria-hidden="true"
												>${model.num}</span
											>
											${model.label}
										</th>
										${cell
											? html`<td class="number">
														${this.formatRank(cell.rank!)}
													</td>
													${share
														? html`<td class="number">
																${cell.share !== null
																	? this.formatShare(cell.share)
																	: labels.noPositiveShareCell}
															</td>`
														: nothing}
													<td class="number">
														${this.formatDrop(cell.meanImportance)}
													</td>
													<td class="number">
														${single
															? this.formatSpread(cell.monteCarloSe)
															: cell.sdAcrossFolds !== null
																? this.formatSpread(
																		cell.sdAcrossFolds
																	)
																: labels.unavailableCell}
													</td>
													<td>
														${labels.hurtIn(
															cell.positiveFolds,
															cell.folds
														)}
													</td>
													<td>${this.cellNote(cell, row)}</td>`
											: html`<td colspan=${share ? 6 : 5}>
													${labels.notUsedByModel}
												</td>`}
									</tr>`;
								})}
							</tbody>`
					)}
				</table>
			</div>
		</details>`;
	}

	private renderControls() {
		const { labels, sort, share } = this;
		const sortField = html` <label>
			${labels.sort}
			<select .value=${sort} @change=${this.handleSort}>
				${SORTS.map(
					(option) =>
						html`<option value=${option} ?selected=${option === sort}>
							${option === 'average'
								? labels.sortAverage
								: option === 'disagreement'
									? labels.sortDisagreement
									: labels.sortAlphabetical}
						</option>`
				)}
			</select>
		</label>`;
		const shareField = html`<label>
			<input type="checkbox" .checked=${share} @change=${this.handleShare} />
			${labels.share}
		</label>`;
		return html`<div class="controls">${sortField}${shareField}</div>`;
	}

	override render() {
		const { view, labels } = this;
		if (!view || view.models.length === 0) return nothing;
		const summary = this.presentation === 'comparison-summary';
		const eligible = view.models.filter((model) => model.status === 'eligible');
		const legend = html`<ul class="chart-legend" aria-label=${labels.legend}>
			${repeat(
				view.models,
				(model) => model.num,
				(model) => this.renderLegendItem(model)
			)}
		</ul>`;
		if (eligible.length === 0) {
			const belowBaseline = view.models.some((model) => model.status === 'below-baseline');
			return html`${legend}
				<p>${belowBaseline ? labels.noneBeatBaseline : labels.noneAvailable}</p>`;
		}
		const single = view.evaluatedOn === 'single-holdout';
		return html`${summary && view.xDomain !== null ? nothing : legend}
		${summary
			? nothing
			: html`${this.renderControls()}
					<p class="visually-hidden" aria-live="polite">${this.liveAnnouncement}</p>`}
		${view.xDomain === null
			? html`<p>${labels.noPositiveShareEmpty}</p>
					${summary ? nothing : this.renderTable(view, eligible)}`
			: html`<figure class=${summary ? 'comparison-summary-chart' : nothing}>
					<figcaption>
						<span class="caption-title">${labels.caption}</span>
						${summary
							? nothing
							: html`${!this.share
										? html`<span class="muted">
												${single ? labels.shuffleNoise : labels.variation}
											</span>`
										: nothing}
									${single
										? html`<span class="muted"
												>${labels.singleHoldoutNote}</span
											>`
										: nothing}
									<span class="muted">${labels.orderCaveat}</span>`}
					</figcaption>
					${summary ? legend : nothing}
					<p class="visually-hidden" id="chart-desc">
						${labels.description(view, this.share)}
					</p>
					${summary
						? html`<div
								class="comparison-chart-scroll"
								role="region"
								tabindex="0"
								aria-label=${labels.caption}>
								<div class="chart"></div>
							</div>`
						: html`<div class="chart"></div>`}
					${!summary && view.rows.length > TOP_N
						? html`<button
								type="button"
								class="btn toggle"
								@click=${this.handleShowAll}>
								${this.showAll
									? labels.showTop(TOP_N)
									: labels.showAll(view.rows.length)}
							</button>`
						: nothing}
					${summary ? nothing : this.renderTable(view, eligible)}
				</figure>`}`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-importance-comparison': AppImportanceComparison;
	}
}
