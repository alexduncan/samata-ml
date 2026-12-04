import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import {
	breastCancerOneShot,
	irisCrossValidation
} from '../../../tests/fixtures/results/evaluations';
import { withLongLabels } from '../../../tests/fixtures/results/variants';
import { germanCreditModels } from '../../../.storybook/fixtures/compare-results-evidence';
import { $appState } from '../../stores/app.store';
import {
	$modelResults,
	currentResultIdentity,
	type ModelResultsStatus
} from '../../stores/model-results.store';
import { DEFAULT_ONE_SHOT_SETUP, INITIAL_APP_STATE, type ModelRecord } from '../../types/state';
import './app-results-view';

type StoryState =
	| 'blocked'
	| 'ready'
	| 'one-shot'
	| 'loading'
	| 'legacy'
	| 'lost'
	| 'error'
	| 'incompatible'
	| 'mixed'
	| 'long';

function seed(state: StoryState): () => void {
	const previous = { app: $appState.get(), results: $modelResults.get() };
	const resourceStatus: ModelResultsStatus =
		state === 'loading' || state === 'legacy' || state === 'lost' || state === 'error'
			? state
			: 'ready';
	const models: ModelRecord[] =
		state !== 'blocked'
			? [1, 2].map((num) => ({
					num,
					createdAt: num,
					status: 'trained',
					completedSteps: [
						'choose-model',
						'select-features',
						'configure-model',
						'configure-training',
						'training',
						'results'
					],
					modelId: 'logistic-regression',
					features: ['petal length'],
					modelOptions: {},
					hyperparameters: { mode: 'manual', values: {} },
					multiclass: null,
					trainingSetup: DEFAULT_ONE_SHOT_SETUP,
					progress: null,
					resultRevision: `story-${num}`,
					error: null,
					timings: null,
					durationMs: 2100,
					metrics: null,
					ui: {}
				}))
			: [];
	$appState.set({
		...structuredClone(INITIAL_APP_STATE),
		onboarding: { welcomeDismissed: true, betaTelemetryAccepted: false },
		dataset: {
			id: state === 'mixed' ? 'german-credit' : 'iris',
			name: state === 'mixed' ? 'German Credit Risk' : 'Iris',
			source: 'sample',
			rowCount: 150,
			columns: [
				{ name: 'petal length', type: 'numeric', missingCount: 0 },
				{ name: 'class', type: 'categorical', missingCount: 0 }
			]
		},
		target: 'class',
		models,
		nextModelNum: models.length + 1
	});
	$modelResults.set(
		Object.fromEntries(
			models.map(({ num }) => [
				num,
				{
					identity: currentResultIdentity(num)!,
					status: resourceStatus,
					evaluation: ['loading', 'legacy', 'lost', 'error'].includes(state)
						? null
						: state === 'mixed'
							? germanCreditModels[num === 1 ? 5 : 1]!.evaluation
							: state === 'one-shot'
								? breastCancerOneShot()
								: state === 'long'
									? withLongLabels(irisCrossValidation())
									: state === 'incompatible' && num === 2
										? {
												...irisCrossValidation(),
												partitionFingerprint: 'b'.repeat(64)
											}
										: irisCrossValidation(),
					error: state === 'error' ? 'Read failed' : ''
				}
			])
		)
	);
	return () => {
		$appState.set(previous.app);
		$modelResults.set(previous.results);
	};
}

const meta = {
	title: 'Results/Compare results',
	component: 'app-results-view',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: __SAMATA_STORYBOOK_A11Y_TEST__ },
		docs: {
			description: {
				component:
					'Do compare models evaluated on the same rows and inspect the measures together. Do not treat one metric as an automatic winner.'
			}
		}
	},
	render: () => html`<app-results-view></app-results-view>`
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

async function expectTermsAbsent({ canvasElement }: { canvasElement: HTMLElement }) {
	const view = canvasElement.querySelector('app-results-view')!;
	await view.updateComplete;
	expect(view.shadowRoot!.querySelector('.terms-disclosure')).toBeNull();
}

/** Two saved cross-validation evaluations. */
export const Populated: Story = {
	beforeEach: () => seed('ready'),
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-results-view')!;
		await waitFor(() =>
			expect(
				view.shadowRoot!.querySelector('#instance-agreement .metric-tile')
			).not.toBeNull()
		);
		const overview = view.shadowRoot!.querySelector('#overview')!;
		const table = overview.querySelector('app-comparison-metric-table')!;
		const toggle = overview.querySelector('button')!;
		await userEvent.click(toggle);
		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(table.shadowRoot!.textContent).toContain('Probability Quality');
		await userEvent.click(toggle);
		expect(overview.querySelector('app-comparison-metric-table')).toBe(table);
		expect(table.shadowRoot!.textContent).not.toContain('Probability Quality');
		expect(view.shadowRoot!.querySelector('.comparison-terms')).toBeNull();
		expect(
			view.shadowRoot!.querySelector('#instance-agreement .metric-tile-label')
		).toHaveTextContent('Matched rows all selected models classified correctly');
		const importance = view.shadowRoot!.querySelector('app-importance-comparison')!;
		expect(importance.closest('section')?.querySelector('h2')?.textContent).toBe(
			'Feature Importance'
		);
		await importance.whenSettled();
		expect(importance.shadowRoot!.querySelector('svg[role="img"]')).not.toBeNull();
	}
};
/** Fewer than two models have been trained. */
export const Blocked: Story = { beforeEach: () => seed('blocked'), play: expectTermsAbsent };
/** One-Shot results explain why paired-fold analysis is unavailable. */
export const OneShot: Story = { beforeEach: () => seed('one-shot') };
/** The saved evaluations are loading. */
export const Loading: Story = { beforeEach: () => seed('loading'), play: expectTermsAbsent };
/** The saved evaluations predate detailed results. */
export const Legacy: Story = { beforeEach: () => seed('legacy'), play: expectTermsAbsent };
/** The saved evaluations have been lost. */
export const Lost: Story = { beforeEach: () => seed('lost'), play: expectTermsAbsent };
/** An evaluation could not be read. */
export const ReadError: Story = { beforeEach: () => seed('error'), play: expectTermsAbsent };
/** Distinct saved partition fingerprints leave the held-out model scores visible. */
export const Incompatible: Story = {
	beforeEach: () => seed('incompatible')
};
/** Mixed protocols retain individual scores and withhold best-value marks. */
export const MixedProtocols: Story = {
	beforeEach: () => seed('mixed'),
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-results-view')!;
		await waitFor(() => {
			const table = view.shadowRoot?.querySelector('#overview app-comparison-metric-table');
			expect(table?.shadowRoot?.textContent).toContain('One-Shot · test split');
			expect(table?.shadowRoot?.textContent).toContain('Cross-Validation · pooled held-out');
			expect(table?.shadowRoot?.querySelector('.best')).toBeNull();
		});
	}
};
/** Long class labels remain available in tables. */
export const LongLabels: Story = {
	beforeEach: () => seed('long'),
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-results-view')!;
		await waitFor(() =>
			expect(view.shadowRoot!.querySelector('.metric-tile-label')).not.toBeNull()
		);
		expect(view.shadowRoot!.querySelector('.comparison-terms')).toBeNull();
	}
};
/** The comparison in right-to-left layout. */
export const RTL: Story = {
	beforeEach: () => seed('ready'),
	render: () => html`<div dir="rtl"><app-results-view></app-results-view></div>`,
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-results-view')!;
		await waitFor(() => expect(view.shadowRoot!.querySelector('.metric-tiles')).not.toBeNull());
		expect(getComputedStyle(view.shadowRoot!.querySelector('.metric-tiles')!).direction).toBe(
			'rtl'
		);
		const guide = view.shadowRoot!.querySelector('a[href="/help/metrics/comparing-models"]');
		expect(guide).toHaveAccessibleName('Comparing models');
		expect(guide).toHaveAccessibleDescription(
			'Check which results can be compared and decide whether a difference is large enough to matter to you.'
		);
	}
};
