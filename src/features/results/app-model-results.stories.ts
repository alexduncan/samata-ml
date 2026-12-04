import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { seedSampleDatasheet } from '../../../.storybook/fixtures/sample-datasheet';
import {
	breastCancerOneShot,
	divergentBinaryCrossValidation,
	importanceBlock,
	irisCrossValidation,
	manyClasses,
	svcBinaryNoProbabilities
} from '../../../tests/fixtures/results/evaluations';
import {
	withLongLabels,
	withPooledConfusion,
	withSchemaV1
} from '../../../tests/fixtures/results/variants';
import { $appState } from '../../stores/app.store';
import {
	$modelResults,
	currentResultIdentity,
	type ModelResultsStatus
} from '../../stores/model-results.store';
import {
	DEFAULT_ONE_SHOT_SETUP,
	INITIAL_APP_STATE,
	type ModelRecord,
	type PersistedAppState
} from '../../types/state';
import type { StoredEvaluation } from '../../types/model-evaluation';
import type { AppModelResults } from './app-model-results';
import './app-model-results';

function seed(
	status: ModelResultsStatus | 'untrained',
	evaluation: StoredEvaluation | null = null,
	targetType: 'categorical' | 'boolean' | 'text' = 'categorical',
	sample = { id: 'iris', name: 'Iris' }
): () => void {
	const previous = { app: $appState.get(), results: $modelResults.get() };
	const trained = status !== 'untrained';
	const model: ModelRecord = {
		num: 1,
		createdAt: 1,
		status: trained ? 'trained' : 'draft',
		completedSteps: trained
			? [
					'choose-model',
					'select-features',
					'configure-model',
					'configure-training',
					'training',
					'results'
				]
			: ['choose-model', 'select-features', 'configure-model', 'configure-training'],
		modelId: 'logistic-regression',
		features: ['petal length', 'petal width'],
		modelOptions: {},
		hyperparameters: { mode: 'manual', values: {} },
		multiclass: null,
		trainingSetup: DEFAULT_ONE_SHOT_SETUP,
		progress: null,
		resultRevision: trained ? 'story-run' : null,
		error: null,
		timings: null,
		durationMs: trained ? 2100 : null,
		metrics: null,
		ui: {}
	};
	const state: PersistedAppState = {
		...structuredClone(INITIAL_APP_STATE),
		onboarding: { welcomeDismissed: true, betaTelemetryAccepted: false },
		dataset: {
			id: 'iris',
			name: sample.name,
			source: 'sample',
			sampleId: sample.id,
			rowCount: 150,
			columns: [
				{ name: 'petal length', type: 'numeric', missingCount: 0 },
				{ name: 'petal width', type: 'numeric', missingCount: 0 },
				{ name: 'class', type: targetType, missingCount: 0 }
			]
		},
		target: 'class',
		models: [model],
		nextModelNum: 2
	};
	$appState.set(state);
	const identity = currentResultIdentity(1);
	if (trained && identity) {
		$modelResults.set({
			1: {
				identity,
				status,
				evaluation: status === 'ready' ? evaluation : null,
				error: status === 'error' ? 'read failed' : ''
			}
		});
	} else {
		$modelResults.set({});
	}
	return () => {
		$appState.set(previous.app);
		$modelResults.set(previous.results);
	};
}

const meta = {
	title: 'Results/Model results',
	component: 'app-model-results',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do read the headline first, then the spread, errors and probability views. Training Details offers the preview and model description. Sample datasets also offer a datasheet, which explains when a fresh direct download needs a connection. Train again when a result is legacy or lost. Don’t read one model’s scores as a comparison.'
			}
		}
	},
	render: () => html`<app-model-results model-num="1"></app-model-results>`
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

async function settled(canvasElement: HTMLElement): Promise<AppModelResults> {
	const element = canvasElement.querySelector<AppModelResults>('app-model-results')!;
	await element.whenSettled();
	return element;
}

function seedResultsDatasheet(options: Parameters<typeof seedSampleDatasheet>[0]): () => void {
	const restoreResources = seedSampleDatasheet(options);
	const restoreResults = seed('ready', irisCrossValidation(), 'categorical', {
		id: 'example',
		name: options.name ?? 'Example sample'
	});
	return () => {
		restoreResults();
		restoreResources();
	};
}

const checkDatasheetNotice =
	(showSource: boolean, showOffline: boolean) =>
	async ({ canvasElement }: { canvasElement: HTMLElement }) => {
		const element = await settled(canvasElement);
		const details = element.shadowRoot!.querySelector<HTMLDetailsElement>(
			'details.training-summary'
		)!;
		await userEvent.click(details.querySelector('summary')!);
		await userEvent.click(within(details).getByRole('button', { name: 'Datasheet' }));
		const host = element.shadowRoot!.querySelector('app-datasheet-dialog')!;
		await host.updateComplete;
		const dialog = within(host.shadowRoot!.querySelector('dialog')!);
		await expect(
			await dialog.findByText('Information about the example sample.')
		).toBeVisible();
		const source = dialog.queryByRole('link', { name: 'source.example.org' });
		const note = dialog.queryByText(
			'You appear to be offline. Reconnect to download this dataset.'
		);
		if (showSource) await expect(source).toBeVisible();
		else expect(source).toBeNull();
		if (showOffline) await expect(note).toBeVisible();
		else expect(note).toBeNull();
	};

/** Training Details opens a bundled sample's datasheet without a network notice. */
export const BundledDatasheet: Story = {
	beforeEach: () => seedResultsDatasheet({ origin: 'bundled', offline: true }),
	play: checkDatasheetNotice(false, false)
};

/** Training Details identifies the remote publisher while online. */
export const DirectDatasheet: Story = {
	beforeEach: () => seedResultsDatasheet({ origin: 'remote' }),
	play: checkDatasheetNotice(true, false)
};

/** A saved run opens the offline notice from its own Training Details in RTL. */
export const DirectDatasheetOffline: Story = {
	beforeEach: () =>
		seedResultsDatasheet({
			origin: 'remote',
			offline: true,
			rtl: true,
			name: 'An example sample with a longer name for the Training Details and datasheet headings'
		}),
	play: checkDatasheetNotice(true, true)
};

/** Binary target, One-Shot, with probabilities: every shared block. */
export const Binary: Story = {
	beforeEach: () => seed('ready', breastCancerOneShot()),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		await waitFor(() =>
			expect(element.shadowRoot!.querySelectorAll('section.results-section')).toHaveLength(6)
		);
		expect(element.shadowRoot!.querySelector('app-threshold-explorer')).not.toBeNull();
		expect(element.shadowRoot!.querySelector('.results-section-details')).toBeNull();
		expect(element.shadowRoot!.querySelector('.terms-disclosure')).toBeNull();
		expect(element.shadowRoot!.querySelectorAll('#overview .metric-tile')).toHaveLength(2);
		expect(element.shadowRoot!.querySelectorAll('#calibration .metric-tile')).toHaveLength(1);
	}
};

/** Boolean targets retain positive and negative outcomes. */
export const BooleanTarget: Story = {
	beforeEach: () =>
		seed('ready', { ...breastCancerOneShot(), classLabels: [false, true] }, 'boolean'),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const matrix = element.shadowRoot!.querySelector('app-confusion-matrix')!;
		await waitFor(() => expect(matrix.shadowRoot!.textContent).toContain('Positive (true)'));
	}
};

/** A cached result with an unverifiable target type uses saved class labels and named outcomes. */
export const UnknownTargetType: Story = {
	beforeEach: () => seed('ready', breastCancerOneShot(), 'text'),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const matrix = element.shadowRoot!.querySelector('app-confusion-matrix')!;
		await waitFor(() => expect(matrix.shadowRoot!.textContent).toContain('True Positive'));
		expect(matrix.shadowRoot!.textContent).not.toContain('Positive (');
	}
};

const oneShotImportance = (): StoredEvaluation => ({
	...breastCancerOneShot(),
	featureImportance: importanceBlock(['petal length', 'petal width'], [5])
});
/** One held-out split displays shuffle standard error. */
export const ImportanceOneShot: Story = { beforeEach: () => seed('ready', oneShotImportance()) };
/** Cross-Validation displays variation across held-out folds. */
export const ImportanceCrossValidation: Story = {
	beforeEach: () => seed('ready', irisCrossValidation())
};
/** Long raw feature labels remain available in the evidence table. */
export const ImportanceLongLabels: Story = {
	beforeEach: () => {
		const evaluation = oneShotImportance();
		return seed('ready', {
			...evaluation,
			featureImportance: importanceBlock(
				[
					'A very long feature name that must remain readable',
					'Another long raw feature name'
				],
				[5]
			)
		});
	}
};
/** Importance presentation supports right-to-left pages. */
export const ImportanceRTL: Story = {
	beforeEach: () => seed('ready', irisCrossValidation()),
	render: () => html`<div dir="rtl"><app-model-results model-num="1"></app-model-results></div>`
};
/** Older saved evaluations name the missing importance evidence. */
export const ImportanceLegacy: Story = {
	beforeEach: () => seed('ready', withSchemaV1(irisCrossValidation()))
};
/** Missing importance is not fabricated. */
export const ImportanceMissing: Story = { beforeEach: () => seed('ready', breastCancerOneShot()) };
/** Runs at or below baseline are not plotted. */
export const ImportanceBelowBaseline: Story = {
	beforeEach: () => {
		const evaluation = irisCrossValidation();
		return seed('ready', {
			...evaluation,
			partitions: evaluation.partitions.map((part) => ({
				...part,
				test: {
					...part.test,
					balancedAccuracy: part.baselines.mostFrequent.balancedAccuracy
				}
			}))
		});
	}
};
/** Multiclass target, five-fold Cross-Validation: Classee strips, no threshold explorer. */
export const Multiclass: Story = {
	beforeEach: () => seed('ready', irisCrossValidation()),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const root = element.shadowRoot!;
		expect(root.querySelector('app-classee-strips')).toBeNull();
		expect(root.querySelector('app-threshold-explorer')).toBeNull();
		await userEvent.click(root.querySelector<HTMLButtonElement>('#predictions button')!);
		await element.whenSettled();
		const strips = root.querySelector('#predictions-details app-classee-strips')!;
		expect(strips.shadowRoot!.querySelector('table.table.table-compact')).toBeVisible();
		expect(strips.shadowRoot!.querySelector('details')).toBeNull();
		expect(root.querySelector('.terms-disclosure')).toBeNull();
		expect(root.querySelector('#overview .metric-tile-label')).toHaveTextContent(
			'Pooled balanced accuracy'
		);
	}
};
/** SMR-04: An actual class without held-out rows keeps its count and names the undefined share. */
export const ZeroSupport: Story = {
	beforeEach: () =>
		seed('ready', withPooledConfusion(irisCrossValidation(), [50, 0, 0, 50, 46, 4, 0, 0, 0])),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const matrix = element.shadowRoot!.querySelector('app-confusion-matrix')!.shadowRoot!;
		const unsupported = matrix.querySelector('#actual-2')!.closest('tr')!;
		expect(unsupported.querySelector('.confusion-support')).toHaveTextContent('0');
		expect(unsupported.querySelectorAll('td.is-undefined')).toHaveLength(3);
		const undefinedCell = unsupported.querySelector('td.is-undefined')!;
		expect(undefinedCell.querySelector('.confusion-value')).toHaveTextContent('Unavailable');
		expect(undefinedCell).toHaveTextContent('No held-out rows for this class.');
		expect(undefinedCell.querySelector('.confusion-count')).toHaveAccessibleDescription(
			/0.*rows/i
		);
		expect(undefinedCell).not.toHaveAttribute('data-intensity');
		const zero = matrix.querySelector(
			'td[headers="actual-group actual-0 predicted-group predicted-2"]'
		)!;
		expect(zero.querySelector('.confusion-value')).toHaveTextContent('0%');
		expect(zero.querySelector('.confusion-value')).toHaveAccessibleDescription(/0 percent/i);
	}
};
/** SMR-02: A saved zero is numeric evidence with an exact-value description. */
export const ZeroExpectedCalibrationError: Story = {
	beforeEach: () => {
		const evaluation = breastCancerOneShot();
		const calibration = evaluation.curves.calibration!;
		return seed('ready', {
			...evaluation,
			curves: {
				...evaluation.curves,
				calibration: {
					...calibration,
					observed: [...calibration.meanPredicted],
					expectedCalibrationError: 0
				}
			}
		});
	},
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const root = element.shadowRoot!;
		const calibrationTile = root.querySelector('#calibration .metric-tile .exact-value')!;
		expect(calibrationTile).toHaveTextContent(/^0%$/);
		expect(calibrationTile).toHaveAccessibleDescription(
			/Expected calibration error.*0 percent/i
		);
		await userEvent.click(root.querySelector<HTMLButtonElement>('#overview button')!);
		const row = [...root.querySelectorAll('#overview-details tbody tr')].find((item) =>
			item.querySelector('th')?.textContent?.includes('Expected calibration error')
		);
		const trigger = row?.querySelector('.exact-value');
		expect(trigger).toHaveTextContent(/^0%$/);
		expect(trigger).toHaveAccessibleDescription(/Expected calibration error.*0 percent/i);
	}
};

/** SMR-02: The numbered chart explains the clipped interval with exact values. */
export const ClampedFoldSpread: Story = {
	beforeEach: () => seed('ready', divergentBinaryCrossValidation()),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const chart = element.shadowRoot!.querySelector('app-fold-strip')!.shadowRoot!;
		const note = chart.querySelector('.fold-clamped-note')!;
		expect(note).toBeVisible();
		expect(note.querySelector('#fold-clamped-mean')).toHaveAccessibleDescription(
			/Fold mean balanced accuracy.*75 percent/i
		);
		const spread = note.querySelector('#fold-clamped-sd');
		expect(spread).toHaveTextContent('35.4 pp');
		expect(spread).toHaveAccessibleDescription(/35\.355339.*percentage points/i);
	}
};

/** SMR-03: Mounting another saved model resets open Details on the same host. */
export const ChangeModel: Story = {
	beforeEach: () => seed('ready', breastCancerOneShot()),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const root = element.shadowRoot!;
		const button = root.querySelector<HTMLButtonElement>('#calibration button')!;
		button.focus();
		await userEvent.click(button);
		await element.whenSettled();
		const previousChart = root.querySelector('app-reliability-diagram');
		expect(previousChart).not.toBeNull();
		expect(root.activeElement).toBe(button);

		const state = $appState.get();
		const second: ModelRecord = {
			...state.models[0]!,
			num: 2,
			resultRevision: 'second-story-run'
		};
		$appState.set({ ...state, models: [...state.models, second], nextModelNum: 3 });
		const identity = currentResultIdentity(2)!;
		$modelResults.set({
			...$modelResults.get(),
			2: { identity, status: 'ready', evaluation: irisCrossValidation(), error: '' }
		});
		element.modelNum = 2;
		await element.whenSettled();
		expect(root.querySelector('#overview .results-section-summary')).toHaveTextContent(
			'Pooled balanced accuracy'
		);
		expect(root.querySelector('.results-section-details')).toBeNull();
		expect(previousChart!.isConnected).toBe(false);
		element.modelNum = 1;
		await element.whenSettled();
		expect(root.querySelector('#overview .results-section-summary')).toHaveTextContent(
			'Test-split balanced accuracy'
		);
		expect(root.querySelector('.results-section-details')).toBeNull();
	}
};

/** Twenty-five classes show a filter and scrolling tables. */
export const ManyClasses: Story = { beforeEach: () => seed('ready', manyClasses()) };
/** A model trained without probability estimates explains each unavailable section. */
export const NoProbabilities: Story = {
	beforeEach: () => seed('ready', svcBinaryNoProbabilities())
};
/** SMR-05: Saved calibration bins still render when the threshold sweep is missing. */
export const MissingThresholdSweep: Story = {
	beforeEach: () => {
		const evaluation = breastCancerOneShot();
		return seed('ready', {
			...evaluation,
			curves: { ...evaluation.curves, thresholdSweep: null }
		});
	},
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const root = element.shadowRoot!;
		const threshold = root.querySelector('#threshold app-threshold-explorer')!.shadowRoot!;
		expect(threshold.querySelector('p')).toHaveTextContent(
			/did not save outcomes at each cutoff/i
		);
		await userEvent.click(root.querySelector<HTMLButtonElement>('#calibration button')!);
		await element.whenSettled();
		const reliability = root.querySelector('app-reliability-diagram')!.shadowRoot!;
		expect(reliability.querySelectorAll('svg[role="img"]')).toHaveLength(2);
		expect(reliability.querySelector('table.table.table-compact')).toBeVisible();
	}
};
/** SMR-05: Saved cutoff controls still render when calibration bins are missing. */
export const MissingCalibrationBins: Story = {
	beforeEach: () => {
		const evaluation = breastCancerOneShot();
		return seed('ready', {
			...evaluation,
			curves: { ...evaluation.curves, calibration: null }
		});
	},
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const root = element.shadowRoot!;
		const unavailable = root.querySelector('#calibration .metric-tile-value')!;
		expect(unavailable).toHaveTextContent(/did not save calibration bins/i);
		await userEvent.click(root.querySelector<HTMLButtonElement>('#overview button')!);
		const ece = Array.from(root.querySelectorAll('#overview-details tbody tr')).find((row) =>
			row.querySelector('th')?.textContent?.includes('Expected calibration error')
		);
		expect(ece?.querySelector('td')?.textContent?.trim()).toBe(unavailable.textContent?.trim());
		await userEvent.click(root.querySelector<HTMLButtonElement>('#threshold button')!);
		await element.whenSettled();
		const threshold = root.querySelector(
			'#threshold-details app-threshold-explorer'
		)!.shadowRoot!;
		expect(threshold.querySelector('input[type="range"]')).toBeVisible();
		expect(threshold.querySelector('table.table.table-compact')).toBeVisible();
	}
};
/** Long class names wrap or are shortened on the axes and complete in the tables. */
export const LongLabel: Story = {
	beforeEach: () => seed('ready', withLongLabels(breastCancerOneShot())),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const matrix = element.shadowRoot!.querySelector('app-confusion-matrix')!.shadowRoot!;
		const rowLabel = matrix.querySelector('#actual-1 span')!;
		expect(rowLabel).toHaveTextContent('Malignant with an exceptionally long class name 1');
		expect(getComputedStyle(rowLabel).textOverflow).toBe('ellipsis');
		expect(getComputedStyle(rowLabel).fontSize).toBe('14px');
		expect(element.shadowRoot!.querySelector('.terms-disclosure')).toBeNull();
	}
};
/** Logical layout under right-to-left direction. */
export const RTL: Story = {
	beforeEach: () => seed('ready', irisCrossValidation()),
	render: () => html`<div dir="rtl"><app-model-results model-num="1"></app-model-results></div>`,
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const tiles = element.shadowRoot!.querySelector('.metric-tiles')!;
		expect(getComputedStyle(tiles).direction).toBe('rtl');
		const guide = element.shadowRoot!.querySelector(
			'a[href="/help/metrics/understanding-results"]'
		);
		expect(guide).toHaveAccessibleName('Understanding results');
		expect(guide).toHaveAccessibleDescription(
			'See which rows your scores describe and use them to find strengths and errors in one model.'
		);
	}
};
async function expectTermsAbsent({ canvasElement }: { canvasElement: HTMLElement }) {
	const element = canvasElement.querySelector<AppModelResults>('app-model-results')!;
	await element.updateComplete;
	expect(element.shadowRoot!.querySelector('.terms-disclosure')).toBeNull();
}
/** The saved results are being read. */
export const Loading: Story = { beforeEach: () => seed('loading'), play: expectTermsAbsent };
/** A model that has not been trained has nothing to show. */
export const Empty: Story = { beforeEach: () => seed('untrained'), play: expectTermsAbsent };
/** A Phase 3 result stays usable but has no detailed results. */
export const Legacy: Story = { beforeEach: () => seed('legacy'), play: expectTermsAbsent };
/** The saved result has gone missing since it was acknowledged. */
export const Lost: Story = { beforeEach: () => seed('lost'), play: expectTermsAbsent };
/** A read failure gives an alert and Retry. */
export const ReadError: Story = {
	beforeEach: () => seed('error'),
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		expect(element.shadowRoot!.querySelector('[role="alert"]')).not.toBeNull();
		expect(element.shadowRoot!.querySelector('.terms-disclosure')).toBeNull();
	}
};
