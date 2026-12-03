import '../../../src/features/results/app-comparison-model-selector';
import '../../../src/features/results/app-comparison-metric-table';
import '../../../src/features/results/app-model-pair-picker';

const root = document.getElementById('column')!;
const colours = [
	'amber',
	'sky',
	'olive',
	'neutral',
	'blue',
	'teal',
	'purple',
	'red',
	'green'
] as const;
const models = Array.from({ length: 11 }, (_, index) => ({
	num: index + 1,
	label: `Model ${index + 1}`,
	color: colours[index % colours.length]!,
	...(index === 10 ? { unavailableReason: 'Saved result unavailable' } : {})
}));
const controls = document.createElement('app-comparison-model-selector');
controls.models = models;
controls.selected = [1, 2, 3, 4, 5, 6, 7, 8];
controls.labels = { models: 'Models to compare', limit: 'Select up to eight models.' };
controls.addEventListener('app-comparison-selection-change', (event) => {
	controls.selected = (event as CustomEvent<{ selected: number[] }>).detail.selected;
});

const pair = document.createElement('app-model-pair-picker');
pair.models = models.slice(0, 2);
pair.pairA = 1;
pair.pairB = 2;
pair.labels = {
	legend: 'Models to compare',
	modelA: 'Model A',
	modelB: 'Model B',
	swap: 'Swap models A and B',
	order: 'Model A is Model 1; Model B is Model 2.'
};
pair.addEventListener('app-model-pair-change', (event) => {
	const detail = (event as CustomEvent<{ pairA: number; pairB: number }>).detail;
	pair.pairA = detail.pairA;
	pair.pairB = detail.pairB;
	pair.labels = {
		...pair.labels,
		order: `Model A is Model ${detail.pairA}; Model B is Model ${detail.pairB}.`
	};
});

const table = document.createElement('app-comparison-metric-table');
table.caption = 'Comparison of models';
table.rowHeading = 'Metric';
table.columns = models.slice(0, 2).map((model) => ({
	id: `model:${model.num}`,
	label: model.label,
	swatch: model
}));
table.groups = [
	{
		id: 'classification',
		heading: 'Classification Performance',
		rows: [
			{
				id: 'balancedAccuracy',
				label: 'Balanced accuracy',
				cells: {
					'model:1': {
						kind: 'number',
						text: '80%',
						exactText: 'Balanced accuracy: 80.04%'
					},
					'model:2': { kind: 'unavailable', text: 'Unavailable' }
				}
			}
		]
	}
];
root.append(controls, pair, table);
Object.assign(window, { summaryFixture: true });
