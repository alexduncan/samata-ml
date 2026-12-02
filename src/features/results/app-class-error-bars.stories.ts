import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect } from 'storybook/test';
import type { ClassErrorRowView } from './app-class-error-bars';
import './app-class-error-bars';
import type { ComparisonMetricTableData } from './app-comparison-metric-table';

interface Args {
	rows: ClassErrorRowView[];
	dir?: 'ltr' | 'rtl';
	directTable?: boolean;
}
const rows: ClassErrorRowView[] = [
	{
		classIndex: 0,
		label: 'Adélie',
		models: [
			{
				num: 1,
				label: 'Logistic Regression',
				modelColor: 'amber',
				errorRate: 0.1,
				errorCount: 1,
				support: 10
			},
			{
				num: 2,
				label: 'Logistic Regression',
				modelColor: 'sky',
				errorRate: 0,
				errorCount: 0,
				support: 12
			}
		]
	},
	{
		classIndex: 1,
		label: 'Gentoo',
		models: [
			{
				num: 1,
				label: 'Logistic Regression',
				modelColor: 'amber',
				errorRate: 0.15,
				errorCount: 3,
				support: 20
			},
			{
				num: 2,
				label: 'Logistic Regression',
				modelColor: 'sky',
				errorRate: null,
				errorCount: null,
				support: null
			}
		]
	}
];
const percent = new Intl.NumberFormat('en-GB', { style: 'percent' });

function classErrorTable(data: readonly ClassErrorRowView[]): ComparisonMetricTableData {
	const unavailable = { kind: 'unavailable', text: 'No held-out rows' } as const;
	return {
		caption: 'Class errors by model',
		rowHeading: 'Actual class',
		columns: data[0]!.models.map((model) => ({
			id: `model:${model.num}`,
			label: model.label,
			swatch: { num: model.num, color: model.modelColor }
		})),
		groups: [
			{
				id: 'rates',
				heading: 'Error rates',
				rows: data.map((row) => ({
					id: String(row.classIndex),
					label: row.label,
					cells: Object.fromEntries(
						row.models.map((model) => [
							`model:${model.num}`,
							model.errorRate === null
								? unavailable
								: { kind: 'number', text: percent.format(model.errorRate) }
						])
					)
				}))
			},
			{
				id: 'counts',
				heading: 'Error counts',
				rows: data.map((row) => ({
					id: String(row.classIndex),
					label: row.label,
					cells: Object.fromEntries(
						row.models.map((model) => [
							`model:${model.num}`,
							model.errorCount === null || model.support === null
								? unavailable
								: {
										kind: 'number',
										text: `${model.errorCount} of ${model.support}`
									}
						])
					)
				}))
			}
		]
	};
}
const meta = {
	title: 'Results/Class error bars',
	component: 'app-class-error-bars',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do compare class errors with their data table. Do not rely on colour alone.'
			}
		}
	},
	render: (args: Args) => {
		const wrapper = document.createElement('div');
		wrapper.dir = args.dir ?? 'ltr';
		const element = document.createElement('app-class-error-bars');
		element.rows = args.rows;
		element.caption = { title: 'Class errors', takeaway: 'Errors differ by class.' };
		element.labels = {
			class: 'Class',
			model: 'Model',
			errorRate: 'Error rate',
			unavailable: 'Unavailable',
			showData: 'Show data table',
			xAxis: 'Error rate (%, lower is better)',
			yAxis: 'Class and model',
			errorCountHeading: 'Errors',
			errorCountCell: (errors, total) => `${errors} of ${total}`,
			legendLabel: 'Models',
			description: () => 'Class error rates and counts.'
		};
		element.formatPercent = percent.format;
		element.comparisonTable = args.directTable ? classErrorTable(args.rows) : null;
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;
/** Per-class comparison with the built-in disclosure. */
export const Comparison: Story = {
	args: { rows },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-class-error-bars')!;
		await element.updateComplete;
		expect(element.comparisonTable).toBeNull();
		expect(element.shadowRoot!.querySelector('details summary')).toHaveTextContent(
			'Show data table'
		);
	}
};
/** Longer labels. */ export const LongLabel: Story = {
	args: { rows: [{ ...rows[0]!, label: 'A long class label for a rare observation' }, rows[1]!] }
};
/** Right-to-left layout. */ export const RTL: Story = { args: { rows, dir: 'rtl' } };

/** Class rates and counts keep support and missing values distinct. */
export const DirectData: Story = {
	name: 'MCR-C04 Class errors with direct data',
	args: { rows, directTable: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-class-error-bars')!;
		await element.whenSettled();
		const shadow = element.shadowRoot!;
		const table = shadow.querySelector('app-comparison-metric-table')!;
		await table.updateComplete;
		expect(shadow.querySelector('details')).toBeNull();
		expect(shadow.querySelector('.chart svg[role="img"]')).toHaveTextContent('0%');
		const details = table.shadowRoot!;
		const classes = details.querySelectorAll('tbody:first-of-type th[scope="row"]');
		expect(Array.from(classes, ({ textContent }) => textContent!.trim())).toEqual([
			'Adélie',
			'Gentoo'
		]);
		const counts = details.querySelectorAll<HTMLTableRowElement>('tbody:last-of-type tr');
		expect(counts[1]!.cells[1]).toHaveTextContent('1 of 10');
		expect(counts[1]!.cells[2]).toHaveTextContent('0 of 12');
		expect(counts[2]!.cells[2]).toHaveTextContent('No held-out rows');
	}
};
