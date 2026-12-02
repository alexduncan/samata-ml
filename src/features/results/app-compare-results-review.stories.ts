import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, within } from 'storybook/test';
import type {
	AppCompareResultsReview,
	ComparisonReviewScenario
} from '../../../.storybook/fixtures/compare-results-review';
import '../../../.storybook/fixtures/compare-results-review';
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
	beforeEach: () => {
		const previous = { state: $appState.get(), route: $route.get() };
		$appState.set(createSidebarFixture('models'));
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

/** Aligned evaluations, including the expandable Overview, pair analysis and importance. */
export const Aligned: Story = {
	name: 'MCR-C01–C05 · Aligned',
	play: async ({ canvasElement }) => {
		const root = await reviewRoot(canvasElement);
		const page = within(root as unknown as HTMLElement);
		const overview = page.getByRole('region', { name: 'Overview' });
		const toggle = within(overview).getByRole('button', { name: 'Show details for Overview' });
		const overviewTable = componentRoot(overview, 'app-comparison-metric-table');
		const table = within(overviewTable).getByRole('table');
		const balancedAccuracy = within(table).getByRole('rowheader', {
			name: 'Balanced accuracy'
		});
		await expect(within(table).queryByText('Probability Quality')).toBeNull();
		await userEvent.click(toggle);
		await expect(within(table).getByText('Probability Quality')).toBeVisible();
		await expect(within(table).getByRole('rowheader', { name: 'Balanced accuracy' })).toBe(
			balancedAccuracy
		);
		await userEvent.click(toggle);
		await expect(within(overviewTable).getByRole('table')).toBe(table);

		const selector = componentRoot(root, 'app-comparison-model-selector');
		const choices = within(selector).getAllByRole('checkbox');
		for (const box of choices.slice(2, 8)) await userEvent.click(box);
		await userEvent.click(choices[8]!);
		await userEvent.click(choices[9]!);
		await expect(
			within(selector).getByText(/Select eight models or fewer/, {
				selector: '.notification-text'
			})
		).toBeVisible();
		await expect(within(table).queryByRole('columnheader', { name: /Bernoulli/ })).toBeNull();
		await userEvent.click(choices[9]!);
		await expect(
			within(selector).getByText(/Select eight models or fewer/, {
				selector: '.notification-text'
			})
		).toBeVisible();
		await userEvent.click(choices[8]!);
		await expect(
			within(selector).queryByText(/Select eight models or fewer/, {
				selector: '.notification-text'
			})
		).toBeNull();
		for (const box of choices.slice(2, 8)) await userEvent.click(box);

		const picker = componentRoot(root, 'app-model-pair-picker');
		const swap = within(picker).getByRole('button', { name: 'Swap' });
		await expect(
			within(picker).getByRole('group', { name: 'Models to compare' })
		).toBeVisible();
		await userEvent.click(swap);
		await expect(within(picker).getByRole('combobox', { name: 'Model A' })).toHaveValue('2');
		await userEvent.click(swap);
		await expect(within(picker).getByRole('combobox', { name: 'Model A' })).toHaveValue('1');

		const folds = page.getByRole('button', { name: 'Show details for Fold Scores' });
		await userEvent.click(folds);
		const chart = componentRoot(root, 'app-fold-strip');
		const chartTable = componentRoot(chart, 'app-comparison-metric-table');
		await expect(within(chartTable).getByRole('rowheader', { name: 'Mean' })).toBeVisible();
		await userEvent.click(folds);
		await expect(root.querySelector('app-fold-strip')).toBeNull();

		const agreement = page.getByRole('region', { name: 'Instance Agreement' });
		await expect(within(agreement).getByText('85%')).toBeVisible();
		await expect(
			within(agreement).getByText('6 matched rows were missed by every model.')
		).toBeVisible();
		const help = within(agreement).getByRole('link', {
			name: 'Understand metric for instance agreement'
		});
		help.focus();
		await userEvent.keyboard('{Enter}');
		const helpFixture = root.querySelector<HTMLDetailsElement>('#instance-agreement-help')!;
		await expect(helpFixture).toHaveAttribute('open');
		helpFixture.open = false;
		canvasElement.ownerDocument.defaultView?.scrollTo(0, 0);
	}
};

/** Mixed evaluation protocols and unavailable paired analyses. */
export const MixedProtocols: Story = {
	name: 'MCR-C04 · Mixed Protocols',
	args: { scenario: 'mixed' },
	play: async ({ canvasElement }) => {
		const root = await reviewRoot(canvasElement);
		const page = within(root as unknown as HTMLElement);
		const table = componentRoot(root, 'app-comparison-metric-table');
		await expect(within(table).getByText('One-Shot · test split')).toBeVisible();
		await expect(within(table).getByText('Cross-Validation · pooled held-out')).toBeVisible();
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

/** Binary counts, many-class filtering, retries and feature-list expansion. */
export const ComparisonStates: Story = {
	name: 'MCR-C04 · Comparison States',
	args: { scenario: 'states' },
	play: async ({ canvasElement }) => {
		const root = await reviewRoot(canvasElement);
		const page = within(root as unknown as HTMLElement);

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
		const analysis = componentRoot(root, 'app-rope-bar');
		await userEvent.click(within(analysis).getByRole('button', { name: 'Retry analysis' }));
		const loading = within(analysis).getAllByText('Analysing paired folds…');
		await expect(
			loading.some((message) => message.getAttribute('aria-live') === 'polite')
		).toBe(true);
		await userEvent.click(equivalence);

		const importance = page.getByRole('button', {
			name: 'Show details for Feature Importance'
		});
		await userEvent.click(importance);
		const chart = componentRoot(root, 'app-importance-comparison');
		const more = within(chart).getByRole('button', { name: 'Show all 16 features' });
		await expect(more).toHaveClass('btn-small');
		await userEvent.click(more);
		await expect(more).toHaveAccessibleName('Show first 15 features');
		await userEvent.click(more);
		await userEvent.click(importance);
		canvasElement.ownerDocument.defaultView?.scrollTo(0, 0);
	}
};
