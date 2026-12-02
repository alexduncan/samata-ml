import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, within } from 'storybook/test';
import type {
	AppComparisonMetricTable,
	ComparisonMetricCell,
	ComparisonMetricRow,
	ComparisonMetricTableData,
	ComparisonTableColumn,
	ComparisonTableGroup
} from './app-comparison-metric-table';
import './app-comparison-metric-table';

interface Args extends ComparisonMetricTableData {
	details?: readonly ComparisonTableGroup[];
	dir?: 'ltr' | 'rtl';
	narrow?: boolean;
}

const columns: readonly ComparisonTableColumn[] = [
	{
		id: 'model:1',
		label: 'Logistic Regression',
		featureCountLabel: '8 features',
		swatch: { num: 1, color: 'blue' }
	},
	{
		id: 'model:2',
		label: 'Logistic Regression',
		featureCountLabel: '6 features',
		swatch: { num: 2, color: 'purple' }
	}
];

function value(text: string, exactText = text, mark?: string): ComparisonMetricCell {
	return { text, exactText, kind: 'number', mark };
}

function row(
	id: string,
	label: string,
	cells: readonly ComparisonMetricCell[]
): ComparisonMetricRow {
	return {
		id,
		label,
		cells: Object.fromEntries(
			columns.map((column, index) => {
				const cell = cells[index]!;
				return [
					column.id,
					cell.exactText ? { ...cell, exactText: `${label}: ${cell.exactText}` } : cell
				];
			})
		)
	};
}

const crossValidation: ComparisonMetricCell = { text: 'Cross-Validation', kind: 'text' };
const oneShot: ComparisonMetricCell = { text: 'One-Shot', kind: 'text' };
const unavailable: ComparisonMetricCell = { text: 'No probability estimates', kind: 'unavailable' };
const summaryRows = [
	row(
		'evaluation-method',
		'Evaluation method',
		columns.map(() => crossValidation)
	),
	row('balanced', 'Balanced accuracy', [
		value('89%', '89.1234%', 'Highest comparable value'),
		value('76%', '75.9876%')
	]),
	row('f1', 'Macro-F1', [value('82%', '82.1%'), value('82%', '82.3%')])
];
const summary = { id: 'summary', heading: null, rows: summaryRows };
const details = [
	{
		id: 'probability',
		heading: 'Probability Quality',
		rows: [row('ece', 'Expected calibration error', [value('0%'), unavailable])]
	},
	{
		id: 'stability',
		heading: 'Generalisation & Stability',
		rows: [
			row('gap', 'Train–test gap', [
				value('2 pp', '2.123 percentage points'),
				value('5 pp', '5.321 percentage points')
			])
		]
	}
];
const alignedArgs: Args = {
	columns,
	groups: [summary],
	caption: 'Overview of comparison measures',
	rowHeading: 'Measure'
};

const meta = {
	title: 'Results/Comparison metric table',
	component: 'app-comparison-metric-table',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do supply localised column labels and complete rows. Keep this table mounted when showing or hiding additional rows. Do not rank incomplete, mixed or tied observations.'
			}
		}
	},
	render: (args: Args) => {
		const wrapper = document.createElement('div');
		wrapper.dir = args.dir ?? 'ltr';
		if (args.narrow) wrapper.style.maxInlineSize = '16rem';
		const element = document.createElement('app-comparison-metric-table');
		element.id = 'story-comparison-table';
		element.columns = args.columns;
		element.groups = args.groups;
		element.caption = args.caption;
		element.rowHeading = args.rowHeading;
		const detailGroups = args.details;
		if (detailGroups?.length) {
			const button = document.createElement('button');
			button.type = 'button';
			button.textContent = 'Show Details for Overview';
			button.setAttribute('aria-controls', element.id);
			button.setAttribute('aria-expanded', 'false');
			button.addEventListener('click', () => {
				const isExpanded = button.getAttribute('aria-expanded') === 'true';
				button.setAttribute('aria-expanded', String(!isExpanded));
				button.textContent = isExpanded
					? 'Show Details for Overview'
					: 'Hide Details for Overview';
				element.groups = isExpanded ? args.groups : [...args.groups, ...detailGroups];
			});
			wrapper.append(button);
		}
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<Args>;

async function renderedTable(canvasElement: HTMLElement) {
	const element = canvasElement.querySelector<AppComparisonMetricTable>(
		'app-comparison-metric-table'
	)!;
	await element.updateComplete;
	return element.shadowRoot!;
}

/** Aligned model columns, one highlighted value and a displayed tie. */
export const AlignedOverview: Story = {
	name: 'MCR-C06/C07 Aligned Overview and exact values',
	// Green-600 on the reference backgrounds remains in the V1 advisory checks.
	parameters: { a11y: { test: __SAMATA_STORYBOOK_A11Y_TEST__ } },
	args: { ...alignedArgs, details, narrow: true },
	play: async ({ canvasElement }) => {
		const root = await renderedTable(canvasElement);
		const table = root.querySelector('table')!;
		const region = root.querySelector<HTMLElement>('[role="region"]')!;
		const caption = table.caption;
		const firstRows = Array.from(table.tBodies[0]!.rows);
		const headers = Array.from(table.tHead!.rows[0]!.cells);
		await expect(region).toHaveAccessibleName(alignedArgs.caption);
		await expect(headers[0]).toHaveAccessibleName('Measure');
		await expect(headers[0]!.querySelector('span')).toHaveClass('visually-hidden');
		await expect(headers[1]).toHaveAccessibleName(/1 Logistic Regression/);
		await expect(headers[2]).toHaveAccessibleName(/2 Logistic Regression/);
		await expect(headers).toHaveLength(3);
		await expect(firstRows).toHaveLength(3);
		await expect(table.querySelectorAll('td.best')).toHaveLength(1);
		const winner = firstRows[1]!.querySelector<HTMLElement>('td.best')!;
		const trigger = winner.querySelector('.exact-value');
		await expect(trigger).toHaveTextContent(/^89%$/);
		await expect(winner).toHaveAccessibleDescription('Highest comparable value');
		await expect(winner).not.toHaveAttribute('title');
		await expect(trigger).toHaveAccessibleDescription('Balanced accuracy: 89.1234%');
		await expect(getComputedStyle(winner).color).toBe('rgb(22, 163, 74)');
		await expect(getComputedStyle(winner).fontWeight).toBe('500');
		await expect(firstRows[2]!.querySelector('td.best')).toBeNull();
		await expect(root.querySelector('.exact-values-toggle')).toBeNull();
		await expect(root.querySelectorAll('.exact-value[tabindex="0"]')).toHaveLength(1);
		await expect(getComputedStyle(headers[1]!.querySelector('.name')!).fontWeight).toBe('600');
		await expect(getComputedStyle(headers[1]!.querySelector('.name')!).textAlign).toBe('start');
		await expect(getComputedStyle(headers[1]!).padding).toBe('8px 12px');
		await expect(getComputedStyle(headers[1]!.querySelector('.name')!).textOverflow).toBe(
			'ellipsis'
		);
		await expect(getComputedStyle(headers[1]!.querySelector('.cell-model-grid')!).margin).toBe(
			'4px 8px'
		);
		await expect(getComputedStyle(firstRows[2]!.cells[0]!).borderBlockEndWidth).toBe('0px');
		await expect(getComputedStyle(winner).borderBlockEndWidth).toBe('1px');
		const button = within(canvasElement).getByRole('button', {
			name: 'Show Details for Overview'
		});
		await userEvent.click(button);
		await expect(button).toHaveAttribute('aria-expanded', 'true');
		await expect(root.querySelector('table')).toBe(table);
		await expect(root.querySelectorAll('[scope="rowgroup"]')).toHaveLength(2);
		await expect(root.querySelector('[scope="rowgroup"]')).toHaveTextContent(
			'Probability Quality'
		);
		await expect(region).toHaveAttribute('tabindex', '0');
		region.focus({ preventScroll: true });
		await expect(root.activeElement).toBe(region);
		region.scrollLeft = 32;
		const scrollPosition = region.scrollLeft;
		await expect(scrollPosition).toBeGreaterThan(0);
		button.focus({ preventScroll: true });
		await userEvent.keyboard('{Enter}');
		await expect(button).toHaveAttribute('aria-expanded', 'false');
		await expect(root.querySelectorAll('[scope="rowgroup"]')).toHaveLength(0);
		await expect(root.querySelector('table')).toBe(table);
		await expect(root.querySelector('[role="region"]')).toBe(region);
		await expect(table.caption).toBe(caption);
		await expect(
			headers.every((header, index) => table.tHead!.rows[0]!.cells[index] === header)
		).toBe(true);
		await expect(firstRows.every((row, index) => table.tBodies[0]!.rows[index] === row)).toBe(
			true
		);
		await expect(region.scrollLeft).toBe(scrollPosition);
	}
};

/** Descriptive mixed values retain zero and an unavailable reason without ranking. */
export const MixedAndUnavailable: Story = {
	name: 'MCR-C10 Mixed and unavailable',
	args: {
		...alignedArgs,
		groups: [
			{
				id: 'mixed',
				heading: null,
				rows: [
					row('evaluation-method', 'Evaluation method', [oneShot, crossValidation]),
					row('balanced', 'Balanced accuracy', [value('72%'), value('87%')]),
					row('ece', 'Expected calibration error', [value('0%'), unavailable])
				]
			}
		]
	},
	play: async ({ canvasElement }) => {
		const root = await renderedTable(canvasElement);
		const rows = root.querySelectorAll('tbody tr');
		await expect(rows[0]).toHaveTextContent('One-Shot Cross-Validation');
		await expect(
			Array.from(rows[1]!.querySelectorAll('.exact-value'), (el) => el.textContent)
		).toEqual(['72%', '87%']);
		const zero = rows[2]!.querySelector('.exact-value');
		await expect(zero).toHaveTextContent(/^0%$/);
		await expect(rows[2]!.querySelector('.cell-note')).toHaveTextContent(
			'No probability estimates'
		);
		await expect(zero).toHaveAccessibleDescription('Expected calibration error: 0%');
		await expect(rows[2]!.querySelector('.cell-note ui-tooltip')).toBeNull();
		await expect(root.querySelector('.best')).toBeNull();
	}
};

/** Long labels, intrinsic horizontal overflow and right-to-left reading order. */
export const NarrowAndRTL: Story = {
	name: 'MCR-C16 Narrow, long labels and RTL',
	args: {
		...alignedArgs,
		dir: 'rtl',
		narrow: true,
		columns: columns.map((column) => ({
			...column,
			label: `${column.label} with an intentionally long descriptive name`
		})),
		groups: [
			{
				...summary,
				rows: summaryRows.map((entry) => ({
					...entry,
					label: `${entry.label} across a held-out evaluation with an intentionally long label`,
					cells: Object.fromEntries(
						Object.entries(entry.cells).map(([id, cell]) => [
							id,
							{
								...cell,
								text:
									entry.id === 'evaluation-method'
										? `${cell.text} followed by a long description of the held-out evaluation`
										: cell.text,
								mark: undefined
							}
						])
					)
				}))
			},
			{
				...details[0]!,
				rows: [
					row('ece', 'Expected calibration error', [
						value('0%'),
						{
							...unavailable,
							text: 'No probability estimates for this held-out evaluation'
						}
					])
				]
			},
			details[1]!
		]
	},
	play: async ({ canvasElement }) => {
		const root = await renderedTable(canvasElement);
		const region = root.querySelector<HTMLElement>('[role="region"]')!;
		const rowHeader = root.querySelector<HTMLElement>('th[scope="row"]')!;
		const measure = root.querySelector<HTMLElement>('th[scope="col"]')!;
		const header = measure.nextElementSibling!;
		const note = root.querySelector<HTMLElement>('td.cell-note')!;
		const name = header.querySelector('.name')!;
		const featureCount = header.querySelector('.chiclet')!;
		region.focus();
		await expect(root.activeElement).toBe(region);
		await expect(getComputedStyle(region).direction).toBe('rtl');
		await expect(region.scrollWidth).toBeGreaterThan(region.clientWidth);
		await expect(canvasElement.scrollWidth).toBe(canvasElement.clientWidth);
		await expect(getComputedStyle(rowHeader).maxInlineSize).toBe('320px');
		await expect(getComputedStyle(header).maxInlineSize).toBe('240px');
		await expect(getComputedStyle(header).textAlign).toBe('center');
		await expect(getComputedStyle(name).position).toBe('absolute');
		await expect(getComputedStyle(featureCount).position).toBe('absolute');
		await expect(header).toHaveAccessibleName(/1 Logistic Regression.*8 features/);
		await expect(rowHeader.getBoundingClientRect().width).toBeLessThanOrEqual(320);
		await expect(header.getBoundingClientRect().width).toBeLessThanOrEqual(240);
		await expect(getComputedStyle(note).textAlign).toBe('center');
		const methodText = root.querySelector('.evaluation-method td .cell-copy')!;
		const noteText = note.querySelector('.cell-copy')!;
		for (const text of [methodText, noteText]) {
			await expect(getComputedStyle(text).getPropertyValue('-webkit-line-clamp')).toBe('2');
			await expect(getComputedStyle(text).overflow).toBe('hidden');
			await expect(text).toHaveTextContent('held-out evaluation');
		}
		await expect(measure.getBoundingClientRect().right).toBeGreaterThan(
			header.getBoundingClientRect().right
		);
		await expect(rowHeader).toHaveAccessibleName(/^Evaluation method/);
	}
};

/** A host owns the empty state when no comparison rows are available. */
export const Empty: Story = { args: { ...alignedArgs, groups: [] } };

/** Fixed table layout fills its region up to the two independent column caps. */
export const FillAndCap: Story = {
	name: 'MCR-C06 Intermediate and wide column widths',
	args: { ...MixedAndUnavailable.args },
	play: async ({ canvasElement }) => {
		const root = await renderedTable(canvasElement);
		const table = root.querySelector('table')!;
		const region = root.querySelector<HTMLElement>('[role="region"]')!;
		const wrapper = canvasElement.firstElementChild as HTMLElement;
		const headers = table.tHead!.rows[0]!.cells;
		wrapper.style.inlineSize = '36rem';
		await expect(table.getBoundingClientRect().width).toBeCloseTo(region.clientWidth, 0);
		await expect(headers[1]!.getBoundingClientRect().width).toBeCloseTo(
			headers[2]!.getBoundingClientRect().width,
			0
		);
		wrapper.style.inlineSize = '60rem';
		await expect(table.getBoundingClientRect().width).toBeCloseTo(800, 0);
		await expect(headers[0]!.getBoundingClientRect().width).toBeCloseTo(320, 0);
		await expect(headers[1]!.getBoundingClientRect().width).toBeCloseTo(240, 0);
		await expect(headers[2]!.getBoundingClientRect().width).toBeCloseTo(240, 0);
		wrapper.style.removeProperty('inline-size');
	}
};

/** Supporting evidence can be tabulated without model columns. */
export const NonModelEvidence: Story = {
	name: 'MCR-C08 Supporting evidence table',
	args: {
		columns: [
			{ id: 'count', label: 'Count' },
			{ id: 'share', label: 'Share' }
		],
		groups: [
			{
				id: 'outcomes',
				heading: null,
				rows: [
					{
						id: 'agreed',
						label: 'Both correct',
						cells: {
							count: value('85', 'Both correct: 85 rows'),
							share: value('85%', 'Both correct: 85%')
						}
					}
				]
			}
		],
		caption: 'Instance Agreement outcomes',
		rowHeading: 'Outcome'
	},
	play: async ({ canvasElement }) => {
		const root = await renderedTable(canvasElement);
		const table = root.querySelector('table')!;
		await expect(table.tHead?.rows[0]?.cells[1]).toHaveAccessibleName('Count');
		await expect(table.tHead?.rows[0]?.cells[2]).toHaveAccessibleName('Share');
		await expect(table.tBodies[0]?.rows[0]?.cells[0]).toHaveTextContent('Both correct');
		await expect(
			Array.from(table.querySelectorAll('.exact-value'), (el) => el.textContent)
		).toEqual(['85', '85%']);
	}
};
