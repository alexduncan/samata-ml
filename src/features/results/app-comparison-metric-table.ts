import { css, html, LitElement, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { repeat } from 'lit/directives/repeat.js';
import { chicletStyles } from '../../styles/chiclet.styles';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import { resultsStyles } from '../../styles/results.styles';
import { tableStyles } from '../../styles/table.styles';
import type { ModelColor } from '../../types/state';

/** A model or baseline column in display order. */
export interface ComparisonTableColumn {
	id: string;
	label: string;
	featureCountLabel?: string;
	swatch?: { num: number; color: ModelColor };
}

/** One native row group, with an optional heading. */
export interface ComparisonTableGroup {
	id: string;
	heading: string | null;
	rows: readonly ComparisonMetricRow[];
}

/** One comparison measure with a cell for each declared column ID. */
export interface ComparisonMetricRow {
	id: string;
	label: string;
	cells: Readonly<Record<string, ComparisonMetricCell>>;
}

/** A pre-formatted observation or named unavailable state. */
export interface ComparisonMetricCell {
	text: string;
	kind: 'text' | 'number' | 'unavailable';
	mark?: string;
}

/** The formatted evidence supplied to a comparison table. */
export interface ComparisonMetricTableData {
	columns: readonly ComparisonTableColumn[];
	groups: readonly ComparisonTableGroup[];
	caption: string;
	rowHeading: string;
}

/** Displays model columns and grouped measures as one native, scrollable table. */
@customElement('app-comparison-metric-table')
export class AppComparisonMetricTable extends LitElement implements ComparisonMetricTableData {
	static override styles = [
		tableStyles,
		resultsStyles,
		modelSwatchStyles,
		chicletStyles,
		css`
			.table-region .compare-table {
				min-inline-size: 0;
			}

			.compare-table :is(th, td):not([colspan]) {
				box-sizing: border-box;
				max-inline-size: 15rem;
				overflow-wrap: anywhere;
			}

			.compare-table th:first-child:not([colspan]) {
				max-inline-size: 20rem;
			}

			.cell-model-grid {
				display: grid;
				grid-template-columns: min-content minmax(0, 1fr);
				grid-template-areas: 'number name' 'number features';
				align-items: center;
				gap: 0.25rem 0.5rem;
			}

			.cell-model-grid .swatch {
				grid-area: number;
			}

			.cell-model-grid .name {
				grid-area: name;
			}

			.cell-model-grid .chiclet {
				grid-area: features;
				justify-self: start;
			}

			.compare-table td.cell-note {
				color: var(--stone-700);
				font-size: 0.75rem;
				text-align: center;
			}

			.compare-table td.number {
				font-variant-numeric: tabular-nums;
			}

			.compare-table td.best {
				font-weight: 600;
			}
		`
	];

	/** The visible columns in display order. */
	@property({ attribute: false }) accessor columns: readonly ComparisonTableColumn[] = [];
	/** The visible groups in display order. Update these to reveal more measures. */
	@property({ attribute: false }) accessor groups: readonly ComparisonTableGroup[] = [];
	/** Localised name for the table and its scroll region. */
	@property({ attribute: false }) accessor caption = '';
	/** Localised accessible header for the measure column. */
	@property({ attribute: false }) accessor rowHeading = '';
	private hasTable = false;

	override willUpdate(): void {
		this.hasTable =
			this.caption.trim() !== '' &&
			this.rowHeading.trim() !== '' &&
			this.columns.some(({ id }) => id.startsWith('model:')) &&
			this.groups.some(({ rows }) => rows.length > 0);
	}

	private renderColumn({ swatch, label, featureCountLabel }: ComparisonTableColumn) {
		return html`<th scope="col">
			${swatch
				? html`<div class="cell-model-grid">
						<span class=${`swatch swatch-${swatch.color}`}>${swatch.num}</span>
						<span class="name">${label}</span>
						${featureCountLabel
							? html`<span class="chiclet">${featureCountLabel}</span>`
							: nothing}
					</div>`
				: label}
		</th>`;
	}

	private renderCell(cell: ComparisonMetricCell | undefined, column: ComparisonTableColumn) {
		const mark = column.id.startsWith('model:') ? cell?.mark : undefined;
		return html`<td
			class=${classMap({
				number: cell?.kind === 'number',
				'cell-note': cell?.kind === 'unavailable',
				best: Boolean(mark)
			})}>
			${cell?.text ?? nothing}${mark ? html` <span>${mark}</span>` : nothing}
		</td>`;
	}

	private renderRow(row: ComparisonMetricRow) {
		return html`<tr>
			<th scope="row">${row.label}</th>
			${repeat(
				this.columns,
				(column) => column.id,
				(column) => this.renderCell(row.cells[column.id], column)
			)}
		</tr>`;
	}

	private renderGroup(group: ComparisonTableGroup) {
		return html`<tbody>
			${group.heading
				? html`<tr>
						<th
							scope="rowgroup"
							class="cell-subheading"
							colspan=${this.columns.length + 1}>
							${group.heading}
						</th>
					</tr>`
				: nothing}
			${repeat(
				group.rows,
				(row) => row.id,
				(row) => this.renderRow(row)
			)}
		</tbody>`;
	}

	override render() {
		if (!this.hasTable) return nothing;
		return html`<div
			class="table-region compare-table-scroll"
			role="region"
			tabindex="0"
			aria-labelledby="caption">
			<table class="table table-compact compare-table">
				<caption id="caption" class="visually-hidden">
					${this.caption}
				</caption>
				<thead>
					<tr>
						<th scope="col"><span class="visually-hidden">${this.rowHeading}</span></th>
						${repeat(
							this.columns,
							(column) => column.id,
							(column) => this.renderColumn(column)
						)}
					</tr>
				</thead>
				${repeat(
					this.groups,
					(group) => group.id,
					(group) => this.renderGroup(group)
				)}
			</table>
		</div>`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-comparison-metric-table': AppComparisonMetricTable;
	}
}
