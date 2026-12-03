import { html } from 'lit';
import { createResultsFormatters, type NumberFormatter } from './results-view-model';
import '../../components/ui-tooltip';

/** Display units supported by the results tables. */
export type MetricUnit =
	| 'percent'
	| 'decimal'
	| 'count'
	| 'rank'
	| 'seconds'
	| 'points'
	| 'signedPoints';

/** Translated unit labels for compact and exact result numbers. */
export interface ResultNumberLabels {
	readonly notApplicable: string;
	readonly noUnits: string;
	readonly percentUnit: string;
	readonly shortPercentagePoints: string;
	readonly percentagePoints: (count: number) => string;
	readonly rowUnit: (count: number) => string;
	readonly secondUnit: (count: number) => string;
}

/** A full-precision display value and its localised unit label. */
export interface ExactMetricNumber {
	readonly value: string;
	readonly units: string;
}

/** The three text fields for an exact metric description. */
export interface MetricTooltipContent extends ExactMetricNumber {
	readonly name: string;
}

/** Formats result observations for compact display and exact inspection. */
export function createResultNumberFormatter(
	format: NumberFormatter,
	labels: ResultNumberLabels,
	locale: string
) {
	const rounded = createResultsFormatters(format);
	const fullPrecision = { maximumSignificantDigits: 21 };
	const exactPercentage = new Intl.NumberFormat(locale, { ...fullPrecision, style: 'percent' });

	function numeric(
		value: number | null | undefined,
		unit: MetricUnit,
		reason = labels.notApplicable
	):
		| { text: string; kind: 'unavailable' }
		| { text: string; kind: 'number'; exact: ExactMetricNumber } {
		if (value == null || !Number.isFinite(value)) return { text: reason, kind: 'unavailable' };
		const text = rounded[unit === 'rank' ? 'count' : unit](value);
		let exactValue = value;
		let units = labels.noUnits;
		let display = text;
		let signDisplay: Intl.NumberFormatOptions['signDisplay'] = 'auto';
		switch (unit) {
			case 'points':
			case 'signedPoints':
				exactValue = value * 100;
				units = labels.percentagePoints(Math.abs(exactValue));
				display = `${text} ${labels.shortPercentagePoints}`;
				signDisplay = unit === 'signedPoints' ? 'exceptZero' : 'auto';
				break;
			case 'percent':
				return {
					kind: 'number',
					text,
					exact: {
						value: exactPercentage
							.formatToParts(value)
							.filter(({ type }) => type !== 'percentSign')
							.map(({ value }) => value)
							.join('')
							.trim(),
						units: labels.percentUnit
					}
				};
			case 'seconds':
				exactValue = value / 1_000;
				units = labels.secondUnit(Math.abs(exactValue));
				break;
			case 'count':
				units = labels.rowUnit(value);
				break;
		}
		return {
			kind: 'number',
			text: display,
			exact: { value: format.number(exactValue, { ...fullPrecision, signDisplay }), units }
		};
	}

	return numeric;
}

/** Renders the slotted description that a metric's trigger references. */
function renderMetricTooltipSurface(id: string, content: MetricTooltipContent | string) {
	if (typeof content === 'string') {
		return html`<span class="tooltip-surface" slot="tooltip" role="tooltip" id=${id}
			>${content}</span
		>`;
	}
	return html`<span class="tooltip-surface" slot="tooltip" role="tooltip" id=${id}>
		<span class="metric-name">${content.name}</span>
		<span class="metric-value">${content.value}</span>
		<span class="metric-units">${content.units}</span>
	</span>`;
}

/** Renders a single exact-value trigger, optionally within a table's roving focus group. */
export function renderResultMetric(
	id: string,
	display: string,
	description: MetricTooltipContent | string,
	tabIndex = 0,
	className = '',
	labelId = ''
) {
	const tooltipId = `${id}-description`;
	return html`<ui-tooltip>
		<span
			class=${`exact-value ${className}`}
			id=${id}
			tabindex=${tabIndex}
			aria-describedby=${labelId ? `${labelId} ${tooltipId}` : tooltipId}
			data-tooltip-touch
			>${display}</span
		>
		${renderMetricTooltipSurface(tooltipId, description)}
	</ui-tooltip>`;
}

/** Updates the active exact-value trigger when a result table receives keyboard or pointer focus. */
export function focusResultTableMetric(event: FocusEvent) {
	const table = event.currentTarget;
	const trigger = event.target;
	if (
		!(table instanceof HTMLElement) ||
		!(trigger instanceof HTMLElement) ||
		!trigger.matches('.exact-value')
	)
		return;
	for (const item of table.querySelectorAll<HTMLElement>('.exact-value[tabindex="0"]'))
		item.tabIndex = -1;
	trigger.tabIndex = 0;
}

/** Moves within a native result table without adding every numeric cell to the Tab order. */
export function moveResultTableMetric(event: KeyboardEvent) {
	const table = event.currentTarget;
	const trigger = event.target;
	if (
		!(table instanceof HTMLElement) ||
		!(trigger instanceof HTMLElement) ||
		!trigger.matches('.exact-value')
	)
		return;
	const cell = trigger.closest<HTMLTableCellElement>('td');
	const row = cell?.parentElement;
	if (!cell || !(row instanceof HTMLTableRowElement)) return;
	const inline = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
	const block = event.key === 'ArrowUp' || event.key === 'ArrowDown';
	if (!inline && !block) return;
	const backwards = inline
		? (event.key === 'ArrowLeft') !== (getComputedStyle(table).direction === 'rtl')
		: event.key === 'ArrowUp';
	const dataCells = (row: HTMLTableRowElement) => Array.from(row.querySelectorAll(':scope > td'));
	const cells = dataCells(row);
	const column = cells.indexOf(cell);
	const rows = Array.from(table.querySelectorAll('tr'));
	const position = inline ? column : rows.indexOf(row);
	const limit = inline ? cells.length : rows.length;
	const step = backwards ? -1 : 1;
	for (let i = position + step; i >= 0 && i < limit; i += step) {
		const target = inline ? cells[i] : dataCells(rows[i]!)[column];
		const next = target?.querySelector<HTMLElement>('.exact-value');
		if (!next) continue;
		event.preventDefault();
		next.focus();
		return;
	}
}
