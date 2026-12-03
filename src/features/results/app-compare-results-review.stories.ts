import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, within } from 'storybook/test';
import type {
	AppCompareResultsReview,
	ComparisonReviewScenario
} from '../../../.storybook/fixtures/compare-results-review';
import '../../../.storybook/fixtures/compare-results-review';
import { germanCreditModels } from '../../../.storybook/fixtures/compare-results-evidence';
import germanCredit from '../../../content/datasets/german-credit/descriptor';
import { createSidebarFixture } from '../../../tests/visual-parity/fixtures';
import { parseRoute } from '../../router/route-parser';
import { $route } from '../../router/router';
import { $appState } from '../../stores/app.store';

const meta = {
	title: 'Results/Compare Results review',
	tags: ['!autodocs'],
	parameters: { layout: 'fullscreen' },
	argTypes: { scenario: { control: false } },
	args: { scenario: 'aligned' as ComparisonReviewScenario },
	beforeEach: ({ args }) => {
		const previous = { state: $appState.get(), route: $route.get() };
		const state = createSidebarFixture('models');
		const records =
			args.scenario === 'aligned' ? germanCreditModels.slice(0, 5) : germanCreditModels;
		state.dataset = {
			id: 'sidebar-german-credit',
			source: 'sample',
			sampleId: 'german-credit',
			name: germanCredit.name,
			rowCount: 1_000,
			columns: germanCredit.columns.map(({ name, dataType }) => ({
				name,
				type: dataType,
				missingCount: 0
			}))
		};
		state.target = 'class';
		state.models = records.map((record) => ({
			...state.models[0]!,
			num: record.num,
			modelLabel: record.label,
			modelId: record.modelId,
			modelColor: record.modelColor,
			features: [...(record.evaluation.featureImportance?.features ?? [])]
		}));
		state.newModelNum = null;
		state.nextModelNum = records.length + 1;
		$appState.set(state);
		$route.set(parseRoute('/results'));
		return () => {
			$appState.set(previous.state);
			$route.set(previous.route);
		};
	},
	render: ({ scenario }) =>
		html`<app-compare-results-review .scenario=${scenario}></app-compare-results-review>`
} satisfies Meta<{ scenario: ComparisonReviewScenario }>;

export default meta;
type Story = StoryObj<{ scenario: ComparisonReviewScenario }>;

async function reviewRoot(canvasElement: HTMLElement) {
	const view = canvasElement.querySelector<AppCompareResultsReview>(
		'app-compare-results-review'
	)!;
	await view.updateComplete;
	return view.shadowRoot!;
}

function componentRoot(parent: ParentNode, tag: string) {
	const host = parent.querySelector(tag);
	if (!host?.shadowRoot) throw new Error(`Missing review component: ${tag}`);
	return host.shadowRoot as unknown as HTMLElement;
}

/** Matched German Credit Risk evaluations saved by the training workflow. */
export const Aligned: Story = {
	name: 'MCR-C18 · Aligned',
	play: async ({ canvasElement }) => {
		const root = await reviewRoot(canvasElement);
		const page = within(root.querySelector('main')!);
		await expect(root.querySelector('.review-context')).toBeNull();
		const overview = page.getByRole('region', { name: 'Overview' });
		const toggle = within(overview).getByRole('button', { name: 'Show details for Overview' });
		const overviewTable = componentRoot(overview, 'app-comparison-metric-table');
		const table = within(overviewTable).getByRole('table');
		await expect(
			Array.from(table.querySelectorAll('thead th .name'), (name) => name.textContent)
		).toEqual([
			'Logistic Regression',
			'Decision Tree',
			'Support Vector Classifier',
			'Gaussian Naive Bayes',
			'Multi-layer Perceptron'
		]);
		const classification = within(table).getByRole('rowheader', {
			name: 'Classification Performance'
		});
		await expect(classification).toBeVisible();
		const balancedAccuracy = within(table).getByRole('rowheader', {
			name: 'Balanced accuracy'
		});
		await expect(within(table).queryByRole('columnheader', { name: /baseline/i })).toBeNull();
		await expect(within(overview).queryByText('Best-value marks')).toBeNull();
		const highlighted = table.querySelector('td.best')!;
		await expect(highlighted).not.toHaveTextContent(/Best/i);
		await expect(highlighted).toHaveAccessibleDescription('Highest comparable value');
		await expect(highlighted.querySelector('.exact-value')).toHaveAccessibleDescription(
			/^Balanced accuracy \d+\.\d+ percent$/
		);
		await expect(highlighted).not.toHaveAttribute('title');
		await expect(
			within(overviewTable).queryByRole('button', { name: 'Show exact values' })
		).toBeNull();

		await expect(within(table).queryByText('Probability Quality')).toBeNull();
		await userEvent.click(toggle);
		await expect(within(table).getByText('Probability Quality')).toBeVisible();
		const logLoss = within(table).getByRole('rowheader', { name: 'Log loss' }).parentElement!;
		await expect(logLoss.querySelector('.exact-value')).toHaveAccessibleDescription(
			/ no units$/
		);
		await expect(logLoss.querySelector('.cell-note ui-tooltip')).toBeNull();
		await expect(within(table).getByRole('rowheader', { name: 'Balanced accuracy' })).toBe(
			balancedAccuracy
		);
		await userEvent.click(toggle);
		await expect(within(overviewTable).getByRole('table')).toBe(table);
		await expect(classification).toBeVisible();

		const picker = componentRoot(root, 'app-model-pair-picker');
		const swap = within(picker).getByRole('button', { name: 'Swap' });
		await userEvent.click(swap);
		await expect(within(picker).getByRole('combobox', { name: 'Model A' })).toHaveValue('2');
		await userEvent.click(swap);
		await expect(within(picker).getByRole('combobox', { name: 'Model A' })).toHaveValue('1');

		const fold = page.getByRole('region', { name: 'Fold Scores' });
		const chart = fold.querySelector('app-fold-strip');
		await expect(chart?.parentElement).toHaveClass('results-section-summary');
		await expect(chart?.series).toHaveLength(5);
		await expect(chart?.series[2]?.values).toHaveLength(4);
		const folds = within(fold).getByRole('button', { name: 'Show details for Fold Scores' });
		await userEvent.click(folds);
		const foldDetails = fold.querySelector('.results-section-details')!;
		await expect(
			foldDetails.querySelector(':scope > app-comparison-metric-table')
		).toBeTruthy();
		await expect(
			within(componentRoot(foldDetails, 'app-comparison-metric-table')).getByRole(
				'rowheader',
				{ name: 'Mean' }
			)
		).toBeVisible();
		await userEvent.click(folds);
		await expect(fold.querySelector('app-fold-strip')).toBe(chart);

		const classes = page.getByRole('region', { name: 'Class Errors' });
		await expect(classes.querySelector('app-class-error-bars')?.parentElement).toHaveClass(
			'results-section-summary'
		);

		const equivalence = page.getByRole('region', { name: 'Practical Equivalence' });
		await expect(equivalence.querySelector('app-rope-bar')?.parentElement).toHaveClass(
			'results-section-summary'
		);
		const openRope = within(equivalence).getByRole('button', {
			name: 'Show details for Practical Equivalence'
		});
		await userEvent.click(openRope);
		const ropeDetails = equivalence.querySelector('.results-section-details')!;
		await expect(
			ropeDetails.querySelector(':scope > app-comparison-metric-table')
		).toBeTruthy();
		await userEvent.click(openRope);

		const modelB = within(picker).getByRole('combobox', { name: 'Model B' });
		await userEvent.selectOptions(modelB, '3');
		const rope = equivalence.querySelector('app-rope-bar')!;
		await expect(rope.result).toBeNull();
		await expect(rope.status).toBe('unavailable');
		await userEvent.selectOptions(modelB, '2');
		await expect(rope.status).toBe('ready');

		const agreement = page.getByRole('region', { name: 'Instance Agreement' });
		await expect(agreement.querySelector('.metric-tile-value')).toHaveTextContent(/%/);
		const help = within(agreement).getByRole('link', {
			name: 'Understand Metric for instance agreement'
		});
		await expect(help).toHaveTextContent(/^Understand Metric$/);
		await expect(help).toHaveAttribute('href', '/help/metrics/instance-agreement');
		help.focus();
		await userEvent.keyboard('{Enter}');
		await expect(root.activeElement).toBe(help);
		await expect(root.querySelector('#instance-agreement-help')).toBeNull();

		const importance = page.getByRole('region', { name: 'Feature Importance' });
		const openImportance = within(importance).getByRole('button', {
			name: 'Show details for Feature Importance'
		});
		await userEvent.click(openImportance);
		const evidence = within(componentRoot(importance, 'app-comparison-metric-table'));
		const meanRow = evidence.getAllByRole('rowheader', { name: 'Mean drop' })[0]!
			.parentElement!;
		const mean = meanRow.querySelector('.exact-value')!;
		await expect(mean).toHaveTextContent(/ pp$/);
		await expect(mean).toHaveAccessibleDescription(/^Mean drop .* percentage points?$/);
		for (const label of ['Folds with a positive drop', 'Signal']) {
			const rows = evidence.getAllByRole('rowheader', { name: label });
			for (const row of rows) {
				for (const cell of row.parentElement!.querySelectorAll('td')) {
					await expect(cell).toHaveClass('cell-note');
					await expect(getComputedStyle(cell).textAlign).toBe('center');
				}
			}
		}
		await userEvent.click(openImportance);
		canvasElement.ownerDocument.defaultView?.scrollTo(0, 0);
	}
};

/** Actual One-Shot and Cross-Validation observations with incompatible pair evidence. */
export const MixedProtocols: Story = {
	name: 'MCR-C06–C09 · Mixed Protocols',
	args: { scenario: 'mixed' },
	play: async ({ canvasElement }) => {
		const root = await reviewRoot(canvasElement);
		const page = within(root.querySelector('main')!);
		const table = componentRoot(root, 'app-comparison-metric-table');
		await expect(within(table).getByText('One-Shot · test split')).toBeVisible();
		await expect(within(table).getByText('Cross-Validation · pooled held-out')).toBeVisible();
		await expect(root.querySelectorAll('app-importance-comparison')).toHaveLength(2);
		await expect(
			page.getByText('Unavailable · This analysis needs matching Cross-Validation folds.')
		).toBeVisible();
		await expect(
			page.getByRole('button', { name: 'Show details for Practical Equivalence' })
		).toBeDisabled();
		await expect(
			page.getByRole('button', { name: 'Show details for Pairwise Comparison' })
		).toBeDisabled();
	}
};

/** Real binary counts with synthetic many-class, selection and recovery examples. */
export const ComparisonStates: Story = {
	name: 'MCR-C06–C09 · Comparison States',
	args: { scenario: 'states' },
	play: async ({ canvasElement }) => {
		const root = await reviewRoot(canvasElement);
		const page = within(root.querySelector('main')!);

		const overview = page.getByRole('button', { name: 'Show details for Overview' });
		await userEvent.click(overview);
		const table = componentRoot(root, 'app-comparison-metric-table');
		await expect(
			within(table).getByRole('rowheader', { name: 'False positives' })
		).toBeVisible();
		await expect(
			within(table).getByRole('rowheader', { name: 'False negatives' })
		).toBeVisible();
		await userEvent.click(overview);

		const pair = page.getByRole('button', { name: 'Show details for Pairwise Comparison' });
		await userEvent.click(pair);
		const matrix = componentRoot(root, 'app-confusion-delta');
		const classes = within(matrix).getByRole('combobox', { name: 'Actual class' });
		await userEvent.selectOptions(classes, '1');
		await expect(classes).toHaveValue('1');
		await userEvent.selectOptions(classes, '');
		await userEvent.click(pair);

		const equivalence = page.getByRole('button', {
			name: 'Show details for Practical Equivalence'
		});
		await userEvent.click(equivalence);
		await userEvent.click(page.getByRole('button', { name: 'Retry analysis' }));
		const analysis = componentRoot(root, 'app-rope-bar');
		await expect(
			within(analysis).getAllByText('Analysing paired folds…').length
		).toBeGreaterThan(0);
		await userEvent.click(equivalence);

		const importance = page.getByRole('button', {
			name: 'Show details for Feature Importance'
		});
		const chart = root.querySelector('app-importance-comparison')!;
		await expect(chart.view?.shownRowCount).toBe(5);
		await userEvent.click(importance);
		await expect(chart.view?.shownRowCount).toBe(15);
		const more = page.getByRole('button', { name: 'Show all 20 features' });
		await expect(more).toHaveClass('btn-small');
		await userEvent.click(more);
		await expect(chart.view?.shownRowCount).toBe(20);
		await userEvent.click(importance);
		await expect(chart.view?.shownRowCount).toBe(5);
		await expect(root.querySelector('app-importance-comparison')).toBe(chart);
		await userEvent.click(importance);
		await expect(chart.view?.shownRowCount).toBe(20);
		await userEvent.click(more);
		await userEvent.click(importance);
		canvasElement.ownerDocument.defaultView?.scrollTo(0, 0);
	}
};
