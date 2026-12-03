import type {
	ComparisonMetricCell,
	ComparisonMetricRow
} from '../../../src/features/results/app-comparison-metric-table';
import '../../../src/features/results/app-comparison-metric-table';

const table = document.createElement('app-comparison-metric-table');
const columns = [
	{ id: 'model:1', label: 'Logistic Regression' },
	{ id: 'model:2', label: 'Decision Tree' },
	{ id: 'model:3', label: 'Support Vector Classifier' }
];
const unavailable: ComparisonMetricCell = { kind: 'unavailable', text: 'Unavailable' };

function number(text: string, exactText: string, mark?: string): ComparisonMetricCell {
	return { kind: 'number', text, exactText, mark };
}

function row(
	id: string,
	label: string,
	values: readonly ComparisonMetricCell[]
): ComparisonMetricRow {
	return {
		id,
		label,
		cells: Object.fromEntries(
			columns.map(({ id }, index) => [id, values[index] ?? unavailable])
		)
	};
}

const overview = {
	id: 'summary',
	heading: null,
	rows: [
		row('score', 'Balanced accuracy', [
			number('89%', 'Balanced accuracy: 89.1234%', 'Highest comparable value'),
			number('74%', 'Balanced accuracy: 74.0234%'),
			number('81%', 'Balanced accuracy: 81.4123%')
		]),
		row('ece', 'Expected calibration error', [number('0%', 'Expected calibration error: 0%')])
	]
};
const details = {
	id: 'details',
	heading: 'More measures',
	rows: [
		row('gap', 'Train–test gap', [
			number('3.19 pp', 'Train–test gap: 3.187526 percentage points'),
			number('4.29 pp', 'Train–test gap: 4.290357 percentage points')
		]),
		row('time', 'Fit time', [number('1.23 s', 'Fit time: 1.230004 seconds')]),
		row('mcc', 'Matthews correlation coefficient', [
			number('0.78', 'Matthews correlation coefficient: 0.784326 (no units)')
		])
	]
};

table.columns = columns;
table.groups = [overview, details];
table.caption = 'Held-out scores by model';
table.rowHeading = 'Measure';
const before = document.createElement('button');
before.textContent = 'Before table';
const after = document.createElement('button');
after.textContent = 'After table';
document.querySelector('#column')!.append(before, table, after);
await table.updateComplete;
Object.assign(window, { comparisonTooltipFixture: true });
