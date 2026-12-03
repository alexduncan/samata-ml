import { css, html, LitElement } from 'lit';
import { customElement } from 'lit/decorators.js';
import { renderResultMetric } from '../../src/features/results/result-metric-value';
import { metricTooltipStyles } from '../../src/styles/metric-tooltip.styles';

/** Demonstrates an exact value inside a native table with horizontal overflow. */
@customElement('storybook-tooltip-table')
export class StorybookTooltipTable extends LitElement {
	static override styles = css`
		${metricTooltipStyles}

		:host {
			display: block;
		}

		.table-scroll {
			container-type: inline-size;
			max-inline-size: 19rem;
			overflow-x: auto;
		}

		table {
			text-align: start;
		}

		:is(th, td) {
			border-block-end: 1px solid var(--stone-300);
			padding: 0.5rem 0.75rem;
			min-inline-size: 11rem;
		}
	`;

	override render() {
		return html`<div class="table-scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">Logistic Regression</th>
						<th scope="col">Decision Tree</th>
						<th scope="col">Support Vector Classifier</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>
							${renderResultMetric('exact-drop', '3.19 pp', {
								name: 'Mean drop in balanced accuracy',
								value: '3.187526',
								units: 'percentage points'
							})}
						</td>
						<td>2.65 pp</td>
						<td>1.92 pp</td>
					</tr>
				</tbody>
			</table>
		</div>`;
	}
}
