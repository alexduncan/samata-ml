import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { $route, initRouter, navigate, stopRouter } from '../../router/router';
import { resetContentCache } from '../../common/content/content-loader';
import { HELP_ROUTES } from '../../router/help-routes';
import { $appState, reduceWizardStep } from '../../stores/app.store';
import { $modelResults, currentResultIdentity } from '../../stores/model-results.store';
import { irisCrossValidation } from '../../../tests/fixtures/results/evaluations';
import { fixtureTrainingResult } from '../../../tests/fixtures/training/results-v2';
import { $datasetResources, type ResourceStatus } from '../../stores/dataset.store';
import {
	$trainingSession,
	appendTrainingLog,
	applyTrainingSessionUpdate,
	createTrainingSession,
	setTrainingSessionStatus
} from '../../stores/training.store';
import {
	DEFAULT_ONE_SHOT_SETUP,
	INITIAL_APP_STATE,
	type ModelRecord,
	type PersistedAppState,
	type ProvisionalModelIdentity
} from '../../types/state';
import { toDatasetSummary, type ColumnStats, type DatasetMetadata } from '../../types/dataset';
import type { TrainingRunIdentity } from '../../types/model-result';
import type { ContentIndex } from '../../types/content';
import { featureA11yFindings } from '../../../tests/a11y-feature-findings';
import {
	$publicationPending,
	createTrainingService,
	setTrainingServiceForTesting,
	type TrainingCommandResult
} from './training/training-service';
import './app-model-builder-view';
import '../shell/app-content-modal';

const builderFindings = featureA11yFindings.filter(
	(f) => f.target[0]?.[0] === 'app-model-builder-view'
);

function model(overrides: Partial<ModelRecord>): ModelRecord {
	return {
		num: 1,
		createdAt: 1,
		status: 'draft',
		completedSteps: ['choose-model', 'select-features'],
		modelId: 'logistic-regression',
		features: ['petal length', 'petal width'],
		modelOptions: {},
		hyperparameters: { mode: 'manual', values: {} },
		multiclass: null,
		trainingSetup: null,
		progress: null,
		resultRevision: null,
		error: null,
		timings: null,
		durationMs: null,
		metrics: null,
		ui: {},
		...overrides
	};
}

function seed(
	targetType: 'categorical' | 'numeric' | 'boolean',
	overrides: Partial<ModelRecord> = {},
	featureName = 'petal width'
) {
	const target = targetType === 'numeric' ? 'sepal length' : 'class';
	const columns = [
		{ name: 'sepal length', type: 'numeric', missingCount: 0 },
		{ name: 'petal length', type: 'numeric', missingCount: 0 },
		{ name: featureName, type: 'numeric', missingCount: 0 },
		{
			name: 'class',
			type: targetType === 'boolean' ? 'boolean' : 'categorical',
			missingCount: 0
		}
	] as const;
	const state: PersistedAppState = {
		...structuredClone(INITIAL_APP_STATE),
		onboarding: { welcomeDismissed: true, betaTelemetryAccepted: false },
		dataset: {
			id: 'iris',
			name: 'Iris',
			source: 'sample',
			rowCount: 150,
			columns: columns.map((c) => ({ ...c }))
		},
		target,
		models: [model(overrides)],
		nextModelNum: 2
	};
	$appState.set(state);
	$datasetResources.set({
		datasetId: 'iris',
		status: 'ready',
		descriptor: null,
		error: null,
		metadata: {
			id: 'iris',
			name: 'Iris',
			source: 'sample',
			sampleId: 'iris',
			rowCount: 150,
			byteLength: 1,
			createdAt: 1,
			delimiter: ',',
			paddedRowCount: 0,
			skippedRows: { count: 0, rowNumbers: [] },
			columns: columns.map((c) =>
				c.type === 'categorical'
					? {
							...c,
							distinctCount: 3,
							categoryCounts: { a: 50, b: 50, c: 50 }
						}
					: c.type === 'boolean'
						? { ...c, trueCount: 75, falseCount: 75, lexicon: ['true', 'false'] }
						: { ...c, count: 150, min: 0, max: 1, mean: 0, median: 0, integer: false }
			)
		} as unknown as DatasetMetadata
	});
}

function seedTraining(status: ResourceStatus = 'ready', completed = false) {
	const previous = {
		app: $appState.get(),
		resources: $datasetResources.get(),
		route: $route.get()
	};
	const completedSteps: ModelRecord['completedSteps'] = [
		'choose-model',
		'select-features',
		'configure-model'
	];
	if (completed) completedSteps.push('configure-training');
	seed('categorical', {
		completedSteps,
		trainingSetup: completed ? DEFAULT_ONE_SHOT_SETUP : null
	});
	$route.set({ kind: 'workflow', path: '/models/1', section: 3, modelNum: 1 });
	if (status !== 'ready') {
		$datasetResources.set({
			datasetId: 'iris',
			status,
			metadata: null,
			descriptor: null,
			error: null
		});
	}
	return () => {
		$appState.set(previous.app);
		$datasetResources.set(previous.resources);
		$route.set(previous.route);
	};
}

/** Connected model builder showing the configuration workflow. */
const meta = {
	title: 'Models/Model builder',
	component: 'app-model-builder-view',
	parameters: {
		layout: 'fullscreen',
		// Excludes every app-model-builder-view finding in tests/a11y-feature-findings.ts, all
		// tracked by the HUMAN.md contrast-repair item.
		a11y: {
			test: 'error',
			context: {
				exclude: builderFindings.map((f) => ({ fromShadowDom: f.target[0]! }))
			}
		},
		docs: {
			description: {
				component:
					'Do: let the builder persist valid edits and keep identifier features unchecked by default. Complete Section 3 through Save & Continue and Section 4 through Train Model. Don’t render a configuration form until its model and dataset are ready.'
			}
		}
	},
	render: () => html`<app-model-builder-view model-num="1"></app-model-builder-view>`
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const longFeatureName = 'العرض المقاس لكل بتلة من الزهرة في مجموعة البيانات التجريبية';

/** Section 2 keeps its contextual Help and long feature labels readable in narrow RTL. */
export const SelectFeaturesHelp: Story = {
	beforeEach: () =>
		seed(
			'categorical',
			{
				completedSteps: ['choose-model'],
				features: [longFeatureName]
			},
			longFeatureName
		),
	render: () => html`
		<div dir="rtl" style="inline-size: min(100%, 20rem)">
			<app-model-builder-view model-num="1"></app-model-builder-view>
		</div>
	`,
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const link = builder.shadowRoot!.querySelector('h2#step-2-title .help-link');
		expect(link).toHaveTextContent('What are features?');
		expect(link).toHaveAttribute('href', '/help/select-features');
		expect(link).toHaveAccessibleDescription(
			'Learn which columns to use to help your model make predictions.'
		);
		const table = within(builder.shadowRoot!.querySelector('table')!);
		expect(table.getByRole('checkbox', { name: `Include ${longFeatureName}` })).toBeEnabled();
		expect(table.getByRole('columnheader', { name: 'Notes' })).toBeVisible();
		const scrollport = builder.shadowRoot!.querySelector('.features-table-container')!;
		expect(getComputedStyle(scrollport).direction).toBe('rtl');
		expect(scrollport.scrollWidth).toBeGreaterThan(scrollport.clientWidth);
	}
};

/** Identifiers receive their advice whether the feature is selectable or blocked. */
export const IdentifierFeatures: Story = {
	beforeEach: () => {
		seed('categorical', {
			completedSteps: ['choose-model'],
			features: ['petal length', 'petal width']
		});
		const resources = $datasetResources.get();
		const current = resources.metadata!;
		const number = current.columns.find((column) => column.type === 'numeric')!;
		const metadata = {
			...current,
			columns: [
				...current.columns,
				{ ...number, name: 'record', role: 'identifier', identifierHint: true },
				{
					name: 'reference',
					type: 'text',
					role: 'identifier',
					missingCount: 0,
					missingTokens: {},
					invalidCount: 0,
					invalidExamples: [],
					distinctCount: null,
					identifierHint: true
				}
			] satisfies ColumnStats[]
		};
		$datasetResources.set({ ...resources, metadata });
		$appState.set({ ...$appState.get(), dataset: toDatasetSummary(metadata) });
	},
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const table = within(builder.shadowRoot!.querySelector('#features-form table')!);
		const numeric = table.getByRole('checkbox', { name: 'Include record' });
		expect(numeric).toBeEnabled();
		expect(numeric).not.toBeChecked();
		expect(table.getByRole('checkbox', { name: 'Include reference' })).toBeDisabled();
		expect(table.getAllByText('May identify individual records')).toHaveLength(2);
	}
};
/** Section 3 active with the Logistic Regression form and its inline Help link. */
export const ConfigureModel: Story = {
	beforeEach: () => {
		seed('categorical');
		const originalFetch = window.fetch;
		resetContentCache();
		window.fetch = Object.assign(
			(input: RequestInfo | URL, init?: RequestInit) => {
				if (
					typeof input !== 'string' ||
					input.split('?')[0] !== '/content/en/help/index.json'
				)
					return originalFetch(input, init);
				return Promise.resolve(
					Response.json({
						version: 1,
						domain: 'help',
						locale: 'en',
						entries: [
							{
								id: HELP_ROUTES.understandingResults,
								path: HELP_ROUTES.understandingResults,
								title: 'Understanding results',
								description:
									'Learn how the classification cutoff affects predictions.',
								docType: 'workflow',
								lang: 'en',
								order: 1,
								url: '/content/en/help/metrics/understanding-results.html',
								parentPath: '/help/metrics',
								headings: []
							}
						]
					} satisfies ContentIndex<'help'>)
				);
			},
			{ preconnect: originalFetch.preconnect }
		);
		return () => {
			window.fetch = originalFetch;
			resetContentCache();
		};
	},
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const link = builder.shadowRoot!.querySelector('h2#step-3-title .help-link');
		expect(link).toHaveTextContent('What do these settings mean?');
		expect(link).toHaveAttribute('href', '/help/configure-model');
		expect(link).toHaveAccessibleDescription('Find out what the model settings control.');
		const form = builder.shadowRoot!.querySelector('app-model-configuration')!;
		await waitFor(() => {
			const note = form.shadowRoot!.querySelector(
				'a[href="/help/metrics/understanding-results"]'
			);
			expect(note).toHaveAccessibleName('Learn more about Decision threshold: 0.5');
		});
		expect(form.shadowRoot!.querySelector('#solver-help a')).toBeNull();
	}
};
/** The chooser keeps its description action after an index delivery failure. */
export const ModelDescriptionUnavailable: Story = {
	beforeEach: () => {
		const route = $route.get();
		seed('categorical', { completedSteps: [], modelId: null });
		$route.set({ kind: 'workflow', path: '/models/1', section: 3, modelNum: 1 });
		const originalFetch = window.fetch;
		resetContentCache();
		window.fetch = Object.assign(
			(input: RequestInfo | URL, init?: RequestInit) =>
				typeof input === 'string' && input.split('?')[0] === '/content/en/help/index.json'
					? Promise.resolve(new Response(null, { status: 503 }))
					: originalFetch(input, init),
			{ preconnect: originalFetch.preconnect }
		);
		return () => {
			window.fetch = originalFetch;
			resetContentCache();
			$route.set(route);
		};
	},
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const card = builder.shadowRoot!.querySelector(
			'app-model-card[model-id="logistic-regression"]'
		)!;
		const button = card.shadowRoot!.querySelector<HTMLButtonElement>('button.btn')!;
		expect(button).toHaveAccessibleName('Model Description: Logistic Regression');
		button.focus();
		await userEvent.keyboard('{Enter}');
		await waitFor(() =>
			expect(builder.shadowRoot!.querySelector('[role="alert"]')).toHaveTextContent(
				'Select Model Description to try again.'
			)
		);
		expect(button).toBeEnabled();
		expect(card.shadowRoot!.activeElement).toBe(button);
	}
};

/** Sections 1 to 3 complete, so axe checks the Section 3 Edit button name. */
export const ConfigureModelComplete: Story = {
	beforeEach: () =>
		seed('categorical', {
			completedSteps: ['choose-model', 'select-features', 'configure-model']
		})
};
/** Editing an earlier completed section starts at the safe Cancel action. */
export const ReopenSectionConfirmation: Story = {
	beforeEach: () => seedTraining(),
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const root = builder.shadowRoot!;
		await userEvent.click(
			root.querySelector<HTMLButtonElement>('[aria-label="Edit Choose Model"]')!
		);
		const dialog = root.querySelector<HTMLDialogElement>(
			'dialog[data-confirm="reopen-section"]'
		)!;
		await expect(dialog).toBeVisible();
		await expect(dialog.querySelector('.confirm-body .notification-alert')).toBeNull();
		expect(root.activeElement).toBe(dialog.querySelector('.confirm-footer button'));
	}
};

const provisionalIdentity: ProvisionalModelIdentity = {
	datasetId: 'iris',
	target: 'class',
	comparisonContextEpoch: INITIAL_APP_STATE.comparisonContextEpoch,
	modelNum: 1,
	modelCreatedAt: 1
};

function seedLeaveFixture(
	result?: () => Promise<TrainingCommandResult>,
	covered = false
): () => void {
	const restore = seedTraining();
	const originalUrl = window.location.href;
	const originalState = window.history.state;
	const originalTitle = document.title;
	$appState.set({ ...$appState.get(), newModelNum: 1 });
	const state = {
		v: 1,
		entryId: 'leave-story-source',
		provisional: { kind: 'bound', identity: provisionalIdentity },
		...(covered ? { underlayPath: '/models/new' } : {})
	};
	window.history.replaceState(state, '', covered ? '/help' : '/models/new');
	initRouter();
	if (!covered) navigate('/target');
	if (result)
		setTrainingServiceForTesting({ ...createTrainingService(), abandonNewModel: result });
	return () => {
		setTrainingServiceForTesting();
		stopRouter();
		window.history.replaceState(originalState, '', originalUrl);
		document.title = originalTitle;
		restore();
	};
}

/** Leaving an unfinished provisional wizard initially focuses the safe Stay action. */
export const LeaveConfirmation: Story = {
	beforeEach: () => seedLeaveFixture(),
	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector('app-model-builder-view')!.shadowRoot!;
		await waitFor(() =>
			expect(root.querySelector('dialog[data-confirm="leave-new-model"]')).toBeVisible()
		);
		expect(root.activeElement).toBe(root.querySelector('[data-stay]'));
	}
};

/** A busy departure holds its dialog while the protected operation settles. */
export const LeavePending: Story = {
	beforeEach: () => {
		const operation = Promise.withResolvers<TrainingCommandResult>();
		const restore = seedLeaveFixture(() => operation.promise);
		return () => {
			restore();
			operation.resolve({ ok: false, code: 'busy' });
		};
	},
	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector('app-model-builder-view')!.shadowRoot!;
		await waitFor(() =>
			expect(root.querySelector('dialog[data-confirm="leave-new-model"]')).toBeVisible()
		);
		await userEvent.click(
			root.querySelector('dialog[data-confirm="leave-new-model"] button.btn-primary')!
		);
		await waitFor(() =>
			expect(
				root.querySelector('dialog[data-confirm="leave-new-model"] [role="status"]')
			).toHaveTextContent('Leaving the model')
		);
		await expect(root.querySelector('[data-stay]')).toBeDisabled();
	}
};

/** A protected leave failure keeps the draft and offers another attempt. */
export const LeaveError: Story = {
	beforeEach: () => seedLeaveFixture(async () => ({ ok: false, code: 'remote-training' })),
	play: async ({ canvasElement }) => {
		const root = canvasElement.querySelector('app-model-builder-view')!.shadowRoot!;
		await waitFor(() =>
			expect(root.querySelector('dialog[data-confirm="leave-new-model"]')).toBeVisible()
		);
		await userEvent.click(
			root.querySelector('dialog[data-confirm="leave-new-model"] button.btn-primary')!
		);
		await waitFor(() =>
			expect(
				root.querySelector('dialog[data-confirm="leave-new-model"] [role="alert"]')
			).toHaveTextContent('This model is busy')
		);
		await expect(root.querySelector('[data-stay]')).toBeEnabled();
	}
};

/** The same provisional model remains mounted underneath Help without opening a leave confirmation. */
export const LeaveCoveredByHelp: Story = {
	beforeEach: () => seedLeaveFixture(undefined, true),
	render: () => html`${meta.render()}<app-content-modal></app-content-modal>`,
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const dialog = canvasElement.querySelector('app-content-modal')!;
		await waitFor(() =>
			expect(
				dialog
					.shadowRoot!.querySelector('app-content-dialog')
					?.shadowRoot?.querySelector('dialog')
			).toBeVisible()
		);
		expect(builder.shadowRoot!.querySelector('h1')).toHaveTextContent('Model 1');
		expect(
			builder.shadowRoot!.querySelector('dialog[data-confirm="leave-new-model"]')
		).not.toBeVisible();
	}
};
/** WML-P2-UI-8: Section 4 ready for an eligible target. */
export const ConfigureTraining: Story = {
	name: 'WML-P2-UI-8: ConfigureTraining',
	beforeEach: () => seedTraining(),
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const link = builder.shadowRoot!.querySelector('h2#step-4-title .help-link');
		expect(link).toHaveTextContent('What is this?');
		expect(link).toHaveAttribute('href', '/help/training-setup');
		expect(link).toHaveAccessibleDescription(
			'Learn how One-Shot and Cross-Validation use your data to check model performance.'
		);
		const setup = builder.shadowRoot!.querySelector('app-training-setup')!;
		await setup.updateComplete;
		const root = setup.shadowRoot!;
		const description = root.getElementById('strategy-description')!;
		expect(description.textContent).toContain('Train once on one part of the data');
		await userEvent.selectOptions(root.querySelector('select')!, 'nested_cv');
		await builder.updateComplete;
		await setup.updateComplete;
		expect(description.textContent).toContain('Divide the data into groups');
		expect(description.textContent).not.toContain('80%');
	}
};
/** A saved draft from before training became available can reopen its setup. */
export const TrainingSetupCompleted: Story = {
	name: 'WML-P2-UI-8: TrainingSetupCompleted',
	beforeEach: () => seedTraining('ready', true)
};
/** WML-P2-UI-8: current metadata is loading. */
export const TrainingSetupLoading: Story = {
	name: 'WML-P2-UI-8: TrainingSetupLoading',
	beforeEach: () => seedTraining('loading')
};
/** WML-P2-UI-8: an unsuccessful read displays a Retry action. */
export const TrainingSetupRetry: Story = {
	name: 'WML-P2-UI-8: TrainingSetupRetry',
	beforeEach: () => seedTraining('error')
};

const identity: TrainingRunIdentity = {
	datasetId: 'iris',
	target: 'class',
	modelNum: 1,
	modelCreatedAt: 1,
	configurationKey: 'story-config',
	runId: 'story-run'
};

function seedRun(status: 'training' | 'trained', completed: boolean, provisional = false) {
	const restore = seedTraining('ready', true);
	const state = $appState.get();
	const previousSessions = $trainingSession.get();
	const previousPublication = $publicationPending.get();
	const record = state.models[0]!;
	$appState.set({
		...state,
		newModelNum: provisional && status === 'training' ? identity.modelNum : null,
		models: [
			{
				...record,
				status,
				resultRevision: identity.runId,
				provisionalCompletedRunId:
					provisional && status === 'trained' ? identity.runId : null,
				durationMs: status === 'trained' ? 59_500 : null,
				completedSteps: completed
					? [...record.completedSteps, 'training']
					: record.completedSteps
			}
		]
	});
	if (provisional) {
		$route.set({
			kind: 'workflow',
			path: '/models/new',
			section: 3,
			provisional: { kind: 'bound', identity: provisionalIdentity }
		});
	}
	$trainingSession.set(new Map());
	createTrainingSession(identity);
	return () => {
		setTrainingServiceForTesting();
		$trainingSession.set(previousSessions);
		$publicationPending.set(previousPublication);
		restore();
	};
}

const runtimeUnavailable = fn(
	async () => ({ ok: false, code: 'environment-not-supported' }) as const
);

/** Start refusal stays in Section 4 with a localised reason and usable controls. */
export const RuntimeUnavailable: Story = {
	beforeEach: () => {
		const restore = seedTraining();
		runtimeUnavailable.mockClear();
		setTrainingServiceForTesting({ ...createTrainingService(), start: runtimeUnavailable });
		return () => {
			setTrainingServiceForTesting();
			restore();
		};
	},
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const setup = builder.shadowRoot!.querySelector('app-training-setup')!;
		await setup.updateComplete;
		const submit = setup.shadowRoot!.querySelector<HTMLButtonElement>('button[type=submit]')!;
		submit.click();
		await waitFor(() => {
			expect(runtimeUnavailable).toHaveBeenCalledTimes(1);
			expect(builder.shadowRoot!.querySelector('[role=alert]')).toHaveTextContent(
				'This page cannot start training'
			);
		});
		expect(submit).toBeEnabled();
	}
};

const retryPublication = fn(async () => {
	const state = $appState.get();
	$appState.set({
		...state,
		newModelNum: null,
		models: state.models.map((entry) => ({
			...entry,
			status: 'trained',
			provisionalCompletedRunId: identity.runId,
			durationMs: 2100,
			completedSteps: [...entry.completedSteps, 'training']
		}))
	});
	setTrainingSessionStatus(identity, 'complete', appendTrainingLog([], { key: 'completed' }, 1));
	$publicationPending.set(null);
	return { ok: true, value: undefined } as const;
});

const loadProvisionalResult = (async (_num, expected) =>
	expected ? { ...fixtureTrainingResult(), ...expected } : null) satisfies ReturnType<
	typeof createTrainingService
>['loadCompletedResult'];

/** Committed result recovery retries saving through the service and enables View Results. */
export const ResultPublicationPending: Story = {
	beforeEach: () => {
		const restore = seedRun('training', false, true);
		setTrainingSessionStatus(identity, 'saving');
		setTrainingSessionStatus(identity, 'publication-pending');
		$publicationPending.set({ operationId: 'story-save', kind: 'finish', identity });
		retryPublication.mockClear();
		setTrainingServiceForTesting({
			...createTrainingService(),
			retry: retryPublication,
			loadCompletedResult: loadProvisionalResult
		});
		return restore;
	},
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const panel = builder.shadowRoot!.querySelector('[data-testid=training-step]')!;
		expect(panel.querySelector('[role=alert]')).toHaveTextContent('The result is saved');
		const viewResults = panel.querySelector<HTMLButtonElement>('header button:last-child')!;
		expect(viewResults).toBeDisabled();
		panel.querySelector<HTMLButtonElement>('.notification button')!.click();
		await waitFor(() => {
			expect(retryPublication).toHaveBeenCalledTimes(1);
			expect(viewResults).toBeEnabled();
		});
	}
};

/** A stopped run with an unsaved repair shows Retry saving on that model. */
export const StoppedRepairPending: Story = {
	beforeEach: () => {
		const restore = seedRun('training', false);
		setTrainingSessionStatus(identity, 'stopped-pending');
		$publicationPending.set(null);
		return restore;
	}
};

/** The visible attempt becomes a stopped state with its own measured progress and actions. */
export const TrainingStopped: Story = {
	beforeEach: () => {
		const restore = seedRun('training', false);
		setTrainingSessionStatus(identity, 'running');
		applyTrainingSessionUpdate(identity, {
			progress: {
				percent: 25,
				stage: 'fitting',
				phase: 'training',
				statusMessage: 'training'
			},
			note: { key: 'phase', phase: 'training' }
		});
		setTrainingServiceForTesting({
			...createTrainingService(),
			activeIdentity: () => identity
		});
		return restore;
	},
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const panel = builder.shadowRoot!.querySelector('[data-testid=training-step]')!;
		panel.querySelector<HTMLButtonElement>('header button')!.focus();
		const state = $appState.get();
		$appState.set({
			...state,
			models: state.models.map((entry) => ({
				...entry,
				status: 'draft',
				resultRevision: null,
				completedSteps: entry.completedSteps.filter(
					(step) => step !== 'configure-training'
				),
				error: { code: 'TRAINING_CANCELLED', message: 'Training cancelled', timestamp: 2 }
			}))
		});
		setTrainingSessionStatus(identity, 'cancelled');
		await waitFor(() =>
			expect(panel.querySelector('h2')).toHaveTextContent('5. Training Stopped')
		);
		const retry = panel.querySelector('[data-stopped-retry]');
		expect(retry).toBeEnabled();
		expect(builder.shadowRoot!.activeElement).toBe(retry);
		const progress = panel.querySelector('app-training-progress')!;
		expect(progress.shadowRoot!.querySelector('progress')).toHaveAttribute('value', '25');
	}
};

function seedCompletedRun() {
	const restore = seedRun('trained', true, true);
	setTrainingServiceForTesting({
		...createTrainingService(),
		loadCompletedResult: loadProvisionalResult
	});
	setTrainingSessionStatus(identity, 'complete', appendTrainingLog([], { key: 'completed' }, 1));
	return restore;
}

const checkCompletedRun: NonNullable<Story['play']> = async ({ canvasElement }) => {
	const builder = canvasElement.querySelector('app-model-builder-view')!;
	await builder.updateComplete;
	const panel = builder.shadowRoot!.querySelector('[data-testid=training-step]')!;
	await waitFor(() => expect(panel.querySelector('header button:last-child')).toBeEnabled());
	const progress = panel.querySelector('app-training-progress')!;
	await progress.updateComplete;
	expect(progress.durationText).toBe('Elapsed time 1min 0sec');
	const guide = panel.querySelector('a[href="/help/training-progress"]');
	expect(guide).toHaveAccessibleName('Follow training progress');
	expect(guide).toHaveAccessibleDescription(
		'Read the training status and decide what to do when a run finishes or stops.'
	);
};

/** A completed result is available for acknowledgement, with history still inspectable. */
export const TrainingComplete: Story = {
	beforeEach: seedCompletedRun,
	play: checkCompletedRun
};

/** Elapsed time remains readable alongside a long trained model name in RTL. */
export const TrainingCompleteLongLabelRTL: Story = {
	beforeEach: () => {
		const restore = seedCompletedRun();
		const direction = document.documentElement.dir;
		const state = $appState.get();
		$appState.set({
			...state,
			models: state.models.map((model) => ({
				...model,
				modelLabel:
					'Long training model name for distinguishing three species using petal measurements'
			}))
		});
		document.documentElement.dir = 'rtl';
		return () => {
			document.documentElement.dir = direction;
			restore();
		};
	},
	play: checkCompletedRun
};

/** The read-only fallback formats large model numbers in the active locale. */
export const UnavailableProvisionalResult: Story = {
	beforeEach: () => {
		const restore = seedRun('trained', true, true);
		const appState = $appState.get();
		$appState.set({
			...appState,
			models: [{ ...appState.models[0]!, num: 1001 }],
			nextModelNum: 1002
		});
		$route.set({
			kind: 'workflow',
			path: '/models/new',
			section: 3,
			provisional: { kind: 'bound', identity: { ...provisionalIdentity, modelNum: 1001 } }
		});
		setTrainingServiceForTesting({
			...createTrainingService(),
			loadCompletedResult: async () => null
		});
		return restore;
	},
	render: () => html`<app-model-builder-view model-num="1001"></app-model-builder-view>`,
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const root = builder.shadowRoot!;
		await waitFor(() =>
			expect(root.querySelector('[data-testid="provisional-route"]')).toBeVisible()
		);
		expect(root.querySelector('h1')).toHaveTextContent('Model 1,001');
	}
};

function seedShownResult(label?: string) {
	const restore = seedRun('trained', true);
	const state = $appState.get();
	const previous = $modelResults.get();
	const record = state.models[0]!;
	$appState.set({
		...state,
		models: [
			{
				...record,
				completedSteps: [...record.completedSteps, 'results'],
				modelLabel: label ?? null,
				modelColor: 'blue'
			}
		]
	});
	const identity = currentResultIdentity(1);
	if (identity) {
		$modelResults.set({
			1: { identity, status: 'ready', evaluation: irisCrossValidation(), error: '' }
		});
	}
	return () => {
		$modelResults.set(previous);
		restore();
	};
}

/** Section 6 shows the shared results of an acknowledged trained model. */
export const ModelResultsShown: Story = {
	beforeEach: () => seedShownResult(),
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.whenSettled();
		const results = builder.shadowRoot!.querySelector('app-model-results')!;
		await waitFor(() => expect(results.shadowRoot!.querySelector('#overview')).not.toBeNull());
	}
};

/** A trained numeric route starts at a heading and shows the saved evaluation. */
export const NumberedModelResults: Story = {
	beforeEach: () => seedShownResult(),
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.whenSettled();
		const root = builder.shadowRoot!;
		expect(root.querySelector('h1.model-results')).toHaveTextContent(
			'1 Logistic Regression Results'
		);
		expect(root.querySelector('h1.model-results .step-model-name')).toHaveTextContent(
			/^Logistic Regression$/
		);
		expect(root.querySelector('.swatch-large')).toHaveClass('swatch-blue');
		const results = root.querySelector('app-model-results')!;
		const details = results.shadowRoot!.querySelector('details.training-summary')!;
		await userEvent.click(details.querySelector('summary')!);
		expect(details).toHaveAttribute('open');
	}
};

/** The saved label wraps with its palette number in a right-to-left result heading. */
export const NumberedResultsLongLabelRTL: Story = {
	beforeEach: () => {
		const restore = seedShownResult('A very long saved label with UnbrokenModelNameThatWraps');
		const direction = document.documentElement.dir;
		document.documentElement.dir = 'rtl';
		return () => {
			document.documentElement.dir = direction;
			restore();
		};
	}
};
/** All illustrated classifiers are available for a categorical target. */
export const ChooseCategoricalModel: Story = {
	beforeEach: () => seed('categorical', { completedSteps: [], modelId: null, features: [] })
};
/** All illustrated classifiers are available for a Boolean target. */
export const ChooseBooleanModel: Story = {
	beforeEach: () => seed('boolean', { completedSteps: [], modelId: null, features: [] })
};
/** The current choice stays visible while Section 1 is active. */
export const ChooseModelSelected: Story = {
	beforeEach: () => seed('categorical', { completedSteps: [], features: [] })
};
/** Acknowledging Select Model closes the card panel and focuses the next heading. */
export const AcknowledgeModelChoice: Story = {
	beforeEach: () => {
		const previous = $route.get();
		seed('categorical', { completedSteps: [], modelId: null, features: [] });
		$route.set({ kind: 'workflow', path: '/models/1', section: 3, modelNum: 1 });
		setTrainingServiceForTesting({
			...createTrainingService(),
			async saveWizardStep(num, submission) {
				const current = $appState.get();
				const draft = current.models.find((entry) => entry.num === num);
				const next = draft && reduceWizardStep(current, draft, submission);
				if (!next) return { ok: false, code: 'invalid-request' };
				$appState.set(next);
				return { ok: true, value: undefined };
			}
		});
		return () => {
			setTrainingServiceForTesting();
			$route.set(previous);
		};
	},
	play: async ({ canvasElement }) => {
		const builder = canvasElement.querySelector('app-model-builder-view')!;
		await builder.updateComplete;
		const root = builder.shadowRoot!;
		const card = root.querySelector('app-model-card[model-id="logistic-regression"]')!;
		await userEvent.click(
			card.shadowRoot!.querySelector<HTMLButtonElement>('button.btn-primary')!
		);
		await waitFor(() => expect(root.activeElement?.id).toBe('step-2-title'));
		expect(root.querySelectorAll('.step-active[aria-current="step"]')).toHaveLength(1);
		expect(root.querySelector('#step-1-title')).toHaveTextContent('1. Logistic Regression');
	}
};
/** A numeric target has no classification model. */
export const NoClassifierNumericTarget: Story = {
	beforeEach: () => seed('numeric', { completedSteps: [], modelId: null, features: [] })
};
/** A long completed model name wraps beside its Edit control. */
export const LongLabel: Story = {
	beforeEach: () =>
		seed('categorical', {
			modelId: 'Model for comparing several groups using a deliberately long name',
			completedSteps: ['choose-model']
		})
};
/** Right-to-left direction. */
export const RTL: Story = {
	beforeEach: () => {
		const direction = document.documentElement.dir;
		seed('categorical', { completedSteps: ['choose-model'] });
		document.documentElement.dir = 'rtl';
		return () => {
			document.documentElement.dir = direction;
		};
	}
};
