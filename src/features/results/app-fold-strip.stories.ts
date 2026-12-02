import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, waitFor } from 'storybook/test';
import {
	breastCancerOneShot,
	irisCrossValidation
} from '../../../tests/fixtures/results/evaluations';
import { englishFoldStripLabels, sampleCaption } from '../../../tests/fixtures/results/labels';
import type { StoredEvaluation } from '../../types/model-evaluation';
import type { ComparisonMetricTableData } from './app-comparison-metric-table';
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
	directTable?: boolean;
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
		directTable = false
	}: FoldStripArgs) => {
		const wrapper = document.createElement('div');
		wrapper.dir = dir;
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
		element.baselines = view.baselines;
		element.caption = sampleCaption;
		element.formatPercent = format.percent;
		if (directTable) {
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
			element.comparisonTable = foldTable(element.series, element.baselines);
		}
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<FoldStripArgs>;
export default meta;
type Story = StoryObj<FoldStripArgs>;

function foldTable(
	series: AppFoldStrip['series'],
	baselines: AppFoldStrip['baselines']
): ComparisonMetricTableData {
	const labels = englishFoldStripLabels;
	const noFoldValue = { kind: 'unavailable', text: 'No per-fold value' } as const;
	return {
		caption: labels.tableCaption,
		rowHeading: 'Fold and statistic',
		columns: [
			...series.map((row) => ({
				id: row.id,
				label: row.label,
				swatch: { num: row.num!, color: row.color! }
			})),
			...baselines.map((mark) => ({ id: `baseline:${mark.id}`, label: mark.label }))
		],
		groups: [
			{
				id: 'scores',
				heading: 'Held-out balanced accuracy',
				rows: series[0]!.values.map((_, fold) => ({
					id: String(fold),
					label: labels.partition(fold + 1),
					cells: Object.fromEntries([
						...series.map((row) => [
							row.id,
							{ kind: 'number', text: format.percent(row.values[fold]!.score) }
						]),
						...baselines.map((mark) => [`baseline:${mark.id}`, noFoldValue])
					])
				}))
			},
			{
				id: 'summary',
				heading: null,
				rows: [
					{
						id: 'mean',
						label: labels.mean,
						cells: Object.fromEntries([
							...series.map((row) => [
								row.id,
								{ kind: 'number', text: format.percent(row.mean) }
							]),
							...baselines.map((mark) => [
								`baseline:${mark.id}`,
								{ kind: 'number', text: format.percent(mark.value) }
							])
						])
					},
					{
						id: 'sample-sd',
						label: labels.standardDeviation,
						cells: Object.fromEntries([
							...series.map((row) => [
								row.id,
								{ kind: 'number', text: format.percent(row.sd!) }
							]),
							...baselines.map((mark) => [`baseline:${mark.id}`, noFoldValue])
						])
					}
				]
			},
			{
				id: 'duration',
				heading: 'Durations',
				rows: series[0]!.values.map((_, fold) => ({
					id: String(fold),
					label: labels.partition(fold + 1),
					cells: Object.fromEntries([
						...series.map((row) => [
							row.id,
							{ kind: 'text', text: row.values[fold]!.timingLabel }
						]),
						...baselines.map((mark) => [`baseline:${mark.id}`, noFoldValue])
					])
				}))
			}
		]
	};
}

/** Five folds with a mean mark and a standard-deviation rule. */
export const CrossValidation: Story = {
	args: { evaluation: irisCrossValidation() },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector<AppFoldStrip>('app-fold-strip')!;
		await element.whenSettled();
		await waitFor(() =>
			expect(element.shadowRoot!.querySelectorAll('svg circle')).toHaveLength(5)
		);
		expect(element.comparisonTable).toBeNull();
		expect(element.shadowRoot!.querySelector('details summary')).toHaveTextContent(
			englishFoldStripLabels.showTable
		);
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

/** Comparison figures put the full fold data beside the plot. */
export const DirectData: Story = {
	name: 'MCR-C04 Fold scores with direct data',
	args: { evaluation: irisCrossValidation(), directTable: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector('app-fold-strip')!;
		await element.whenSettled();
		const shadow = element.shadowRoot!;
		const table = shadow.querySelector('app-comparison-metric-table')!;
		await table.updateComplete;
		expect(shadow.querySelector('details')).toBeNull();
		expect(shadow.querySelector('.chart svg[role="img"]')).toBeTruthy();
		const scoreRows =
			table.shadowRoot!.querySelectorAll<HTMLTableRowElement>('tbody:first-of-type tr');
		const firstFold = scoreRows[1]!;
		expect(firstFold.cells[2]).toHaveTextContent(
			format.percent(element.series[1]!.values[0]!.score)
		);
		expect(firstFold.cells[3]).toHaveTextContent('No per-fold value');
		expect(table.shadowRoot!.querySelector('tbody:nth-of-type(2) tr')?.textContent).toContain(
			format.percent(element.baselines[0]!.value)
		);
		expect(table.shadowRoot!.querySelector('tbody:last-of-type')?.textContent).toContain(
			element.series[0]!.values[0]!.timingLabel
		);
	}
};
