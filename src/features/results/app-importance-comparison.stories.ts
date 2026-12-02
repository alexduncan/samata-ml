import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import {
	englishImportanceLabels,
	importanceFormatters
} from '../../../tests/fixtures/results/labels';
import {
	importanceScenario,
	type ImportanceScenario
} from '../../../tests/fixtures/results/importance-scenarios';
import type { ImportanceSort } from '../../types/state';
import type {
	ComparisonMetricCell,
	ComparisonMetricTableData
} from './app-comparison-metric-table';
import type { AppImportanceComparison } from './app-importance-comparison';
import './app-importance-comparison';
import {
	buildImportanceComparison,
	type ImportanceCell,
	type ImportanceComparisonView
} from './importance-comparison-view-model';

interface ImportanceArgs {
	scenario: ImportanceScenario;
	sort?: ImportanceSort;
	share?: boolean;
	showAll?: boolean;
	dir?: 'ltr' | 'rtl';
	directTable?: boolean;
}

function modelsForStory(scenario: ImportanceScenario, directTable: boolean) {
	const models = importanceScenario(scenario);
	if (scenario !== 'many-features' || !directTable) return models;
	return models.map((model, index) => {
		const block = model.evaluation.featureImportance!;
		const features = block.features.filter(
			(feature) => feature <= 'feature 16' && (index === 0 || feature !== 'feature 02')
		);
		return {
			...model,
			evaluation: {
				...model.evaluation,
				featureImportance: {
					...block,
					features,
					partitions: block.partitions.map((partition) => ({
						...partition,
						importances: Float64Array.from(
							features.flatMap((feature) => {
								const offset = block.features.indexOf(feature) * partition.nRepeats;
								return Array.from(
									partition.importances.subarray(
										offset,
										offset + partition.nRepeats
									),
									(value) => {
										if (feature === 'feature 01') return 0;
										if (feature === 'feature 16') return -Math.abs(value);
										return value;
									}
								);
							})
						)
					}))
				}
			}
		};
	});
}

function importanceTable(
	view: ImportanceComparisonView,
	share: boolean
): ComparisonMetricTableData {
	const labels = englishImportanceLabels;
	const { formatRank, formatShare, formatDrop, formatSpread } = importanceFormatters;
	const single = view.evaluatedOn === 'single-holdout';
	const measureRows: {
		id: string;
		label: string;
		read: (cell: ImportanceCell) => string | null;
	}[] = [
		{
			id: 'rank',
			label: labels.rank,
			read: (cell) => (cell.rank === null ? null : formatRank(cell.rank))
		},
		{ id: 'drop', label: labels.drop, read: (cell) => formatDrop(cell.meanImportance) },
		{
			id: 'spread',
			label: single ? labels.shuffleNoiseCol : labels.variationCol,
			read: (cell) =>
				single
					? formatSpread(cell.monteCarloSe)
					: cell.sdAcrossFolds === null
						? null
						: formatSpread(cell.sdAcrossFolds)
		},
		{
			id: 'hurt',
			label: labels.hurt,
			read: (cell) => labels.hurtIn(cell.positiveFolds, cell.folds)
		}
	];
	if (share) {
		measureRows.push({
			id: 'share',
			label: labels.shareCol,
			read: (cell) => (cell.share === null ? null : formatShare(cell.share))
		});
	}
	return {
		caption: labels.tableCaption,
		rowHeading: 'Feature and statistic',
		columns: view.models.map((model) => ({
			id: `model:${model.num}`,
			label: model.label,
			swatch: { num: model.num, color: model.modelColor }
		})),
		groups: view.rows.map((row) => ({
			id: row.feature,
			heading: row.feature,
			rows: [
				...measureRows,
				{
					id: 'note',
					label: labels.note,
					read: (cell: ImportanceCell) =>
						cell.meanImportance < 0
							? row.disagreement
								? labels.noEffectAndDisagreement
								: labels.noEffectNote
							: row.disagreement
								? labels.disagreementNote
								: labels.noneNote
				}
			].map((measure) => ({
				id: measure.id,
				label: measure.label,
				cells: Object.fromEntries(
					view.models.map((model, index): [string, ComparisonMetricCell] => {
						const cell = row.cells[index];
						const id = `model:${model.num}`;
						if (!cell)
							return [id, { kind: 'unavailable', text: labels.notUsedByModel }];
						const text = measure.read(cell);
						if (text === null)
							return [
								id,
								{
									kind: 'unavailable',
									text:
										measure.id === 'share'
											? labels.noPositiveShareCell
											: labels.unavailableCell
								}
							];
						return [id, { kind: measure.id === 'note' ? 'text' : 'number', text }];
					})
				)
			}))
		}))
	};
}

const meta = {
	title: 'Results/Importance comparison',
	component: 'app-importance-comparison',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do show one dot per model for each raw column, keep the zero line and the data table, and say what the whiskers mean. Do list every selected model in the legend, including models that are not compared. Don’t compare a model that does not beat guessing, and don’t draw a confidence interval.'
			}
		}
	},
	argTypes: {
		scenario: { control: 'select' },
		dir: { control: 'radio', options: ['ltr', 'rtl'] }
	},
	render: ({
		scenario,
		sort = 'average',
		share = false,
		showAll = false,
		dir = 'ltr',
		directTable = false
	}: ImportanceArgs) => {
		const wrapper = document.createElement('div');
		wrapper.dir = dir;
		const element = document.createElement('app-importance-comparison');
		const models = modelsForStory(scenario, directTable);
		const refresh = (): void => {
			const view = buildImportanceComparison(models, {
				sort: element.sort,
				share: element.share,
				showAll: element.showAll,
				ropeWidth: 0.01
			});
			element.view = view;
			element.comparisonTable =
				directTable && view ? importanceTable(view, element.share) : null;
		};
		element.labels = directTable
			? { ...englishImportanceLabels, chartLabel: 'Feature importance display' }
			: englishImportanceLabels;
		Object.assign(element, importanceFormatters);
		element.sort = sort;
		element.share = share;
		element.showAll = showAll;
		refresh();
		element.addEventListener('app-importance-sort-change', (event) => {
			element.sort = (event as CustomEvent<{ sort: ImportanceSort }>).detail.sort;
			refresh();
		});
		element.addEventListener('app-importance-share-change', (event) => {
			element.share = (event as CustomEvent<{ share: boolean }>).detail.share;
			refresh();
		});
		element.addEventListener('app-importance-show-all-change', (event) => {
			element.showAll = (event as CustomEvent<{ showAll: boolean }>).detail.showAll;
			refresh();
		});
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<ImportanceArgs>;
export default meta;
type Story = StoryObj<ImportanceArgs>;

async function settled(canvasElement: HTMLElement): Promise<AppImportanceComparison> {
	const element = canvasElement.querySelector<AppImportanceComparison>(
		'app-importance-comparison'
	)!;
	await element.whenSettled();
	return element;
}

/** Cross-validation with three models: whiskers show variation across folds. */
export const CrossValidation: Story = {
	args: { scenario: 'cross-validation' },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		await waitFor(() =>
			expect(element.shadowRoot!.querySelector('svg[role="img"]')).toBeTruthy()
		);
		expect(element.comparisonTable).toBeNull();
		expect(element.shadowRoot!.querySelector('details summary')).toHaveTextContent(
			englishImportanceLabels.showData
		);
	}
};
/** One held-out split: whiskers show shuffle noise and a note says so. */
export const OneShot: Story = { args: { scenario: 'one-shot' } };
/** Shares replace drops and the whiskers are removed. */
export const ShareMode: Story = { args: { scenario: 'cross-validation', share: true } };
/** More than 15 features show the top rows and a button for the rest. */
export const ManyFeatures: Story = {
	args: { scenario: 'many-features' },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		expect(element.shadowRoot!.querySelector('button.btn')?.textContent).toContain(
			'Show all 18 features'
		);
	}
};
/** Every row is charted once the learner asks for all features. */
export const ShowAll: Story = { args: { scenario: 'many-features', showAll: true } };
/** Models that are not compared stay in the legend with the reason. */
export const MixedStatuses: Story = { args: { scenario: 'mixed-status' } };
/** No model beats guessing. */
export const AllBelowBaseline: Story = { args: { scenario: 'all-below-baseline' } };
/** Every model predates feature importance or could not be measured. */
export const AllLegacyOrUnavailable: Story = { args: { scenario: 'all-legacy' } };
/** One compared model has no positive mean, so it has no shares and no dots. */
export const ShareModeOneWithoutShares: Story = {
	args: { scenario: 'one-no-positive-share', share: true }
};
/** No compared model has a positive mean, so only the empty state and data table remain. */
export const ShareModeNoShares: Story = {
	args: { scenario: 'no-positive-share', share: true },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		expect(element.shadowRoot!.querySelector('svg[role="img"]')).toBeNull();
		expect(element.shadowRoot!.querySelector('details')).toBeTruthy();
	}
};
/** Negative means sit left of zero in the shaded band and models can disagree. */
export const NegativeAndDisagreement: Story = {
	args: { scenario: 'negative-and-disagreement' }
};
/** A very long column name is truncated without losing the disagreement marker. */
export const LongLabel: Story = { args: { scenario: 'long-label' } };
/** All ten model colours keep their own symbol. */
export const AllColours: Story = { args: { scenario: 'all-colours' } };
/** Logical layout under right-to-left direction. */
export const RTL: Story = { args: { scenario: 'cross-validation', dir: 'rtl' } };

/** Direct comparison evidence retains every feature and follows sorting and share controls. */
export const DirectData: Story = {
	name: 'MCR-C04 Feature importance with direct data',
	args: { scenario: 'many-features', directTable: true },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const shadow = element.shadowRoot!;
		const table = shadow.querySelector('app-comparison-metric-table')!;
		await table.updateComplete;
		const details = table.shadowRoot!;
		expect(shadow.querySelector('details')).toBeNull();
		expect(shadow.querySelector('fieldset legend')).toHaveTextContent(
			'Feature importance display'
		);
		expect(shadow.querySelector('button.btn-small')).toHaveTextContent('Show all 16 features');
		expect(details.querySelectorAll('tbody')).toHaveLength(16);
		expect(details.querySelector('tbody')).toHaveTextContent('Rank');
		expect(details.querySelector('tbody')).toHaveTextContent('Variation');
		expect(details.querySelector('table')).toHaveTextContent('Not used by this model');
		expect(details.querySelector('table')).toHaveTextContent('+0.0');
		expect(details.querySelector('table')).toHaveTextContent('−');
		const order = shadow.querySelector('select')!;
		await userEvent.selectOptions(order, 'alphabetical');
		await element.whenSettled();
		await table.updateComplete;
		expect(details.querySelector('tbody th[scope="rowgroup"]')).toHaveTextContent('feature 01');
		const share = shadow.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
		await userEvent.click(share);
		await element.whenSettled();
		await table.updateComplete;
		expect(shadow.querySelector('#chart-desc')).toHaveTextContent('as shares');
		expect(details.querySelector('tbody')).toHaveTextContent('Share');
		await userEvent.click(share);
		await userEvent.selectOptions(order, 'average');
	}
};

/** Eligible models keep their evidence when none has a positive share to plot. */
export const DirectDataNoShares: Story = {
	name: 'MCR-C04 Feature importance evidence without positive shares',
	args: { scenario: 'no-positive-share', share: true, directTable: true },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const shadow = element.shadowRoot!;
		const table = shadow.querySelector('app-comparison-metric-table')!;
		await table.updateComplete;
		expect(shadow.querySelector('.chart svg[role="img"]')).toBeNull();
		expect(shadow.querySelector('details')).toBeNull();
		expect(shadow.querySelector('fieldset + p + p')).toHaveTextContent(
			englishImportanceLabels.noPositiveShareEmpty
		);
		expect(table.shadowRoot!.querySelector('table')).toHaveTextContent('No share');
	}
};
