import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, fn, waitFor } from 'storybook/test';
import {
	breastCancerOneShot,
	svcBinaryNoProbabilities
} from '../../../tests/fixtures/results/evaluations';
import { expectQuantitativeChart } from '../../../tests/fixtures/results/chart-presentation';
import { englishThresholdLabels } from '../../../tests/fixtures/results/labels';
import { withLongLabels } from '../../../tests/fixtures/results/variants';
import type { StoredEvaluation } from '../../types/model-evaluation';
import type { AppThresholdExplorer } from './app-threshold-explorer';
import './app-threshold-explorer';
import { buildThresholdView, createResultsFormatters } from './results-view-model';

const format = createResultsFormatters({
	number: (value, options) => new Intl.NumberFormat('en-GB', options).format(value)
});

interface ExplorerArgs {
	evaluation: StoredEvaluation;
	thresholdIndex?: number;
	smallCounts?: boolean;
	dir?: 'ltr' | 'rtl';
	onChange?: (event: Event) => void;
	narrow?: boolean;
	presentation?: AppThresholdExplorer['presentation'];
}

const meta = {
	title: 'Results/Threshold explorer',
	component: 'app-threshold-explorer',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do use the slider to see how a stricter or looser cutoff trades missed rows against false alarms. Do keep the stored scores in mind: the model’s own prediction rule produced them. Don’t treat the explorer as a new model or pick a threshold from it without considering the cost of each kind of mistake.'
			}
		}
	},
	argTypes: { evaluation: { control: false }, onChange: { control: false } },
	render: ({
		evaluation,
		thresholdIndex = 50,
		smallCounts = false,
		presentation = 'default',
		narrow = false,
		dir = 'ltr',
		onChange
	}: ExplorerArgs) => {
		const wrapper = document.createElement('div');
		wrapper.dir = dir;
		if (narrow) wrapper.style.inlineSize = '20rem';
		const element = document.createElement('app-threshold-explorer');
		const view = buildThresholdView(evaluation, 'diagnosis');
		element.explorer =
			smallCounts && view
				? {
						...view,
						maxBinCount: 2,
						bins: view.bins.map((bin) => ({
							...bin,
							positive: Math.min(2, bin.positive),
							negative: Math.min(2, bin.negative)
						}))
					}
				: view;
		element.labels = {
			...englishThresholdLabels,
			xAxis: `Predicted probability of ${view?.positive ?? ''} (%)`
		};
		element.thresholdIndex = thresholdIndex;
		element.presentation = presentation;
		element.caption = {
			title: 'Predicted probabilities by true class',
			takeaway: 'Most Benign rows score below 50%, most Malignant rows above.'
		};
		element.formatPercent = format.percent;
		element.formatCount = format.count;
		// Like the connected parent, write the index back.
		element.addEventListener('app-threshold-change', (event) => {
			onChange?.(event);
			element.thresholdIndex = (event as CustomEvent<{ index: number }>).detail.index;
		});
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<ExplorerArgs>;
export default meta;
type Story = StoryObj<ExplorerArgs>;

/** The default cutoff of 50%; moving the slider emits one change per frame. */
export const Binary: Story = {
	args: { evaluation: breastCancerOneShot(), onChange: fn() },
	play: async ({ canvasElement, args }) => {
		const element =
			canvasElement.querySelector<AppThresholdExplorer>('app-threshold-explorer')!;
		await element.whenSettled();
		const plot = element.shadowRoot!.querySelector('.chart svg')!;
		expect(plot).toHaveTextContent(
			englishThresholdLabels.trueClass(element.explorer!.negative)
		);
		expect(plot).toHaveTextContent(
			englishThresholdLabels.trueClass(element.explorer!.positive)
		);
		const slider = element.shadowRoot!.querySelector('input')!;
		// The Playwright suite covers real arrow keys; here the input event stands in for them.
		slider.value = '51';
		slider.dispatchEvent(new Event('input', { bubbles: true }));
		await waitFor(() => expect(args.onChange).toHaveBeenCalledTimes(1));
		expect(slider.value).toBe('51');
	}
};
/** The ends of the range: every row flagged positive, or none. */
export const ExtremeThresholds: Story = {
	args: { evaluation: breastCancerOneShot(), thresholdIndex: 100 }
};
/** The other extreme flags every row. */
export const ZeroThreshold: Story = {
	args: { evaluation: breastCancerOneShot(), thresholdIndex: 0 }
};
/** Small bins use unique whole-number ticks. */
export const SmallCounts: Story = {
	args: { evaluation: breastCancerOneShot(), smallCounts: true }
};
/** A model without probability estimates has no explorer. */
export const NoProbabilities: Story = {
	args: { evaluation: svcBinaryNoProbabilities(), presentation: 'summary' },
	play: async ({ canvasElement }) => {
		const el = canvasElement.querySelector('app-threshold-explorer')!;
		await el.whenSettled();
		expect(el.shadowRoot!.querySelector('svg')).toBeNull();
		expect(el.shadowRoot).toHaveTextContent(englishThresholdLabels.unavailable);
	}
};
/** Long class and facet names wrap and remain complete. */
export const LongLabel: Story = { args: { evaluation: withLongLabels(breastCancerOneShot()) } };
/** Logical layout under right-to-left direction. */
export const RTL: Story = { args: { evaluation: breastCancerOneShot(), dir: 'rtl' } };

/** Long labels in right-to-left layout. */
export const LongLabelRTL: Story = {
	args: { evaluation: withLongLabels(breastCancerOneShot()), dir: 'rtl' }
};

/** Chart-only presentation for a results summary. */
export const Summary: Story = {
	args: { evaluation: breastCancerOneShot(), presentation: 'summary' },
	play: async ({ canvasElement }) => {
		const el = canvasElement.querySelector('app-threshold-explorer')!;
		await el.whenSettled();
		const shadow = el.shadowRoot!;
		const svg = shadow.querySelector<SVGSVGElement>('.chart svg[role="img"]')!;
		const frame = expectQuantitativeChart(svg, englishThresholdLabels.yAxis, false);
		expect(frame.width / frame.height).toBeCloseTo(16 / 9, 1);
		const bars = [...svg.querySelectorAll<SVGRectElement>('rect[fill]:not([fill="none"])')];
		const legend = [...shadow.querySelectorAll('.chart-legend rect')].map(
			(r) => getComputedStyle(r).fill
		);
		const view = el.explorer!;
		expect(new Set(legend).size).toBe(2);
		expect(
			[...shadow.querySelectorAll('.chart-legend li')].map((item) => item.textContent!.trim())
		).toEqual([view.negative, view.positive]);
		expect(svg).not.toHaveTextContent(englishThresholdLabels.trueClass(view.negative));
		expect(svg).not.toHaveTextContent(englishThresholdLabels.trueClass(view.positive));
		expect(bars).toHaveLength(view.bins.length * 2);
		const pixelsPerRow =
			Math.max(...bars.map((bar) => bar.height.baseVal.value)) / view.maxBinCount;
		expect(pixelsPerRow).toBeGreaterThan(0);
		for (const [index, bin] of view.bins.entries()) {
			const barsInBin = bars.slice(index * 2, index * 2 + 2);
			const midpoint = frame.left + ((bin.lower + bin.upper) / 2) * frame.width;
			for (const [seriesIndex, bar] of barsInBin.entries()) {
				const x = bar.x.baseVal.value;
				const y = bar.y.baseVal.value;
				const width = bar.width.baseVal.value;
				const height = bar.height.baseVal.value;
				expect(getComputedStyle(bar).fill).toBe(legend[seriesIndex]);
				expect(width).toBeGreaterThan(0);
				expect(y + height).toBeCloseTo(frame.bottom);
				expect(height).toBeCloseTo(
					pixelsPerRow * [bin.negative, bin.positive][seriesIndex]!
				);
				expect(x).toBeGreaterThanOrEqual(frame.left + bin.lower * frame.width);
				expect(x + width).toBeLessThanOrEqual(frame.left + bin.upper * frame.width);
				if (seriesIndex === 0) expect(x + width).toBeLessThan(midpoint);
				else expect(x).toBeGreaterThan(midpoint);
			}
		}

		for (const threshold of [0.5, 0, 1]) {
			el.thresholdIndex = threshold * 100;
			await el.whenSettled();
			const plot = shadow.querySelector<SVGSVGElement>('.chart svg[role="img"]')!;
			const cutoffText = englishThresholdLabels.cutoffLabel(format.percent(threshold));
			const labels = [...plot.querySelectorAll('text')].filter(
				(text) => text.textContent === cutoffText
			);
			expect(labels).toHaveLength(1);
			const labelBounds = labels[0]!.getBoundingClientRect();
			const svgBounds = plot.getBoundingClientRect();
			expect(labelBounds.left).toBeGreaterThanOrEqual(svgBounds.left);
			expect(labelBounds.right).toBeLessThanOrEqual(svgBounds.right);
			expect(labelBounds.bottom).toBeLessThan(
				svgBounds.top + (frame.top / plot.viewBox.baseVal.height) * svgBounds.height
			);
			const cutoffs = [...plot.querySelectorAll<SVGLineElement>('line')].filter(
				(line) => getComputedStyle(line).strokeDasharray !== 'none'
			);
			expect(cutoffs).toHaveLength(1);
			expect(cutoffs[0]!.x1.baseVal.value).toBeCloseTo(frame.left + threshold * frame.width);
		}
	}
};

/** Inline cutoff control and evidence for section Details. */
export const Details: Story = {
	args: { evaluation: breastCancerOneShot(), presentation: 'details' },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-threshold-explorer')!;
		await element.updateComplete;
		expect(element.shadowRoot?.querySelector('input[type="range"]')).not.toBeNull();
		expect(element.shadowRoot?.querySelector('table.table-compact')).not.toBeNull();
		expect(element.shadowRoot?.querySelector('details')).toBeNull();
	}
};

/** SMR-G03: Narrow plots retain a named local scroll region. */
export const NarrowSummary: Story = {
	args: { evaluation: breastCancerOneShot(), presentation: 'summary', narrow: true },
	play: async ({ canvasElement }) => {
		const el = canvasElement.querySelector('app-threshold-explorer')!;
		await el.whenSettled();
		const region = el.shadowRoot!.querySelector<HTMLElement>('.results-chart-scroll')!;
		expect(region).toHaveAttribute('aria-labelledby', 'histogram-caption');
		expect(region.scrollWidth).toBeGreaterThan(region.clientWidth);
		expectQuantitativeChart(
			region.querySelector('svg[role="img"]')!,
			englishThresholdLabels.yAxis,
			false
		);
	}
};
