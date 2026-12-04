import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, within } from 'storybook/test';
import { seedTrainingConfirmation } from '../../../.storybook/fixtures/training-confirmation';
import { $appState } from '../../stores/app.store';
import { $datasetResources } from '../../stores/dataset.store';
import { toDatasetSummary, type ColumnStats } from '../../types/dataset';
import './app-target-view';

const meta = {
	title: 'Target/Change target',
	component: 'app-target-view',
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do: keep the ineligibility reason first and show the identifier advisory with it. Don’t disable a selectable target solely for its identifier role. Keep the confirmation open while training holds the dataset.'
			}
		}
	},
	render: () => html`<app-target-view></app-target-view>`
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function seedIdentifierTargets(name = 'record'): () => void {
	const cleanup = seedTrainingConfirmation({});
	const resources = $datasetResources.get();
	const initial = resources.metadata!;
	const base = {
		count: 4,
		missingCount: 0,
		missingTokens: {},
		invalidCount: 0,
		invalidExamples: []
	};
	const identifier = {
		...base,
		type: 'numeric',
		name,
		role: 'identifier',
		identifierHint: true,
		min: 10,
		max: 40,
		median: 25,
		mean: 25,
		integer: true,
		format: { prefix: '', suffix: '', thousandsSeparator: false },
		histogram: { start: 10, width: 10, counts: [1, 1, 1, 1] }
	} satisfies ColumnStats;
	const metadata = {
		...initial,
		columns: [
			...initial.columns,
			{ ...identifier, missingCount: 2, invalidCount: 1 },
			{ ...identifier, name: 'explicit feature', role: 'feature' },
			{ ...base, type: 'text', name: 'reference', distinctCount: 4, identifierHint: true }
		] satisfies ColumnStats[]
	};
	$datasetResources.set({ ...resources, metadata });
	$appState.set({ ...$appState.get(), dataset: toDatasetSummary(metadata), models: [] });
	return cleanup;
}

/** Identifier advice with a selectable row, a disabled row and an explicit feature role. */
export const IdentifierAdvice: Story = {
	beforeEach: () => seedIdentifierTargets(),
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-target-view')!;
		await view.updateComplete;
		const help = view.shadowRoot!.querySelector('a.help-tip');
		expect(help).toHaveAttribute('href', '/help/set-target');
		expect(help).toHaveAccessibleDescription(
			'Choose the column that contains the answers you want your model to predict.'
		);
		const table = within(view.shadowRoot!.querySelector('table')!);
		expect(table.getByRole('button', { name: 'Set as Target: record' })).toBeEnabled();
		expect(table.getByRole('button', { name: 'Set as Target: reference' })).toBeDisabled();
		expect(table.getAllByText('This column may identify individual records.')).toHaveLength(2);
		const row = table.getByRole('rowheader', { name: /^record$/ }).closest('tr')!;
		expect(within(row).getByRole('list')).toHaveTextContent('3 missing or invalid values.');
		expect(row.querySelectorAll('li > small')).toHaveLength(2);
	}
};

/** A long identifier name and its advisory wrap together. */
export const LongLabel: Story = {
	beforeEach: () =>
		seedIdentifierTargets(
			'Case identifier assigned to each observation collected in the survey'
		)
};

/** The target table retains the same distinction in right-to-left layouts. */
export const RTL: Story = {
	beforeEach: () => seedIdentifierTargets('معرّف السجل'),
	render: () => html`<app-target-view dir="rtl"></app-target-view>`
};

/** A shared remote training lock keeps the target confirmation open. */
export const RemoteTraining: Story = {
	beforeEach: () =>
		seedTrainingConfirmation({
			discardTarget: async () => ({ ok: false, code: 'remote-training' })
		}),
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-target-view')!;
		await view.updateComplete;
		await userEvent.click(
			view.shadowRoot!.querySelector<HTMLButtonElement>(
				'button[aria-label="Set as Target: island"]'
			)!
		);
		const dialog = view.shadowRoot!.querySelector<HTMLDialogElement>('dialog.confirm-dialog')!;
		expect(view.shadowRoot!.activeElement).toBe(
			within(dialog).getByRole('button', { name: 'Cancel' })
		);
		await expect(dialog.querySelector('.confirm-body .notification-alert')).toBeNull();
		await userEvent.click(within(dialog).getByRole('button', { name: 'Change Target' }));
		await expect(await within(dialog).findByText('Training in another tab')).toBeVisible();
	}
};
