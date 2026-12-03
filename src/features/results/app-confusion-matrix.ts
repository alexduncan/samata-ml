import { LitElement, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { repeat } from 'lit/directives/repeat.js';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import { resultsStyles } from '../../styles/results.styles';
import { tableStyles } from '../../styles/table.styles';
import type { ModelColor } from '../../types/state';
import {
	focusResultTableMetric,
	moveResultTableMetric,
	renderResultMetric,
	type MetricTooltipContent
} from './result-metric-value';
import type { ConfusionMatrixView, ConfusionRowView } from './results-view-model';

/** Names and formatters for the numbered result's colour-coded matrix. */
export interface NumberedConfusionMatrixLabels {
	readonly model: { readonly num: string; readonly label: string; readonly color: ModelColor };
	readonly caption: (view: ConfusionMatrixView) => string;
	readonly actualClass: string;
	readonly predictedClass: string;
	readonly positive: (label: string) => string;
	readonly negative: (label: string) => string;
	/** True positive, false negative, false positive and true negative, in display order. */
	readonly outcomes: readonly [string, string, string, string];
	readonly prediction: (actual: string, predicted: string, correct: boolean) => string;
	readonly support: (formattedCount: string) => string;
	readonly count: (formattedCount: string, rawCount: number) => string;
	readonly undefinedShare: string;
	readonly noSupport: string;
	readonly unavailable: string;
	readonly countLegend: string;
	readonly shareLegend: string;
	readonly formatNumber: (value: number) => string;
	readonly formatShare: (value: number) => string;
	readonly exactValue: (
		name: string,
		value: number,
		unit: 'percent' | 'count'
	) => MetricTooltipContent | string;
}

/** Text supplied by the connected results view. */
export interface ConfusionMatrixLabels {
	/** Table caption naming the shown row count and the held-out scope. */
	readonly caption: (view: ConfusionMatrixView) => string;
	readonly trueClass: string;
	readonly predictedClass: string;
	readonly support: string;
	/** Label of the class filter shown for many classes. */
	readonly filter: string;
	/** Text of the option that restores the default row selection. */
	readonly defaultFilter: string;
	readonly filterStatus: (label: string | null) => string;
	readonly numbered?: NumberedConfusionMatrixLabels;
}

/** Empty labels: the parent supplies every string. */
export const DEFAULT_CONFUSION_MATRIX_LABELS: ConfusionMatrixLabels = {
	caption: () => '',
	trueClass: '',
	predictedClass: '',
	support: '',
	filter: '',
	defaultFilter: '',
	filterStatus: () => ''
};

/** Detail of `app-confusion-filter-change`. */
export interface ConfusionFilterChangeDetail {
	readonly classFilter: number | null;
}

function rgb(hex: string): number[] | undefined {
	const digits = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(hex.trim())?.[1];
	if (!digits) return undefined;
	const channels =
		digits.length === 3 ? [...digits].map((digit) => digit + digit) : digits.match(/../g)!;
	return channels.map((channel) => Number.parseInt(channel, 16));
}

function luminance(channels: readonly number[]) {
	const [red, green, blue] = channels.map((channel) => {
		const value = channel / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

function contrast(first: number, second: number) {
	return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/**
 * Pooled held-out confusion matrix in a native table. With more than twenty classes a labelled
 * filter chooses which true classes are shown.
 *
 * @fires app-confusion-filter-change - The learner chose a true class, or restored the default.
 */
@customElement('app-confusion-matrix')
export class AppConfusionMatrix extends LitElement {
	static override styles = [tableStyles, resultsStyles, modelSwatchStyles];

	/** Preformatted matrix, or null while there is nothing to show. */
	@property({ attribute: false }) accessor matrix: ConfusionMatrixView | null = null;
	/** Selected true-class index for many classes, or null for the default. */
	@property({ attribute: false }) accessor classFilter: number | null = null;
	/** Localised text. */
	@property({ attribute: false }) accessor labels: ConfusionMatrixLabels =
		DEFAULT_CONFUSION_MATRIX_LABELS;

	private handleFilter(event: Event): void {
		const value = (event.currentTarget as HTMLSelectElement).value;
		this.dispatchEvent(
			new CustomEvent<ConfusionFilterChangeDetail>('app-confusion-filter-change', {
				detail: { classFilter: value === '' ? null : Number(value) },
				bubbles: true,
				composed: true
			})
		);
	}

	override updated(): void {
		const evidence = this.matrix?.numbered;
		if (!evidence || evidence.kind === 'unavailable' || !this.labels.numbered) return;
		const values = this.renderRoot.querySelectorAll<HTMLElement>('.exact-value');
		const stops = [...values].filter((value) => value.tabIndex === 0);
		if (stops.length !== 1) {
			const current = [...values].find((value) => value.matches(':focus')) ?? values[0];
			for (const value of values) value.tabIndex = value === current ? 0 : -1;
		}
		const style = getComputedStyle(this);
		const white = rgb(style.getPropertyValue('--surface'));
		const teal = rgb(style.getPropertyValue('--teal-500'));
		const blue = rgb(style.getPropertyValue('--blue-600'));
		const black = rgb(style.getPropertyValue('--model-swatch-ink'));
		if (!white || !teal || !blue || !black) return;
		const whiteLuminance = luminance(white);
		const blackLuminance = luminance(black);
		for (const cell of this.renderRoot.querySelectorAll<HTMLTableCellElement>(
			'td[data-intensity], td.is-undefined'
		)) {
			const intensity = Number(cell.dataset.intensity);
			if (!Number.isFinite(intensity) || intensity < 0 || intensity > 1) {
				cell.style.removeProperty('background-color');
				cell.style.removeProperty('color');
				continue;
			}
			const [start, end] = intensity <= 0.5 ? [white, teal] : [teal, blue];
			const weight = intensity <= 0.5 ? intensity * 2 : (intensity - 0.5) * 2;
			const colour = start.map((value, channel) =>
				Math.round(value + (end[channel]! - value) * weight)
			);
			const light = luminance(colour);
			cell.style.backgroundColor = `rgb(${colour.join(', ')})`;
			cell.style.color =
				contrast(light, blackLuminance) >= contrast(light, whiteLuminance)
					? 'var(--model-swatch-ink)'
					: 'var(--surface)';
		}
	}

	private renderFilter(matrix: ConfusionMatrixView) {
		if (!matrix.filterable) return nothing;
		const selected = this.classFilter ?? matrix.selected;
		return html`
			<p>
				<label for="filter">${this.labels.filter}</label>
				<select id="filter" @change=${this.handleFilter}>
					<option value="" ?selected=${selected === null}>
						${this.labels.defaultFilter}
					</option>
					${repeat(
						matrix.options,
						(option) => option.index,
						(option) => html`
							<option value=${option.index} ?selected=${selected === option.index}>
								${option.label}
							</option>
						`
					)}
				</select>
			</p>
			<p class="visually-hidden" aria-live="polite">
				${this.labels.filterStatus(
					matrix.options.find((option) => option.index === selected)?.label ?? null
				)}
			</p>
		`;
	}

	private renderDefault(matrix: ConfusionMatrixView) {
		return html`
			${this.renderFilter(matrix)}
			<div class="table-region" role="region" tabindex="0" aria-labelledby="caption">
				<table class="table table-compact">
					<caption id="caption">
						${this.labels.caption(matrix)}
					</caption>
					<thead>
						<tr>
							<td colspan="2"></td>
							<th scope="colgroup" colspan=${matrix.columns.length}>
								${this.labels.predictedClass}
							</th>
						</tr>
						<tr>
							<th scope="col">${this.labels.trueClass}</th>
							<th scope="col" class="number">${this.labels.support}</th>
							${repeat(
								matrix.columns,
								(column) => column.index,
								(column) =>
									html`<th scope="col" class="number">${column.label}</th>`
							)}
						</tr>
					</thead>
					<tbody>
						${repeat(
							matrix.rows,
							(row) => row.index,
							(row) => html`
								<tr>
									<th scope="row">${row.label}</th>
									<td class="number">${row.support}</td>
									${row.cells.map(
										(cell) => html`
											<td class="number">
												${cell.correct
													? html`<strong>${cell.text}</strong>`
													: cell.text}
											</td>
										`
									)}
								</tr>
							`
						)}
					</tbody>
				</table>
			</div>
		`;
	}

	private moveMulticlassMetric(event: KeyboardEvent): void {
		const table = event.currentTarget;
		const trigger = event.target;
		if (
			!(table instanceof HTMLTableElement) ||
			!(trigger instanceof HTMLElement) ||
			!trigger.matches('.exact-value')
		)
			return;
		const cell = trigger.closest<HTMLTableCellElement>('[data-matrix-column]');
		const row = cell?.parentElement;
		if (!cell || !(row instanceof HTMLTableRowElement)) return;

		let next: HTMLElement | undefined;
		if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
			const rowValues = [...row.querySelectorAll<HTMLElement>('.exact-value')];
			const backwards =
				(event.key === 'ArrowLeft') !== (getComputedStyle(table).direction === 'rtl');
			next = rowValues[rowValues.indexOf(trigger) + (backwards ? -1 : 1)];
		} else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
			const nextRow =
				event.key === 'ArrowUp' ? row.previousElementSibling : row.nextElementSibling;
			const nextCell = nextRow?.querySelector(
				`[data-matrix-column="${cell.dataset.matrixColumn}"]`
			);
			const kind = trigger.classList.contains('confusion-count')
				? 'confusion-count'
				: 'confusion-value';
			next =
				nextCell?.querySelector<HTMLElement>(`.${kind}.exact-value`) ??
				nextCell?.querySelector<HTMLElement>('.exact-value') ??
				undefined;
		}
		if (next) {
			event.preventDefault();
			next.focus();
		}
	}

	private renderBinaryCell(
		row: ConfusionRowView,
		column: number,
		columnLabel: string,
		name: string,
		maxCount: number,
		first: boolean,
		labels: NumberedConfusionMatrixLabels
	) {
		const cell = row.cells[column]!;
		const id = `confusion-${row.index}-${column}`;
		return html`<td
			headers=${`actual-group actual-${row.index} predicted-group predicted-${column}`}
			data-intensity=${cell.count / maxCount}>
			<div class=${cell.correct ? 'confusion-cell not-confused' : 'confusion-cell'}>
				<span class="confusion-label" id=${`${id}-label`}>${name}</span>
				${renderResultMetric(
					id,
					cell.text,
					labels.exactValue(
						`${name}: ${labels.prediction(row.label, columnLabel, cell.correct)}`,
						cell.count,
						'count'
					),
					first ? 0 : -1,
					'confusion-value',
					`${id}-label`
				)}
			</div>
		</td>`;
	}

	private renderMulticlassCell(
		row: ConfusionRowView,
		column: ConfusionMatrixView['columns'][number],
		labels: NumberedConfusionMatrixLabels
	) {
		const cell = row.cells[column.index]!;
		const share = row.supportCount ? cell.count / row.supportCount : undefined;
		const id = `confusion-${row.index}-${column.index}`;
		const name = labels.prediction(row.label, column.label, cell.correct);
		return html`<td
			headers=${`actual-group actual-${row.index} predicted-group predicted-${column.index}`}
			data-matrix-column=${column.index}
			data-intensity=${ifDefined(share)}
			class=${share === undefined ? 'is-undefined' : ''}>
			<div class=${cell.correct ? 'confusion-cell not-confused' : 'confusion-cell'}>
				<span class="visually-hidden" id=${`${id}-label`}>${name}</span>
				${share === undefined
					? html`<span class="confusion-value">${labels.undefinedShare}</span>
							<span class="visually-hidden">${labels.noSupport}</span>`
					: renderResultMetric(
							id,
							labels.formatShare(share),
							labels.exactValue(name, share, 'percent'),
							-1,
							'confusion-value',
							`${id}-label`
						)}
				${renderResultMetric(
					`${id}-count`,
					labels.count(cell.text, cell.count),
					labels.exactValue(name, cell.count, 'count'),
					-1,
					'confusion-count',
					`${id}-label`
				)}
			</div>
		</td>`;
	}

	private renderNumbered(matrix: ConfusionMatrixView, labels: NumberedConfusionMatrixLabels) {
		const evidence = matrix.numbered;
		if (!evidence || evidence.kind === 'unavailable') return html`<p>${labels.unavailable}</p>`;
		const binary = evidence.kind === 'binary';
		const columns = binary
			? [
					matrix.columns[evidence.positiveClassIndex]!,
					matrix.columns[1 - evidence.positiveClassIndex]!
				]
			: matrix.columns;
		const rows = binary
			? [
					matrix.rows[evidence.positiveClassIndex]!,
					matrix.rows[1 - evidence.positiveClassIndex]!
				]
			: matrix.rows;
		const label = (item: { index: number; label: string }) =>
			binary
				? (item.index === evidence.positiveClassIndex ? labels.positive : labels.negative)(
						item.label
					)
				: item.label;
		const legend = binary
			? [0, evidence.maxCount / 2, evidence.maxCount].map(labels.formatNumber)
			: [0, 0.5, 1].map(labels.formatShare);
		return html` <figure class="comparison-summary-chart results-chart confusion-figure">
			<figcaption class="caption-title" id="confusion-caption">
				<span class=${`swatch swatch-${labels.model.color}`}>${labels.model.num}</span>
				<span class="step-model-name">${labels.model.label}</span>
				<span>${labels.caption(matrix)}</span>
			</figcaption>
			${this.renderFilter(matrix)}
			<div
				class="table-region"
				role="region"
				tabindex="0"
				aria-labelledby="confusion-caption">
				<div class="confusion-layout">
					<table
						class=${binary
							? 'confusion-matrix'
							: 'confusion-matrix confusion-matrix--multiclass'}
						aria-labelledby="confusion-caption"
						@focusin=${focusResultTableMetric}
						@keydown=${binary ? moveResultTableMetric : this.moveMulticlassMetric}>
						<colgroup>
							<col class="actual-columns" span="2" />
						</colgroup>
						<colgroup>
							<col class="predicted-columns" span=${columns.length} />
						</colgroup>
						<thead>
							<tr>
								<td rowspan="2" colspan="2"></td>
								<th id="predicted-group" scope="colgroup" colspan=${columns.length}>
									<span>${labels.predictedClass}</span>
								</th>
							</tr>
							<tr>
								${repeat(
									columns,
									(column) => column.index,
									(column) => html`
										<th id=${`predicted-${column.index}`} scope="col">
											<span>${label(column)}</span>
										</th>
									`
								)}
							</tr>
						</thead>
						<tbody>
							${repeat(
								rows,
								(row) => row.index,
								(row, index) =>
									html`<tr>
										${index === 0
											? html`<th
													id="actual-group"
													scope="rowgroup"
													rowspan=${rows.length}>
													<span>${labels.actualClass}</span>
												</th>`
											: nothing}
										<th
											id=${`actual-${row.index}`}
											scope="row"
											data-matrix-column="support">
											<span>${label(row)}</span>
											${binary
												? nothing
												: renderResultMetric(
														`confusion-support-${row.index}`,
														labels.support(row.support),
														labels.exactValue(
															`${row.label} ${this.labels.support}`,
															row.supportCount!,
															'count'
														),
														index === 0 ? 0 : -1,
														'confusion-support'
													)}
										</th>
										${repeat(
											columns,
											(column) => column.index,
											(column, columnIndex) =>
												binary
													? this.renderBinaryCell(
															row,
															column.index,
															column.label,
															labels.outcomes[
																index * 2 + columnIndex
															]!,
															evidence.maxCount,
															index === 0 && columnIndex === 0,
															labels
														)
													: this.renderMulticlassCell(row, column, labels)
										)}
									</tr>`
							)}
						</tbody>
					</table>
					<aside
						class="confusion-matrix-legend"
						aria-label=${binary ? labels.countLegend : labels.shareLegend}>
						<div class="gradient" aria-hidden="true"></div>
						<div class="legend">
							${legend.map((tick) => html`<span>${tick}</span>`)}
						</div>
					</aside>
				</div>
			</div>
		</figure>`;
	}

	override render() {
		const matrix = this.matrix;
		if (!matrix) return nothing;
		return matrix.numbered && this.labels.numbered
			? this.renderNumbered(matrix, this.labels.numbered)
			: this.renderDefault(matrix);
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-confusion-matrix': AppConfusionMatrix;
	}
}
