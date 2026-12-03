import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, waitFor } from 'storybook/test';
import {
	breastCancerOneShot,
	irisCrossValidation
} from '../../../tests/fixtures/results/evaluations';
import { englishFoldStripLabels, sampleCaption } from '../../../tests/fixtures/results/labels';
import type { StoredEvaluation } from '../../types/model-evaluation';
import type { AppFoldStrip } from './app-fold-strip';
import './app-fold-strip';
import { buildFoldStripView, createResultsFormatters } from './results-view-model';

const format = createResultsFormatters({
	number: (value, options) => new Intl.NumberFormat('en-GB', options).format(value)
});

interface FoldStripArgs {
	evaluation: StoredEvaluation;
	seriesName?: string;
	dir?: 'ltr' | 'rtl';
	multiModel?: boolean;
	clamped?: boolean;
	summary?: boolean;
	single?: boolean;
	baselineValues?: readonly [number, number];
}

const meta = {
	title: 'Results/Fold strip',
	component: 'app-fold-strip',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do show every held-out score as a dot with the mean, the spread and the baselines on a fixed 0 to 100% scale. Do keep the data table. Don’t draw a spread for a single test split, and don’t rely on colour: baselines and the model are labelled.'
			}
		}
	},
	argTypes: { evaluation: { control: false } },
	render: ({
		evaluation,
		seriesName = 'Logistic Regression',
		dir = 'ltr',
		multiModel = false,
		clamped = false,
		summary = false,
		single = false,
		baselineValues
	}: FoldStripArgs) => {
		const wrapper = document.createElement('div');
		wrapper.dir = dir;
		if (summary || baselineValues) wrapper.style.inlineSize = 'min(100%, 20rem)';
		const view = buildFoldStripView(
			evaluation,
			{
				series: seriesName,
				mostFrequent: 'Most frequent class',
				stratified: 'Random by class share'
			},
			format
		);
		const element = document.createElement('app-fold-strip');
		element.labels = englishFoldStripLabels;
		element.series = multiModel
			? [
					{ ...view.series[0]!, num: 1, color: 'amber' },
					{ ...view.series[0]!, id: 'second', num: 2, color: 'blue' }
				]
			: clamped
				? view.series.map((row) => ({ ...row, mean: 0.95, sd: 0.1 }))
				: view.series;
		element.baselines = baselineValues
			? view.baselines.map((mark, index) => ({ ...mark, value: baselineValues[index]! }))
			: view.baselines;
		element.caption = sampleCaption;
		element.formatPercent = format.percent;
		if (summary) {
			const second = buildFoldStripView(
				{
					...evaluation,
					partitions: evaluation.partitions.map((partition, index) => ({
						...partition,
						test: { ...partition.test, balancedAccuracy: (16 + index) / 20 }
					}))
				},
				{
					series: 'Decision Tree',
					mostFrequent: 'Most frequent class',
					stratified: 'Random by class share'
				},
				format
			);
			element.series = [
				{ ...view.series[0]!, id: 'model:1', num: 1, color: 'amber' },
				{ ...second.series[0]!, id: 'model:2', num: 2, color: 'blue' }
			];
			element.caption = {
				title: sampleCaption.title,
				takeaway:
					'Each dot shows a held-out fold. The models scored differently across folds.'
			};
			element.presentation = 'comparison-summary';
		}
		if (single) {
			element.series = [{ ...view.series[0]!, num: 1, color: 'amber' }];
			element.presentation = 'single-model-summary';
		}
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<FoldStripArgs>;
export default meta;
type Story = StoryObj<FoldStripArgs>;

/** Five folds with a mean mark and a standard-deviation rule. */
export const CrossValidation: Story = {
	args: { evaluation: irisCrossValidation() },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector<AppFoldStrip>('app-fold-strip')!;
		await element.whenSettled();
		await waitFor(() =>
			expect(element.shadowRoot!.querySelectorAll('svg circle')).toHaveLength(5)
		);
		expect(element.presentation).toBe('default');
		expect(element.shadowRoot!.querySelector('details summary')).toHaveTextContent(
			englishFoldStripLabels.showTable
		);
	}
};

function assertBaselineLegend(element: AppFoldStrip, count: number) {
	const root = element.shadowRoot!;
	const legend = root.querySelector('.fold-reference-legend')!;
	const svg = root.querySelector('.chart svg[role="img"]')!;
	const dashedRules = Array.from(svg.querySelectorAll('line')).filter(
		(line) => getComputedStyle(line).strokeDasharray !== 'none'
	);
	const samples = Array.from(legend.querySelectorAll('line'));
	expect(legend).toBeVisible();
	expect(legend).toHaveTextContent('Most frequent class');
	expect(legend).toHaveTextContent('Random by class share');
	expect(samples).toHaveLength(count);
	expect(dashedRules).toHaveLength(count);
	expect(new Set(samples.map((line) => getComputedStyle(line).strokeDasharray)).size).toBe(count);
	expect(samples.map((line) => getComputedStyle(line).strokeDasharray)).toEqual(
		dashedRules.map((line) => getComputedStyle(line).strokeDasharray)
	);
	const positions = dashedRules.map((line) => line.getBoundingClientRect().left);
	expect(positions).toEqual([...positions].sort((first, second) => first - second));
	expect(root.querySelector('details, table')).toBeNull();
}

/** Separate dashed references keep their names visible on a narrow Summary. */
export const NarrowNamedBaselines: Story = {
	args: { evaluation: irisCrossValidation(), single: true, baselineValues: [0.65, 0.35] },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-fold-strip')!;
		await element.whenSettled();
		assertBaselineLegend(element, 2);
		const root = element.shadowRoot!;
		expect(
			Array.from(root.querySelectorAll('.fold-reference-legend li span'), (label) =>
				label.textContent?.trim()
			)
		).toEqual(['Random by class share', 'Most frequent class']);
		const scroller = root.querySelector('.comparison-chart-scroll')!;
		expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
	}
};

/** A shared position uses one rule with both baseline labels. */
export const CoincidentNamedBaselines: Story = {
	args: { evaluation: irisCrossValidation(), single: true, baselineValues: [0.5, 0.5] },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-fold-strip')!;
		await element.whenSettled();
		assertBaselineLegend(element, 1);
	}
};
/** One test split draws a single dot and no spread. */
export const OneShot: Story = { args: { evaluation: breastCancerOneShot() } };
/** Equally named models retain distinct numbers, symbols and colours. */
export const MultipleModels: Story = {
	args: { evaluation: irisCrossValidation(), multiModel: true }
};
/** A spread extending beyond the score range is described explicitly. */
export const ClampedSpread: Story = { args: { evaluation: irisCrossValidation(), clamped: true } };
/** A long series name wraps in the chart and in the table. */
export const LongLabel: Story = {
	args: {
		evaluation: irisCrossValidation(),
		seriesName: 'Support Vector Classifier with a radial basis function kernel'
	}
};
/** Logical layout under right-to-left direction. */
export const RTL: Story = { args: { evaluation: irisCrossValidation(), dir: 'rtl' } };

/** In comparison Summary, the section host owns the separate evidence table. */
export const ComparisonSummary: Story = {
	name: 'MCR-C17 Fold scores in comparison Summary',
	args: { evaluation: irisCrossValidation(), summary: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-fold-strip')!;
		await element.whenSettled();
		const shadow = element.shadowRoot!;
		const scroller = shadow.querySelector<HTMLElement>('.comparison-chart-scroll')!;
		const graphic = shadow.querySelector<SVGSVGElement>(
			'figure.comparison-summary-chart .chart svg[role="img"]'
		);
		expect(scroller).toHaveAttribute('aria-label', sampleCaption.title);
		expect(scroller.tabIndex).toBe(0);
		expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
		expect(graphic?.style.color).toBe(getComputedStyle(graphic!).color);
		expect(graphic).toHaveAttribute('aria-describedby', 'description');
		expect(graphic).toHaveTextContent('Decision Tree');
		expect(graphic).toHaveTextContent(englishFoldStripLabels.xAxis);
		const swatches = graphic!.querySelectorAll('foreignObject .swatch');
		expect([...swatches].map((swatch) => swatch.textContent)).toEqual(['1', '2']);
		expect(swatches[0]!.getBoundingClientRect().left).toBeCloseTo(
			swatches[1]!.getBoundingClientRect().left
		);
		expect(swatches[0]!.getBoundingClientRect().left).toBeCloseTo(
			graphic!.getBoundingClientRect().left
		);
		expect(
			getComputedStyle(graphic!.querySelector('.fold-model-label .name')!).fontWeight
		).toBe('600');
		const gridLines = [...graphic!.querySelectorAll('g[stroke-opacity="0.1"] line')];
		const dividers = gridLines.filter(
			(line) => line.getAttribute('y1') === line.getAttribute('y2')
		);
		expect(dividers).toHaveLength(1);
		expect(dividers[0]).toHaveAttribute('x1', '0');
		expect(shadow.querySelector('.chart-legend, .chart-axis-label')).toBeNull();
		expect(shadow.querySelector('figure')).not.toHaveTextContent('Most frequent class:');
		for (const point of graphic!.querySelectorAll('circle, g[fill] path')) {
			expect(getComputedStyle(point).stroke).toBe('none');
		}
		const axes = [...graphic!.children].filter((child) => child.localName === 'line');
		expect(axes).toHaveLength(2);
		for (const axis of axes) {
			expect(getComputedStyle(axis).stroke).toBe(getComputedStyle(graphic!).color);
			expect(getComputedStyle(axis).strokeDasharray).toBe('none');
		}
		expect(shadow.querySelector('details, table')).toBeNull();
	}
};

/** SMR-G03: A single model uses its caption identity without a categorical gutter. */
export const SingleModelSummary: Story = {
	args: { evaluation: irisCrossValidation(), single: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-fold-strip')!;
		await element.whenSettled();
		const shadow = element.shadowRoot!;
		const caption = shadow.querySelector('.caption-title')!;
		expect(caption).toHaveTextContent('Logistic Regression');
		expect(caption.querySelector('.swatch')).toHaveTextContent('1');
		expect(caption.querySelector('.step-model-name')).toHaveTextContent('Logistic Regression');
		const svg = shadow.querySelector<SVGSVGElement>('.chart svg[role="img"]')!;
		expect(svg).not.toHaveTextContent('Logistic Regression');
		expect(svg).toHaveTextContent(englishFoldStripLabels.xAxis);
		expect(svg.querySelector('foreignObject')).toBeNull();
		expect(svg.querySelectorAll('circle').length).toBeGreaterThan(0);
		const mark = svg.querySelector('circle')!;
		const palette = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
		palette.style.fill = 'var(--chart-1)';
		svg.append(palette);
		expect(getComputedStyle(mark).fill).toBe(getComputedStyle(palette).fill);
		palette.remove();
		const axes = [...svg.children].filter((child) => child.localName === 'line');
		expect(axes.length).toBeGreaterThan(0);
		expect(
			axes.some(
				(axis) =>
					axis.getBoundingClientRect().width > 100 &&
					getComputedStyle(axis).stroke !== 'none'
			)
		).toBe(true);
	}
};
