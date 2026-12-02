import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { classMap } from 'lit/directives/class-map.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { repeat } from 'lit/directives/repeat.js';
import { chicletStyles } from '../../styles/chiclet.styles';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import { resultsStyles } from '../../styles/results.styles';
import type { ModelColor } from '../../types/state';
import '../../components/ui-tooltip';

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
	kind: 'text' | 'number' | 'unavailable' | 'note';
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

function exactValueId(group: string, row: string, column: string): string {
	return `exact-${encodeURIComponent(JSON.stringify([group, row, column]))}`;
}

function exactTextFor(cell: ComparisonMetricCell | undefined): string | undefined {
	return cell?.kind === 'number' && cell.exactText?.trim() ? cell.exactText : undefined;
}

/** Displays model columns and grouped measures as one native, scrollable table. */
@customElement('app-comparison-metric-table')
export class AppComparisonMetricTable extends LitElement implements ComparisonMetricTableData {
	static override styles = [
		resultsStyles,
		modelSwatchStyles,
		chicletStyles,
		css`
			:host {
				--comparison-value-count: 1;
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
				padding: 0.5rem 0.75rem;
				font-size: 0.875rem;
				text-align: start;
				overflow-wrap: anywhere;
			}

			.compare-table th[scope='col'] {
				text-align: center;
			}

			.exact-value {
				display: inline-block;
				cursor: help;
			}

			.exact-value:focus-visible {
				outline: 2px solid var(--focus-ring);
				outline-offset: 2px;
			}

			.compare-table :is(th, td):last-child {
				border-inline-end: none;
			}

			.compare-table thead th,
			.compare-table tr:last-child th,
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
				container: comparison-model / inline-size;
				margin: 0.25rem 0.5rem;
			}

			.cell-model-grid .swatch {
				grid-area: number;
				justify-self: center;
			}

			.cell-model-grid span.name {
				grid-area: name;
				overflow: hidden;
				font-weight: 600;
				text-align: start;
				text-overflow: ellipsis;
				white-space: nowrap;
			}

			.cell-model-grid .chiclet {
				grid-area: features;
				justify-self: start;
			}

			@container comparison-model (inline-size < 6rem) {
				.cell-model-grid .swatch {
					grid-area: 1 / 1 / -1 / -1;
				}

				.cell-model-grid :is(.name, .chiclet) {
					position: absolute;
					grid-area: auto;
					clip-path: inset(50%);
					padding: 0;
					inline-size: 1px;
					block-size: 1px;
					overflow: hidden;
					white-space: nowrap;
				}
			}

			.compare-table .cell-copy {
				display: -webkit-box;
				overflow: hidden;
				-webkit-box-orient: vertical;
				-webkit-line-clamp: 2;
				line-clamp: 2;
				text-overflow: ellipsis;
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
	@state() private accessor activeValueId: string | null = null;
	private hasTable = false;
	private focusedValue: HTMLElement | null = null;

	override willUpdate(changed: PropertyValues<this>): void {
		this.hasTable =
			this.caption.trim() !== '' &&
			this.rowHeading.trim() !== '' &&
			this.columns.length > 0 &&
			this.groups.some(({ rows }) => rows.length > 0);

		if (!changed.has('groups') && !changed.has('columns')) return;
		const focused = this.shadowRoot?.activeElement;
		this.focusedValue =
			focused instanceof HTMLElement && focused.classList.contains('exact-value')
				? focused
				: null;

		const valueIds = this.groups.flatMap(({ id, rows }) =>
			rows.flatMap((row) =>
				this.columns
					.filter((column) => exactTextFor(row.cells[column.id]))
					.map((column) => exactValueId(id, row.id, column.id))
			)
		);
		if (this.activeValueId === null || !valueIds.includes(this.activeValueId)) {
			this.activeValueId = valueIds[0] ?? null;
		}
	}

	override updated(changed: PropertyValues<this>): void {
		if (changed.has('columns')) {
			this.style.setProperty('--comparison-value-count', String(this.columns.length));
		}
		const focused = this.focusedValue;
		this.focusedValue = null;
		const root = this.shadowRoot;
		if (!focused || !root || root.activeElement === focused) return;

		if (focused.isConnected) {
			focused.focus({ preventScroll: true });
			return;
		}
		const replacement = this.activeValueId && root.getElementById(this.activeValueId);
		if (replacement instanceof HTMLElement) {
			replacement.focus();
		} else {
			root.querySelector<HTMLElement>('.compare-table-scroll')?.focus({
				preventScroll: true
			});
		}
	}

	private trackValueFocus(event: FocusEvent): void {
		const target = event.target;
		if (target instanceof HTMLElement && target.classList.contains('exact-value')) {
			this.activeValueId = target.id;
		}
	}

	private navigateValues(event: KeyboardEvent): void {
		const trigger = event.target;
		if (
			!(trigger instanceof HTMLElement) ||
			!trigger.classList.contains('exact-value') ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey
		)
			return;

		const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
		if (!horizontal && event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;

		const cell = trigger.closest('td')!;
		const row = cell.parentElement as HTMLTableRowElement;
		const candidates = horizontal
			? Array.from(row.cells)
			: Array.from(cell.closest('table')!.rows, (other) => other.cells[cell.cellIndex]);
		const forward = horizontal
			? (event.key === 'ArrowRight') !== (getComputedStyle(trigger).direction === 'rtl')
			: event.key === 'ArrowDown';
		const current = candidates.indexOf(cell);
		const nextCells = forward
			? candidates.slice(current + 1)
			: candidates.slice(0, current).reverse();
		event.preventDefault();
		for (const next of nextCells) {
			const value = next?.querySelector<HTMLElement>('.exact-value');
			if (value) {
				value.focus();
				break;
			}
		}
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

	private renderCell(
		groupId: string,
		row: ComparisonMetricRow,
		column: ComparisonTableColumn,
		isEvaluationMethod: boolean
	) {
		const cell = row.cells[column.id];
		const mark = column.id.startsWith('model:') ? cell?.mark : undefined;
		const exactText = exactTextFor(cell);
		const isNote = cell?.kind === 'unavailable' || cell?.kind === 'note';
		const text = cell?.text || nothing;
		return html`<td
			class=${classMap({
				'cell-float': cell?.kind === 'number',
				'cell-note': isNote,
				best: Boolean(mark)
			})}
			aria-description=${ifDefined(mark)}>
			${exactText
				? this.renderExactValue(
						exactValueId(groupId, row.id, column.id),
						cell!.text,
						exactText
					)
				: isEvaluationMethod || isNote
					? html`<span class="cell-copy">${text}</span>`
					: text}
		</td>`;
	}

	private renderExactValue(id: string, text: string, exactText: string) {
		const descriptionId = `${id}-description`;
		return html`<ui-tooltip>
			<span
				class="exact-value"
				id=${id}
				tabindex=${this.activeValueId === id ? '0' : '-1'}
				aria-describedby=${descriptionId}
				data-tooltip-touch
				>${text}</span
			>
			<span slot="tooltip" role="tooltip" id=${descriptionId}>${exactText}</span>
		</ui-tooltip>`;
	}

	private renderRow(groupId: string, row: ComparisonMetricRow) {
		const isEvaluationMethod = row.id === 'evaluation-method';
		return html`<tr class=${isEvaluationMethod ? 'evaluation-method' : nothing}>
			<th scope="row" class="cell-label">${row.label}</th>
			${repeat(
				this.columns,
				(column) => column.id,
				(column) => this.renderCell(groupId, row, column, isEvaluationMethod)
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
				(row) => this.renderRow(group.id, row)
			)}
		</tbody>`;
	}

	override render() {
		if (!this.hasTable) return nothing;
		return html` <div
			class="table-region compare-table-scroll"
			role="region"
			tabindex="0"
			@focusin=${this.trackValueFocus}
			@keydown=${this.navigateValues}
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
