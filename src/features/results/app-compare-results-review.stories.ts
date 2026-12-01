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

/** Aligned evaluations, including the expandable Overview, pair analysis and importance. */
export const Aligned: Story = {
	play: async ({ canvasElement }) => {
		const root = await reviewRoot(canvasElement);
		const page = within(root as unknown as HTMLElement);
		const overview = page.getByRole('region', { name: /^Overview$/ });
		const toggle = within(overview).getByRole('button', { name: 'Show details for Overview' });
		const table = within(overview).getByRole('table');
		await expect(within(table).getByText('Probability Quality')).not.toBeVisible();
		await userEvent.click(toggle);
		await expect(within(table).getByText('Probability Quality')).toBeVisible();
		await userEvent.click(toggle);

		const selector = page.getByRole('group', { name: 'Select Models to Compare' });
		const checkboxes = within(selector).getAllByRole('checkbox');
		for (const box of checkboxes.slice(2, 9)) await userEvent.click(box);
		const limit = within(selector).getByText(/Select eight models or fewer/, {
			selector: '.notification-text'
		});
		await expect(limit).toBeVisible();
		for (const box of checkboxes.slice(2, 9)) await userEvent.click(box);
		await expect(limit).not.toBeVisible();
		canvasElement.ownerDocument.defaultView?.scrollTo(0, 0);
	}
};

/** Mixed evaluation protocols and unavailable paired analyses. */
export const MixedProtocols: Story = {
	args: { scenario: 'mixed' },
	play: async ({ canvasElement }) => {
		const page = within((await reviewRoot(canvasElement)) as unknown as HTMLElement);
		await expect(
			page.getByText('Unavailable · This analysis needs matching Cross-Validation folds.')
		).toBeVisible();
		await expect(
			page.getByRole('button', { name: 'Show details for Practical Equivalence' })
		).toBeDisabled();
	}
};

/** Binary counts, many-class filtering, retries and feature-list expansion. */
export const ComparisonStates: Story = {
	args: { scenario: 'states' },
	play: async ({ canvasElement }) => {
		const page = within((await reviewRoot(canvasElement)) as unknown as HTMLElement);
		const more = page.getByRole('button', { name: 'Show all 16 features' });
		await userEvent.click(more);
		await expect(more).toHaveAccessibleName('Show first 15 features');
		await userEvent.click(more);
		canvasElement.ownerDocument.defaultView?.scrollTo(0, 0);
	}
};
