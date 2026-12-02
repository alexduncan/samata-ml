import { LitElement, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { tableStyles } from '../../styles/table.styles';
import { resultsStyles } from '../../styles/results.styles';
import { PlotController, type ChartLibrary, type ChartTokens } from './charts/plot-controller';
import type { ChartCaption } from './results-view-model';
import { integerTicks } from './charts/chart-encoding';

/** Counts of evaluated rows indexed by the number of correct models. */
export interface AgreementView {
	counts: readonly number[];
}
/** Text and plural-aware bucket labels supplied by the connected view. */
export interface InstanceAgreementLabels {
	correctModels: string;
	rowCount: string;
	showData: string;
	bucket: (correct: number) => string;
	xAxis: (totalModels: number) => string;
	yAxis: string;
	shareHeading: string;
	description: (counts: readonly number[]) => string;
}
/** Empty labels supplied until translations are provided. */
export const DEFAULT_INSTANCE_AGREEMENT_LABELS: InstanceAgreementLabels = {
	correctModels: '',
	rowCount: '',
	showData: '',
	bucket: () => '',
	xAxis: () => '',
	yAxis: '',
	shareHeading: '',
	description: () => ''
};

/** Chart and data table showing how many models predicted each row correctly. */
@customElement('app-instance-agreement')
export class AppInstanceAgreement extends LitElement {
	static override styles = [tableStyles, resultsStyles];
	@property({ attribute: false }) accessor counts: AgreementView | null = null;
	@property({ attribute: false }) accessor caption: ChartCaption | null = null;
	/** Use the chart-only presentation when the comparison host owns the data table. */
	@property({ attribute: false }) accessor presentation: 'default' | 'comparison-summary' =
		'default';
	@property({ attribute: false }) accessor formatCount: (value: number) => string = String;
	@property({ attribute: false }) accessor formatPercent: (value: number) => string = String;
	@property({ attribute: false }) accessor labels: InstanceAgreementLabels =
		DEFAULT_INSTANCE_AGREEMENT_LABELS;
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
		if (!this.counts || !this.caption) return null;
		const summary = this.presentation === 'comparison-summary';
		const axisColour = summary ? 'var(--stone-800)' : tokens['--chart-axis'];
		const rows = this.counts.counts.map((count, index) => ({
			index,
			count,
			label: this.labels.bucket(index)
		}));
		const ticks = integerTicks(0, Math.max(0, ...rows.map((row) => row.count)));
		const marginLeft = Math.ceil(
			Math.max(
				fontSize * 2,
				...ticks.map((tick) => measureText(this.formatCount(tick)) + fontSize)
			) + (summary ? fontSize * 1.5 : 0)
		);
		const marginBottom = summary ? Math.ceil(fontSize * 3.25) : undefined;
		return chart.plot({
			width,
			height: summary
				? Math.max(300, Math.min(540, Math.round((width * 9) / 16)))
				: 220 + fontSize,
			marginLeft,
			marginBottom,
			marginTop: Math.ceil(fontSize * 1.5),
			x: {
				domain: rows.map((row) => row.index),
				label: summary ? this.labels.xAxis(rows.length - 1) : null,
				labelAnchor: summary ? 'center' : undefined,
				labelArrow: summary ? 'none' : undefined,
				labelOffset: marginBottom === undefined ? undefined : marginBottom - fontSize / 2,
				tickSize: summary ? 0 : undefined
			},
			y: {
				label: summary ? this.labels.yAxis : null,
				labelAnchor: summary ? 'center' : undefined,
				labelArrow: summary ? 'none' : undefined,
				labelOffset: summary ? marginLeft - fontSize / 2 : undefined,
				zero: true,
				nice: true,
				ticks,
				grid: true,
				tickFormat: this.formatCount,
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
				chart.rectY(rows, {
					x: 'index',
					y1: 0,
					y2: 'count',
					fill: tokens['--chart-neutral'],
					...(summary ? { insetLeft: 2, insetRight: 2 } : { inset: 2 })
				}),
				chart.text(rows, {
					x: 'index',
					y: 'count',
					text: (row: { count: number }) => this.formatCount(row.count),
					dy: -8,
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
		if (!this.counts || !this.caption) return nothing;
		const summary = this.presentation === 'comparison-summary';
		return html` <figure class=${summary ? 'comparison-summary-chart' : nothing}>
			<figcaption>
				<span class="caption-title">${this.caption.title}</span>
				${summary ? nothing : html`<span class="muted">${this.caption.takeaway}</span>`}
			</figcaption>
			<p id="description" class="visually-hidden">
				${this.labels.description(this.counts.counts)}
			</p>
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
			${summary
				? nothing
				: html`<p class="chart-axis-label">
						${this.labels.xAxis(this.counts.counts.length - 1)}
					</p>`}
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
										<th scope="col">${this.labels.correctModels}</th>
										<th scope="col">${this.labels.rowCount}</th>
										<th scope="col">${this.labels.shareHeading}</th>
									</tr>
								</thead>
								<tbody>
									${repeat(
										this.counts.counts,
										(_count, index) => index,
										(count, index) =>
											html` <tr>
												<th scope="row">${this.labels.bucket(index)}</th>
												<td class="number">${this.formatCount(count)}</td>
												<td class="number">
													${this.formatPercent(
														this.counts!.counts.reduce(
															(a, b) => a + b,
															0
														)
															? count /
																	this.counts!.counts.reduce(
																		(a, b) => a + b,
																		0
																	)
															: 0
													)}
												</td>
											</tr>`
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
		'app-instance-agreement': AppInstanceAgreement;
	}
}
