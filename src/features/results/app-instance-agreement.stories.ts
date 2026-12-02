import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect } from 'storybook/test';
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
	name: 'MCR-C12 Instance agreement comparison figure',
	args: { counts: [4, 7, 12, 27], summary: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-instance-agreement')!;
		await element.whenSettled();
		const shadow = element.shadowRoot!;
		const graphic = shadow.querySelector<SVGSVGElement>(
			'figure.comparison-summary-chart .chart svg[role="img"]'
		);
		expect(graphic?.style.color).toBe('var(--stone-800)');
		expect(graphic).toHaveAttribute('aria-describedby', 'description');
		expect(graphic).toHaveTextContent(element.labels.xAxis(3));
		expect(graphic).toHaveTextContent(element.labels.yAxis);
		expect(shadow.querySelector('details, table')).toBeNull();
	}
};
