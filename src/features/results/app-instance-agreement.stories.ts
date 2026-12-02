import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, waitFor } from 'storybook/test';
import './app-instance-agreement';

interface Args {
	counts: number[];
	dir?: 'ltr' | 'rtl';
	long?: boolean;
	summary?: boolean;
}
const meta = {
	title: 'Results/Instance agreement',
	component: 'app-instance-agreement',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do examine the cases all models miss. Do not infer a winner from agreement alone.'
			}
		}
	},
	render: (args: Args) => {
		const wrapper = document.createElement('div');
		wrapper.dir = args.dir ?? 'ltr';
		if (args.summary) wrapper.style.inlineSize = '20rem';
		const element = document.createElement('app-instance-agreement');
		element.counts = { counts: args.counts };
		element.presentation = args.summary ? 'comparison-summary' : 'default';
		element.caption = {
			title: 'Instance agreement',
			takeaway: `${args.counts[0]} cases were missed by every model.`
		};
		element.labels = {
			correctModels: 'Correct models',
			rowCount: 'Rows',
			showData: 'Show data table',
			xAxis: (n) => `Models correct (out of ${n})`,
			yAxis: 'Rows',
			shareHeading: 'Share (%)',
			description: (counts) => `Agreement counts: ${counts.join(', ')}.`,
			bucket: (count) =>
				args.long
					? `${count} of the compared models predicted this row correctly`
					: `${count} correct`
		};
		element.formatCount = (value) => new Intl.NumberFormat('en-GB').format(value);
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;
/** Three models and hard cases. */ export const ThreeModels: Story = {
	args: { counts: [4, 7, 12, 27] }
};
/** No hard cases. */ export const NoHardCases: Story = { args: { counts: [0, 7, 12, 31] } };
/** Small counts use distinct integer ticks. */ export const SmallCounts: Story = {
	args: { counts: [0, 1, 2, 3] }
};
/** Long labels. */ export const LongLabel: Story = {
	args: { counts: [4, 7, 12, 27], long: true }
};
/** Right-to-left layout. */ export const RTL: Story = {
	args: { counts: [4, 7, 12, 27], dir: 'rtl' }
};

/** Long labels in right-to-left layout. */
export const LongLabelRTL: Story = { args: { counts: [4, 70, 120, 270], long: true, dir: 'rtl' } };

/** The comparison host puts the count/share table directly inside Details. */
export const ComparisonSummary: Story = {
	name: 'MCR-C19 Instance agreement comparison figure',
	args: { counts: [4, 7, 12, 27], summary: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-instance-agreement')!;
		await element.whenSettled();
		const shadow = element.shadowRoot!;
		const findGraphic = () =>
			shadow.querySelector<SVGSVGElement>(
				'figure.comparison-summary-chart .chart svg[role="img"]'
			)!;
		const graphic = findGraphic();
		expect(graphic?.style.color).toBe('var(--stone-800)');
		expect(graphic).toHaveAttribute('aria-describedby', 'description');
		expect(graphic).toHaveTextContent(element.labels.xAxis(3));
		expect(graphic).toHaveTextContent(element.labels.yAxis);
		expect(shadow.querySelector('details, table')).toBeNull();
		const xTitleSize = (svg: SVGSVGElement) =>
			getComputedStyle(
				[...svg.querySelectorAll('text')].find(
					(text) => text.textContent === element.labels.xAxis(3)
				)!
			).fontSize;
		const checkGeometry = (svg: SVGSVGElement) => {
			const width = Number(svg.getAttribute('width'));
			expect(Number(svg.getAttribute('height'))).toBe(
				Math.max(300, Math.min(540, Math.round((width * 9) / 16)))
			);
			expect(svg.getBoundingClientRect().width).toBeCloseTo(width);
			const bottomAxis = svg.children[svg.children.length - 2]!;
			expect(bottomAxis.localName).toBe('line');
			const baseline = Number(bottomAxis.getAttribute('y1'));
			const bars = svg.querySelectorAll('rect');
			expect(bars).toHaveLength(4);
			for (const bar of bars) {
				expect(
					Number(bar.getAttribute('y')) + Number(bar.getAttribute('height'))
				).toBeCloseTo(baseline);
				expect(
					bar.compareDocumentPosition(bottomAxis) & Node.DOCUMENT_POSITION_FOLLOWING
				).toBeTruthy();
			}
		};
		checkGeometry(graphic);
		const wrapper = element.parentElement!;
		const narrowTitleSize = xTitleSize(graphic);
		wrapper.style.inlineSize = '62rem';
		try {
			await waitFor(() =>
				expect(Number(findGraphic().getAttribute('width'))).toBeGreaterThan(
					Number(graphic.getAttribute('width'))
				)
			);
			checkGeometry(findGraphic());
			expect(xTitleSize(findGraphic())).toBe(narrowTitleSize);
		} finally {
			wrapper.style.inlineSize = '20rem';
		}
	}
};
