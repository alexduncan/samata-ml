import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { repeat } from 'lit/directives/repeat.js';
import { buttonStyles } from '../../styles/button.styles';
import { chicletStyles } from '../../styles/chiclet.styles';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import { resultsStyles } from '../../styles/results.styles';
import type { ModelColor } from '../../types/state';

/** A model or evidence column in display order. */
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
	exactText?: string;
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
		buttonStyles,
		resultsStyles,
		modelSwatchStyles,
		chicletStyles,
		css`
			:host {
				--comparison-value-count: 1;
			}

			.exact-values-toggle {
				margin-block-end: 0.5rem;
			}

			.exact-values-toggle[aria-pressed='true'] {
				border-color: var(--stone-700);
				background-color: var(--stone-200);
			}

			.compare-table-scroll {
				container-type: inline-size;
			}

			.table-region .compare-table {
				border-collapse: collapse;
				inline-size: clamp(
					calc(9rem + 7rem * var(--comparison-value-count)),
					100%,
					calc(20rem + 15rem * var(--comparison-value-count))
				);
				min-inline-size: 0;
				table-layout: fixed;
			}

			.compare-table :is(th, td) {
				box-sizing: border-box;
				border-inline-end: 1px solid var(--stone-300);
				border-block-end: 1px solid var(--stone-300);
				padding: 0.25rem 0.375rem;
				font-size: 0.875rem;
				text-align: start;
				overflow-wrap: anywhere;
			}

			.compare-table :is(th, td):last-child {
				border-inline-end: none;
			}

			.compare-table thead th,
			.compare-table tr:last-child td {
				border-block-end: none;
			}

			.compare-table :is(th, td):not([colspan]) {
				max-inline-size: 15rem;
			}

			.compare-table :is(th, td):first-child:not([colspan]) {
				max-inline-size: 20rem;
			}

			.compare-table thead th:first-child {
				inline-size: clamp(
					9rem,
					max(30cqi, 100cqi - 15rem * var(--comparison-value-count)),
					min(20rem, max(9rem, 100cqi - 7rem * var(--comparison-value-count)))
				);
			}

			.compare-table tr:nth-child(even) {
				background-color: var(--stone-100);
			}

			.compare-table .evaluation-method {
				border-block-start: 1px solid var(--stone-300);
			}

			.compare-table .evaluation-method td {
				text-align: center;
			}

			.compare-table .cell-label {
				padding-inline-start: 0.5rem;
				color: var(--stone-900);
				font-weight: 500;
			}

			.compare-table th.cell-subheading {
				border: none;
				background-color: var(--stone-800);
				padding: 0.5rem 0.75rem;
				color: var(--surface);
			}

			.cell-model-grid {
				display: grid;
				grid-template-columns: min-content minmax(0, 1fr);
				grid-template-areas: 'number name' 'number features';
				align-items: center;
				gap: 0.25rem 0.5rem;
				margin-inline-start: 0.75rem;
			}

			.cell-model-grid .swatch {
				grid-area: number;
				justify-self: center;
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

			.compare-table td.cell-float {
				padding-inline-end: 0.5rem;
				font-variant-numeric: tabular-nums;
				text-align: end;
			}

			.compare-table td.best {
				color: var(--green-600);
				font-weight: 500;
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
	/** Localised label for the table's exact-value display toggle. */
	@property({ attribute: false }) accessor exactValuesLabel = '';

	@state() private accessor showExactValues = false;
	private hasTable = false;
	private hasExactValues = false;

	override willUpdate(): void {
		this.hasTable =
			this.caption.trim() !== '' &&
			this.rowHeading.trim() !== '' &&
			this.columns.length > 0 &&
			this.groups.some(({ rows }) => rows.length > 0);
		this.hasExactValues = this.groups.some(({ rows }) =>
			rows.some(({ cells }) =>
				this.columns.some(
					({ id }) => cells[id]?.kind === 'number' && Boolean(cells[id].exactText)
				)
			)
		);
	}

	override updated(changed: PropertyValues<this>): void {
		if (changed.has('columns')) {
			this.style.setProperty('--comparison-value-count', String(this.columns.length));
		}
	}

	private toggleExactValues(): void {
		this.showExactValues = !this.showExactValues;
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
		const exactText = cell?.kind === 'number' ? cell.exactText : undefined;
		return html`<td
			class=${classMap({
				'cell-float': cell?.kind === 'number',
				'cell-note': cell?.kind === 'unavailable',
				best: Boolean(mark)
			})}
			title=${ifDefined(exactText)}
			aria-description=${ifDefined(mark)}>
			${(this.showExactValues && exactText) || cell?.text || nothing}
		</td>`;
	}

	private renderRow(row: ComparisonMetricRow) {
		return html`<tr class=${row.id === 'evaluation-method' ? 'evaluation-method' : nothing}>
			<th scope="row" class="cell-label">${row.label}</th>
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
		return html`${this.hasExactValues && this.exactValuesLabel
				? html`<button
						type="button"
						class="btn btn-small exact-values-toggle"
						aria-pressed=${this.showExactValues ? 'true' : 'false'}
						@click=${this.toggleExactValues}>
						${this.exactValuesLabel}
					</button>`
				: nothing}
			<div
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
							<th scope="col">
								<span class="visually-hidden">${this.rowHeading}</span>
							</th>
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
