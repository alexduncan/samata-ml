import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { seedSampleDatasheet } from '../../../.storybook/fixtures/sample-datasheet';
import { seedTrainingConfirmation } from '../../../.storybook/fixtures/training-confirmation';
import { $appState } from '../../stores/app.store';
import { $datasetLoad, $datasetResources } from '../../stores/dataset.store';
import './app-data-view';

const meta = {
	title: 'Data/Change dataset',
	component: 'app-data-view',
	tags: ['autodocs'],
	parameters: {
		layout: 'fullscreen',
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do explain direct downloads in the corresponding datasheet and use the selection alert for a failed download. Keep labelled card actions and wait for saved changes. Don’t show source guidance for bundled samples or repeat a committed deletion.'
			}
		}
	},
	render: () => html`<main><app-data-view></app-data-view></main>`
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** A committed dataset removal asks for publication-only retry. */
export const PublicationPending: Story = {
	beforeEach: () =>
		seedTrainingConfirmation({
			discardDataset: async () => ({
				ok: false,
				code: 'storage-unavailable',
				pending: 'discard'
			})
		}),
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-data-view')!;
		await view.updateComplete;
		view.shadowRoot!.querySelector('app-dataset-preview')!.dispatchEvent(
			new CustomEvent('app-preview-change-dataset')
		);
		await view.updateComplete;
		const dialog = view.shadowRoot!.querySelector<HTMLDialogElement>(
			'dialog.change-dataset-modal'
		)!;
		await expect(dialog).toHaveClass('confirm-dialog');
		expect(view.shadowRoot!.activeElement).toBe(
			within(dialog).getByRole('button', { name: 'Cancel' })
		);
		await expect(dialog.querySelector('.confirm-body')).toBeVisible();
		await userEvent.click(within(dialog).getByRole('button', { name: 'Change Dataset' }));
		await expect(
			await within(dialog).findByRole('button', { name: 'Retry saving' })
		).toBeVisible();
	}
};

const longName = 'A sample with a deliberately extended name to exercise wrapping at narrow widths';

const checkNotice =
	(showSource: boolean, offlineNote = false) =>
	async ({ canvasElement }: { canvasElement: HTMLElement }) => {
		const view = canvasElement.querySelector('app-data-view')!;
		await view.whenSettled();
		const root = view.shadowRoot!;
		const card = root.querySelector('app-dataset-card')!;
		await card.updateComplete;
		expect(root.querySelector('.card-item .notification-info')).toBeNull();
		const button = within(card.shadowRoot!.querySelector('article')!).getByRole('button', {
			name: 'Datasheet'
		});
		await userEvent.click(button);
		const datasheet = root.querySelector('app-datasheet-dialog')!;
		await datasheet.updateComplete;
		const dialog = within(datasheet.shadowRoot!.querySelector('dialog')!);
		await expect(
			await dialog.findByText('Information about the example sample.')
		).toBeVisible();
		const source = dialog.queryByRole('link', { name: 'source.example.org' });
		if (showSource) {
			expect(source).toHaveAttribute('href', 'https://source.example.org/records.csv');
			expect(source).toHaveAttribute('rel', 'noopener noreferrer');
		} else {
			expect(source).toBeNull();
		}
		const note = dialog.queryByText(
			'You appear to be offline. Reconnect to download this dataset.'
		);
		if (offlineNote) await expect(note).toBeVisible();
		else expect(note).toBeNull();
	};
/** A same-origin sample has no remote notice. */
export const BundledSample: Story = {
	beforeEach: () => seedSampleDatasheet({ origin: 'bundled', offline: true }),
	play: checkNotice(false)
};
/** A direct sample explains its network dependency. */
export const DirectSample: Story = {
	beforeEach: () => seedSampleDatasheet({ origin: 'remote' }),
	play: checkNotice(true)
};
/** Offline learners can read the sample's datasheet and see why a fresh download needs a connection. */
export const DirectSampleOffline: Story = {
	beforeEach: () => seedSampleDatasheet({ origin: 'remote', offline: true }),
	play: checkNotice(true, true)
};
/** Long text fits the same card and notice layout. */
export const LongLabel: Story = {
	beforeEach: () => seedSampleDatasheet({ origin: 'remote', offline: true, name: longName }),
	play: checkNotice(true, true)
};
/** The direct notice inherits right-to-left direction. */
export const RTL: Story = {
	beforeEach: () =>
		seedSampleDatasheet({ origin: 'remote', offline: true, name: longName, rtl: true }),
	play: checkNotice(true, true)
};

/** The selection alert identifies an offline download failure and offers actions that still work. */
export const OfflineDownloadAlert: Story = {
	beforeEach: () => {
		const restoreResources = seedSampleDatasheet({
			origin: 'remote',
			offline: true,
			rtl: true
		});
		const previous = $datasetLoad.get();
		$datasetLoad.set({
			...previous,
			errorCode: 'NETWORK_ERROR',
			errorStage: 'ingesting',
			failedAttempt: 'remote-sample'
		});
		return () => {
			$datasetLoad.set(previous);
			restoreResources();
		};
	},
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-data-view')!;
		await view.whenSettled();
		const body = view.shadowRoot!.querySelector<HTMLElement>('.page-body')!;
		await expect(within(body).getByRole('alert')).toHaveTextContent(
			'You are offline. Reconnect to download this sample. You can still load a bundled sample or upload a CSV file.'
		);
	}
};

/** A source URL with credentials leaves the datasheet usable without a link. */
export const InvalidSource: Story = {
	beforeEach: () => seedSampleDatasheet({ origin: 'remote', offline: true, invalid: true }),
	play: checkNotice(false)
};

/** A different dataset UUID retires the old modal even when the sample ID and mode are unchanged. */
export const PreviewOwnerReplacement: Story = {
	beforeEach: () => {
		const restoreStores = seedTrainingConfirmation({});
		const restoreCatalogue = seedSampleDatasheet({ origin: 'remote' });
		const state = $appState.get();
		const resources = $datasetResources.get();
		$datasetResources.set({
			...resources,
			metadata: { ...resources.metadata!, sampleId: 'example' }
		});
		$appState.set({ ...state, dataset: { ...state.dataset!, sampleId: 'example' } });
		return () => {
			restoreStores();
			restoreCatalogue();
		};
	},
	play: async ({ canvasElement }) => {
		const view = canvasElement.querySelector('app-data-view')!;
		await view.updateComplete;
		const preview = view.shadowRoot!.querySelector('app-dataset-preview')!;
		await preview.updateComplete;
		const opener =
			preview.shadowRoot!.querySelector<HTMLButtonElement>('.page-actions button')!;
		await userEvent.click(opener);
		const host = view.shadowRoot!.querySelector('app-datasheet-dialog')!;
		await host.updateComplete;
		const modal = host.shadowRoot!.querySelector('dialog')!;
		await expect(modal).toHaveAttribute('open');
		const previous = $appState.get();
		const resources = $datasetResources.get();
		const id = 'replacement-uuid';
		$datasetResources.set({
			...resources,
			datasetId: id,
			metadata: { ...resources.metadata!, id }
		});
		$appState.set({ ...previous, dataset: { ...previous.dataset!, id } });
		await view.updateComplete;
		await host.updateComplete;
		const heading = preview.shadowRoot!.querySelector('h1')!;
		await waitFor(() => expect(preview.shadowRoot!.activeElement).toBe(heading));
		expect(modal).not.toHaveAttribute('open');
		expect(view.shadowRoot!.querySelector('app-datasheet-dialog')).toBe(host);
	}
};
