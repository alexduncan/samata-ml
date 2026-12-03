import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, fn, userEvent, waitFor } from 'storybook/test';
import {
	breastCancerOneShot,
	irisCrossValidation,
	manyClasses
} from '../../../tests/fixtures/results/evaluations';
import { englishConfusionMatrixLabels } from '../../../tests/fixtures/results/labels';
import { withPooledConfusion } from '../../../tests/fixtures/results/variants';
import type { StoredEvaluation } from '../../types/model-evaluation';
import type { AppConfusionMatrix, NumberedConfusionMatrixLabels } from './app-confusion-matrix';
import './app-confusion-matrix';
import { createResultNumberFormatter } from './result-metric-value';
import {
	buildConfusionMatrixView,
	createResultsFormatters,
	type NumberFormatter
} from './results-view-model';

const numberFormatter: NumberFormatter = {
	number: (value, options) => new Intl.NumberFormat('en-GB', options).format(value)
};
const format = createResultsFormatters(numberFormatter);
const rowUnit = (count: number) => (count === 1 ? 'row' : 'rows');
const exactNumber = createResultNumberFormatter(
	numberFormatter,
	{
		notApplicable: 'Not available',
		noUnits: 'No units',
		percentUnit: 'percent',
		shortPercentagePoints: 'pp',
		percentagePoints: (count) => (count === 1 ? 'percentage point' : 'percentage points'),
		rowUnit,
		secondUnit: (count) => (count === 1 ? 'second' : 'seconds')
	},
	'en-GB'
);
const numberedLabels: NumberedConfusionMatrixLabels = {
	model: { num: '1', label: 'Logistic Regression', color: 'blue' },
	caption: (view) =>
		view.scope === 'test'
			? 'Confusion Matrix from the Held-out Test Split'
			: 'Confusion Matrix from Pooled Held-out Rows',
	actualClass: 'Actual Class',
	predictedClass: 'Predicted Class',
	positive: (label) => `Positive (${label})`,
	negative: (label) => `Negative (${label})`,
	outcomes: ['True Positive', 'False Negative', 'False Positive', 'True Negative'],
	prediction: (actual, predicted, correct) =>
		`Actual ${actual}, predicted ${predicted} (${correct ? 'correct' : 'incorrect'})`,
	support: (count) => `n = ${count}`,
	count: (count, value) => `(${count} ${rowUnit(value)})`,
	undefinedShare: 'Undefined',
	noSupport: 'No held-out rows for this actual class.',
	unavailable: 'Confusion matrix unavailable for this saved evaluation.',
	countLegend: 'Rows',
	shareLegend: 'Share of actual class',
	formatNumber: numberFormatter.number,
	formatShare: (value) => (value > 0 && value < 0.001 ? '<0.1%' : format.percent(value)),
	exactValue: (name, value, unit) => {
		const result = exactNumber(value, unit);
		return result.kind === 'number' ? { name, ...result.exact } : result.text;
	}
};

interface MatrixArgs {
	evaluation: StoredEvaluation;
	longLabels?: boolean;
	dir?: 'ltr' | 'rtl';
	numbered?: boolean;
	narrow?: boolean;
	onFilter?: (event: Event) => void;
}

const meta = {
	title: 'Results/Confusion matrix',
	component: 'app-confusion-matrix',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Use the numbered presentation on the single-model results page. It shows counts for binary results and row shares with counts for multiclass results. Focus a value and use the arrow keys to inspect surrounding values. Use the true-class filter for evaluations with more than twenty classes.'
			}
		}
	},
	argTypes: { evaluation: { control: false }, onFilter: { control: false } },
	render: ({ evaluation, longLabels, dir = 'ltr', numbered, narrow, onFilter }: MatrixArgs) => {
		const wrapper = document.createElement('div');
		wrapper.dir = dir;
		if (narrow) wrapper.style.inlineSize = '20rem';
		const source = longLabels
			? {
					...evaluation,
					classLabels: evaluation.classLabels.map(
						(label) => `${String(label)} with an exceptionally long class name`
					)
				}
			: evaluation;
		const element = document.createElement('app-confusion-matrix');
		const presentation = numbered ? 'numbered' : 'default';
		element.labels = numbered
			? { ...englishConfusionMatrixLabels, numbered: numberedLabels }
			: englishConfusionMatrixLabels;
		element.matrix = buildConfusionMatrixView(source, null, format, presentation);
		// Like the connected parent, rebuild the view when the filter changes.
		element.addEventListener('app-confusion-filter-change', (event) => {
			onFilter?.(event);
			const { classFilter } = (event as CustomEvent<{ classFilter: number | null }>).detail;
			element.classFilter = classFilter;
			element.matrix = buildConfusionMatrixView(source, classFilter, format, presentation);
		});
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<MatrixArgs>;
export default meta;
type Story = StoryObj<MatrixArgs>;

/** Two classes, one test split. */
export const Binary: Story = { args: { evaluation: breastCancerOneShot() } };
/** Three classes pooled over five folds. */
export const Multiclass: Story = { args: { evaluation: irisCrossValidation() } };
/** Twenty-five classes: the filter picks one true class from twenty shown by default. */
export const ManyClasses: Story = {
	args: { evaluation: manyClasses(), onFilter: fn() },
	play: async ({ canvasElement, args }) => {
		const element = canvasElement.querySelector<AppConfusionMatrix>('app-confusion-matrix')!;
		await element.updateComplete;
		const rows = () => element.shadowRoot!.querySelectorAll('tbody tr').length;
		expect(rows()).toBe(20);
		const select = element.shadowRoot!.querySelector('select')!;
		await userEvent.selectOptions(select, '6');
		await waitFor(() => expect(rows()).toBe(1));
		expect(args.onFilter).toHaveBeenCalledTimes(1);
	}
};
/** Long class names wrap in headings and rows. */
export const LongLabel: Story = { args: { evaluation: irisCrossValidation(), longLabels: true } };
/** Logical layout under right-to-left direction. */
export const RTL: Story = { args: { evaluation: irisCrossValidation(), dir: 'rtl' } };

/** Numbered binary matrix uses the saved positive class and named outcomes. */
export const NumberedBinary: Story = {
	args: { evaluation: breastCancerOneShot(), numbered: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector<AppConfusionMatrix>('app-confusion-matrix')!;
		await element.updateComplete;
		const root = element.shadowRoot!;
		const cells = [...root.querySelectorAll<HTMLTableCellElement>('td[data-intensity]')];
		expect(cells.map((cell) => cell.querySelector('.confusion-label')?.textContent)).toEqual([
			'True Positive',
			'False Negative',
			'False Positive',
			'True Negative'
		]);
		expect(cells.map((cell) => cell.querySelector('.exact-value')?.textContent)).toEqual([
			'39',
			'4',
			'3',
			'68'
		]);
		expect(cells.at(-1)).toHaveAttribute(
			'headers',
			'actual-group actual-0 predicted-group predicted-0'
		);
		expect(cells[1]?.style.backgroundColor).toBe('rgb(227, 247, 245)');
		expect(cells[1]?.style.color).toBe('var(--model-swatch-ink)');
		expect(cells.at(-1)?.style.backgroundColor).toBe('rgb(37, 99, 235)');
		expect(cells.at(-1)?.style.color).toBe('var(--surface)');
		expect([...root.querySelectorAll('.legend span')].map((tick) => tick.textContent)).toEqual([
			'0',
			'34',
			'68'
		]);
		root.querySelector<HTMLElement>('#confusion-1-1')!.focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(root.activeElement).toHaveAttribute('id', 'confusion-1-0');
		expect(root.querySelector('#confusion-1-0-description .metric-units')).toHaveTextContent(
			'rows'
		);
	}
};

/** Numbered multiclass matrix distinguishes tiny shares, zero, and no held-out rows. */
export const NumberedMulticlass: Story = {
	args: {
		evaluation: withPooledConfusion(irisCrossValidation(), [2_000, 1, 0, 0, 25, 0, 0, 0, 0]),
		numbered: true
	},
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector<AppConfusionMatrix>('app-confusion-matrix')!;
		await element.updateComplete;
		const root = element.shadowRoot!;
		expect(root.querySelector('#confusion-0-1')).toHaveTextContent('<0.1%');
		expect(root.querySelector('#confusion-0-2')).toHaveTextContent('0%');
		expect(root.querySelector('#confusion-support-2')).toHaveTextContent('n = 0');
		const missing = root.querySelector('tbody tr:last-child td.is-undefined')!;
		expect(missing.querySelector('.confusion-value')).toHaveTextContent('Undefined');
		expect(missing).toHaveTextContent('No held-out rows for this actual class.');
		expect(missing.querySelector('.confusion-count')).toHaveTextContent('(0 rows)');
		expect(missing).not.toHaveAttribute('data-intensity');
		expect([...root.querySelectorAll('.legend span')].map((tick) => tick.textContent)).toEqual([
			'0%',
			'50%',
			'100%'
		]);
	}
};

/** The numbered filter keeps all predicted columns when a single actual class is selected. */
export const NumberedManyClasses: Story = {
	args: { evaluation: manyClasses(), numbered: true, onFilter: fn() },
	play: async ({ canvasElement, args }) => {
		const element = canvasElement.querySelector<AppConfusionMatrix>('app-confusion-matrix')!;
		await element.updateComplete;
		const root = element.shadowRoot!;
		expect(root.querySelectorAll('tbody tr')).toHaveLength(20);
		expect(root.querySelectorAll('thead th[scope="col"]')).toHaveLength(25);
		await userEvent.selectOptions(root.querySelector('select')!, '24');
		await waitFor(() => expect(root.querySelectorAll('tbody tr')).toHaveLength(1));
		expect(root.querySelector('tbody th[scope="row"]')).toHaveAttribute('id', 'actual-24');
		expect(root.querySelectorAll('thead th[scope="col"]')).toHaveLength(25);
		expect(root.querySelectorAll('.exact-value[tabindex="0"]')).toHaveLength(1);
		expect(args.onFilter).toHaveBeenCalledTimes(1);
	}
};

/** Long binary labels retain their full text in the narrow RTL layout. */
export const NumberedLongLabelRTL: Story = {
	args: {
		evaluation: breastCancerOneShot(),
		numbered: true,
		longLabels: true,
		narrow: true,
		dir: 'rtl'
	},
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector<AppConfusionMatrix>('app-confusion-matrix')!;
		await element.updateComplete;
		const root = element.shadowRoot!;
		const label = root.querySelector<HTMLElement>('#actual-1 span')!;
		const scroll = root.querySelector<HTMLElement>('.table-region')!;
		expect(label).toHaveTextContent(
			'Positive (Malignant with an exceptionally long class name)'
		);
		expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
		expect(getComputedStyle(label).direction).toBe('rtl');
		expect(scroll).toHaveAttribute('aria-labelledby', 'confusion-caption');
		expect(scroll.scrollWidth).toBeGreaterThan(scroll.clientWidth);
	}
};

/** A binary result without a saved positive class reports that the matrix is unavailable. */
export const NumberedUnavailable: Story = {
	args: { evaluation: { ...breastCancerOneShot(), positiveClassIndex: null }, numbered: true },
	play: async ({ canvasElement }) => {
		const element = canvasElement.querySelector<AppConfusionMatrix>('app-confusion-matrix')!;
		await element.updateComplete;
		expect(element.shadowRoot!.querySelector('p')).toHaveTextContent(
			numberedLabels.unavailable
		);
		expect(element.shadowRoot!.querySelector('table')).toBeNull();
	}
};
