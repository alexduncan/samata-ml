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
	readonly shortPercentagePoints: string;
	readonly percentagePoints: (value: string, count: number) => string;
	readonly rowUnit: (value: string, count: number) => string;
}

/** Formats result observations for compact display and exact inspection. */
export function createResultNumberFormatter(format: NumberFormatter, labels: ResultNumberLabels) {
	const rounded = createResultsFormatters(format);
	const fullPrecision = { maximumSignificantDigits: 21 };

	function numeric(
		value: number | null | undefined,
		unit: MetricUnit,
		reason = labels.notApplicable
	): { text: string; kind: 'unavailable' } | { text: string; kind: 'number'; exactText: string } {
		if (value == null || !Number.isFinite(value)) return { text: reason, kind: 'unavailable' };
		const text = rounded[unit === 'rank' ? 'count' : unit](value);
		switch (unit) {
			case 'points':
			case 'signedPoints': {
				const points = value * 100;
				const exact = format.number(points, {
					...fullPrecision,
					signDisplay: unit === 'signedPoints' ? 'exceptZero' : 'auto'
				});
				return {
					text: `${text} ${labels.shortPercentagePoints}`,
					kind: 'number',
					exactText: labels.percentagePoints(exact, Math.abs(points))
				};
			}
			case 'percent':
				return {
					text,
					kind: 'number',
					exactText: format.number(value, { ...fullPrecision, style: 'percent' })
				};
			case 'seconds':
				return {
					text,
					kind: 'number',
					exactText: format.number(value / 1_000, {
						...fullPrecision,
						style: 'unit',
						unit: 'second',
						unitDisplay: 'long'
					})
				};
			case 'count':
				return {
					text,
					kind: 'number',
					exactText: labels.rowUnit(format.number(value, fullPrecision), value)
				};
			case 'rank':
			case 'decimal':
				return {
					text,
					kind: 'number',
					exactText: `${format.number(value, fullPrecision)} ${labels.noUnits}`
				};
		}
	}

	return numeric;
}

/** Renders a single exact-value trigger, optionally within a table's roving focus group. */
export function renderResultMetric(
	id: string,
	display: string,
	description: string,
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
		<span slot="tooltip" id=${tooltipId} role="tooltip">${description}</span>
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
