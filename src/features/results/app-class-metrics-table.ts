import { LitElement, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { resultsStyles } from '../../styles/results.styles';
import { tableStyles } from '../../styles/table.styles';
import {
	focusResultTableMetric,
	moveResultTableMetric,
	renderResultMetric,
	type MetricTooltipContent
} from './result-metric-value';
import type { ClassMetricsRow } from './results-view-model';

const metricKeys = ['support', 'precision', 'recall', 'f1'] as const;
type ClassMetric = (typeof metricKeys)[number];

/** Text supplied by the connected results view. */
export interface ClassMetricsTableLabels {
	readonly caption: string;
	readonly class: string;
	readonly support: string;
	readonly precision: string;
	readonly recall: string;
	readonly f1: string;
	/** Optional exact description for each preformatted number in numbered results. */
	readonly exactValue?: (
		row: ClassMetricsRow,
		metric: ClassMetric
	) => MetricTooltipContent | string;
}

/** Empty labels: the parent supplies every string. */
export const DEFAULT_CLASS_METRICS_TABLE_LABELS: ClassMetricsTableLabels = {
	caption: '',
	class: '',
	support: '',
	precision: '',
	recall: '',
	f1: ''
};

/** Pooled held-out precision, recall and F1 for each class, in a native table. */
@customElement('app-class-metrics-table')
export class AppClassMetricsTable extends LitElement {
	static override styles = [tableStyles, resultsStyles];

	/** One preformatted row per class, in class-axis order. */
	@property({ attribute: false }) accessor rows: readonly ClassMetricsRow[] = [];
	/** Localised headings. */
	@property({ attribute: false }) accessor labels: ClassMetricsTableLabels =
		DEFAULT_CLASS_METRICS_TABLE_LABELS;

	override render() {
		if (this.rows.length === 0) return nothing;
		const exactValue = this.labels.exactValue;
		return html`
			<div class="table-region" role="region" tabindex="0" aria-labelledby="caption">
				<table
					class="table table-compact ${exactValue ? 'results-evidence-table' : ''}"
					@focusin=${exactValue ? focusResultTableMetric : nothing}
					@keydown=${exactValue ? moveResultTableMetric : nothing}>
					<caption id="caption">
						${this.labels.caption}
					</caption>
					<thead>
						<tr>
							<th scope="col">${this.labels.class}</th>
							<th scope="col" class="number">${this.labels.support}</th>
							<th scope="col" class="number">${this.labels.precision}</th>
							<th scope="col" class="number">${this.labels.recall}</th>
							<th scope="col" class="number">${this.labels.f1}</th>
						</tr>
					</thead>
					<tbody>
						${repeat(
							this.rows,
							(row) => row.index,
							(row, index) => html`
								<tr>
									<th scope="row" class=${exactValue ? 'cell-label' : nothing}>
										${row.label}
									</th>
									${metricKeys.map((metric) => {
										const description = exactValue?.(row, metric);
										const cellClass =
											metric === 'support' ? 'cell-count' : 'cell-percentage';
										return html`<td
											class="number ${exactValue ? cellClass : ''}">
											${description
												? renderResultMetric(
														`class-${row.index}-${metric}`,
														row[metric],
														description,
														index === 0 && metric === 'support' ? 0 : -1
													)
												: row[metric]}
										</td>`;
									})}
								</tr>
							`
						)}
					</tbody>
				</table>
			</div>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-class-metrics-table': AppClassMetricsTable;
	}
}
