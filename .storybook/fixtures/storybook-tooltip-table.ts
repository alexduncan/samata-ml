import { css, html, LitElement } from 'lit';
import { customElement } from 'lit/decorators.js';
import '../../src/components/ui-tooltip';

/** Demonstrates an exact value inside a native table with horizontal overflow. */
@customElement('storybook-tooltip-table')
export class StorybookTooltipTable extends LitElement {
	static override styles = css`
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
							<ui-tooltip>
								<span tabindex="0" data-tooltip-touch aria-describedby="exact-drop"
									>3.19 pp</span
								>
								<span slot="tooltip" id="exact-drop" role="tooltip"
									>3.187526 percentage points</span
								>
							</ui-tooltip>
						</td>
						<td>2.65 pp</td>
						<td>1.92 pp</td>
					</tr>
				</tbody>
			</table>
		</div>`;
	}
}
