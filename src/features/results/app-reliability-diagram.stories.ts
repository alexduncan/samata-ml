import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect } from 'storybook/test';
import {
	breastCancerOneShot,
	irisCrossValidation,
	svcBinaryNoProbabilities
} from '../../../tests/fixtures/results/evaluations';
import { expectQuantitativeChart } from '../../../tests/fixtures/results/chart-presentation';
import { englishReliabilityLabels } from '../../../tests/fixtures/results/labels';
import { withEmptyCalibrationBin, withLongLabels } from '../../../tests/fixtures/results/variants';
import type { StoredEvaluation } from '../../types/model-evaluation';
import './app-reliability-diagram';
import { buildCalibrationView, createResultsFormatters } from './results-view-model';

const format = createResultsFormatters({
	number: (value, options) => new Intl.NumberFormat('en-GB', options).format(value)
});

interface ReliabilityArgs {
	evaluation: StoredEvaluation;
	dir?: 'ltr' | 'rtl';
	narrow?: boolean;
	tablePresentation?: HTMLElementTagNameMap['app-reliability-diagram']['tablePresentation'];
}

const meta = {
	title: 'Results/Reliability diagram',
	component: 'app-reliability-diagram',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do compare the line with the dashed diagonal: points on it mean a predicted 70% really happens about 70% of the time. Do check the histogram below, because a bin with few rows is noisy. Don’t read a gap in the line as a failure: it marks a bin with no rows.'
			}
		}
	},
	argTypes: { evaluation: { control: false } },
	render: ({
		evaluation,
		dir = 'ltr',
		narrow = false,
		tablePresentation = 'disclosure'
	}: ReliabilityArgs) => {
		const wrapper = document.createElement('div');
		wrapper.dir = dir;
		if (narrow) wrapper.style.inlineSize = '20rem';
		const element = document.createElement('app-reliability-diagram');
		element.calibration = buildCalibrationView(evaluation, format);
		element.tablePresentation = tablePresentation;
		element.labels = {
			...englishReliabilityLabels,
			observedHeading:
				element.calibration?.mode === 'top-label'
					? 'Correct prediction rate'
					: 'Observed positive rate'
		};
		element.caption = {
			title: 'Reliability of predicted probabilities',
			takeaway: `Expected calibration error is ${element.calibration?.eceText ?? ''}.`
		};
		element.formatPercent = format.percent;
		element.formatCount = format.count;
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<ReliabilityArgs>;
export default meta;
type Story = StoryObj<ReliabilityArgs>;

/** Positive-class probabilities from a binary model. */
export const Binary: Story = { args: { evaluation: breastCancerOneShot() } };
/** An empty bin breaks the line and reads “No rows” in the table. */
export const EmptyBin: Story = {
	args: { evaluation: withEmptyCalibrationBin(breastCancerOneShot(), 4) }
};
/** A model without probability estimates has no diagram. */
export const NoProbabilities: Story = { args: { evaluation: svcBinaryNoProbabilities() } };
/** Multiclass targets plot top-label confidence against accuracy. */
export const Multiclass: Story = { args: { evaluation: irisCrossValidation() } };
/** Long class names do not affect the chart. */
export const LongLabel: Story = { args: { evaluation: withLongLabels(breastCancerOneShot()) } };
/** Logical layout under right-to-left direction. */
export const RTL: Story = { args: { evaluation: breastCancerOneShot(), dir: 'rtl' } };

/** Section Details shows both figures and a directly visible compact table. */
export const Inline: Story = {
	args: {
		evaluation: withEmptyCalibrationBin(breastCancerOneShot(), 4),
		tablePresentation: 'inline'
	},
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-reliability-diagram')!;
		await element.whenSettled();
		expect(element.shadowRoot?.querySelectorAll('figure.results-chart')).toHaveLength(2);
		const plots = [
			...element.shadowRoot!.querySelectorAll<SVGSVGElement>('.chart svg[role="img"]')
		];
		expect(plots).toHaveLength(2);
		const frame = expectQuantitativeChart(
			plots[0]!,
			englishReliabilityLabels.yAxis,
			true,
			false
		);
		expect(frame.width / frame.height).toBeCloseTo(1, 1);
		const countFrame = expectQuantitativeChart(
			plots[1]!,
			englishReliabilityLabels.countsAxis,
			true
		);
		expect(countFrame.width / countFrame.height).toBeCloseTo(16 / 9, 1);
		const identity = [...plots[0]!.querySelectorAll('path[d]')].find((path) => {
			const style = getComputedStyle(path);
			return style.strokeDasharray !== 'none' && style.stroke !== 'none';
		});
		expect(identity).toBeDefined();
		expect(element.shadowRoot?.querySelector('table.table-compact')).not.toBeNull();
		expect(element.shadowRoot?.querySelector('details')).toBeNull();
	}
};

/** SMR-G03: Both calibration figures retain named local scroll regions. */
export const NarrowInline: Story = {
	args: { evaluation: irisCrossValidation(), tablePresentation: 'inline', narrow: true },
	play: async ({ canvasElement }) => {
		const el = canvasElement.querySelector('app-reliability-diagram')!;
		await el.whenSettled();
		const regions = [...el.shadowRoot!.querySelectorAll<HTMLElement>('.results-chart-scroll')];
		expect(regions).toHaveLength(2);
		for (const region of regions) {
			expect(region.getAttribute('aria-labelledby')).toBeTruthy();
			expect(region.scrollWidth).toBeGreaterThan(region.clientWidth);
		}
		expectQuantitativeChart(
			regions[0]!.querySelector('svg[role="img"]')!,
			englishReliabilityLabels.yAxis,
			true,
			false
		);
		expectQuantitativeChart(
			regions[1]!.querySelector('svg[role="img"]')!,
			englishReliabilityLabels.countsAxis,
			true
		);
	}
};
