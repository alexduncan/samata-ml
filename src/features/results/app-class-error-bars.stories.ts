import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect } from 'storybook/test';
import type { ClassErrorRowView } from './app-class-error-bars';
import './app-class-error-bars';

interface Args {
	rows: ClassErrorRowView[];
	dir?: 'ltr' | 'rtl';
	summary?: boolean;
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
			yAxis: args.summary ? 'Actual class' : 'Class and model',
			errorCountHeading: 'Errors',
			errorCountCell: (errors, total) => `${errors} of ${total}`,
			legendLabel: 'Models',
			description: () => 'Class error rates and counts.'
		};
		element.formatPercent = percent.format;
		element.presentation = args.summary ? 'comparison-summary' : 'default';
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
		expect(element.presentation).toBe('default');
		expect(element.shadowRoot!.querySelector('details summary')).toHaveTextContent(
			'Show data table'
		);
		expect(element.shadowRoot!.querySelectorAll('.chart-legend svg')).toHaveLength(2);
	}
};
/** Longer labels. */ export const LongLabel: Story = {
	args: { rows: [{ ...rows[0]!, label: 'A long class label for a rare observation' }, rows[1]!] }
};
/** Right-to-left layout. */ export const RTL: Story = { args: { rows, dir: 'rtl' } };

/** In comparison Summary, zero values appear in the chart without a nested disclosure. */
export const ComparisonSummary: Story = {
	name: 'MCR-C19 Class errors in comparison Summary',
	args: { rows, summary: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-class-error-bars')!;
		await element.whenSettled();
		const shadow = element.shadowRoot!;
		const graphic = shadow.querySelector<SVGSVGElement>(
			'figure.comparison-summary-chart .chart svg[role="img"]'
		);
		expect(graphic?.style.color).toBe('var(--stone-800)');
		expect(graphic).toHaveAttribute('aria-describedby', 'description');
		expect(graphic).toHaveTextContent('0%');
		const ticks = [...graphic!.querySelectorAll('text')];
		expect(ticks.filter((tick) => tick.textContent === 'Adélie')).toHaveLength(1);
		expect(ticks.filter((tick) => tick.textContent === 'Gentoo')).toHaveLength(1);
		expect(graphic).not.toHaveTextContent('Logistic Regression');
		const yTitle = ticks.find((tick) => tick.textContent === element.labels.yAxis)!;
		const xTitle = ticks.find((tick) => tick.textContent === element.labels.xAxis)!;
		const dataLabel = ticks.find((tick) => tick.textContent === '10%')!;
		const classTick = ticks.find((tick) => tick.textContent === 'Adélie')!;
		const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
		for (const axisText of [xTitle, yTitle, classTick]) {
			expect(parseFloat(getComputedStyle(axisText).fontSize)).toBeCloseTo(rootSize * 0.875);
		}
		expect(parseFloat(getComputedStyle(dataLabel).fontSize)).toBeCloseTo(rootSize * 0.75);
		const legend = shadow.querySelector('.chart-legend')!;
		expect(legend.querySelectorAll('.swatch')).toHaveLength(2);
		expect(legend.querySelector('svg')).toBeNull();
		expect(legend).toHaveTextContent('Logistic Regression');
		expect(parseFloat(getComputedStyle(legend).fontSize)).toBeCloseTo(rootSize * 0.875);
		expect(yTitle.getBoundingClientRect().height).toBeGreaterThan(
			yTitle.getBoundingClientRect().width
		);
		expect(xTitle.getBoundingClientRect().width).toBeGreaterThan(
			xTitle.getBoundingClientRect().height
		);
		const gridLines = [...graphic!.querySelectorAll('g[stroke-opacity="0.1"] line')];
		const dividers = gridLines.filter(
			(line) => line.getAttribute('y1') === line.getAttribute('y2')
		);
		expect(dividers).toHaveLength(1);
		const leftAxis = graphic!.lastElementChild!;
		expect(leftAxis.localName).toBe('line');
		expect(Number(dividers[0]!.getAttribute('x1'))).toBeGreaterThan(0);
		expect(Number(dividers[0]!.getAttribute('x1'))).toBeLessThan(
			Number(leftAxis.getAttribute('x1'))
		);
		for (const bar of graphic!.querySelectorAll('rect')) {
			expect(getComputedStyle(bar).stroke).toBe('none');
			expect(
				bar.compareDocumentPosition(leftAxis) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
		}
		expect(shadow.querySelector('details, table')).toBeNull();
	}
};
