import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { resetSampleDatasetCache } from './sample-datasets';
import { seedTrainingConfirmation } from '../../../.storybook/fixtures/training-confirmation';
import { $appState } from '../../stores/app.store';
import { $datasetResources } from '../../stores/dataset.store';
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
					'Do: explain direct downloads in the corresponding datasheet and retain labelled card actions. Do wait for the saved change. Don’t show a notice for bundled samples or repeat a committed deletion.'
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

const catalogueFixture =
	(origin: 'bundled' | 'remote', long = false, rtl = false, invalid = false) =>
	() => {
		const previous = globalThis.fetch;
		const direction = document.documentElement.dir;
		resetSampleDatasetCache();
		const name = long
			? 'A sample with a deliberately extended name to exercise wrapping at narrow widths'
			: 'Example sample';
		const fixture = {
			version: 1,
			entries: [
				{
					id: 'example',
					name,
					tagline: long
						? 'A longer description explaining the educational sample and its direct download in a constrained layout.'
						: 'A sample dataset.',
					domain: 'biology',
					difficulty: 'beginner',
					tags: [],
					taskTypes: ['binary-classification'],
					license: 'CC0-1.0',
					csvOrigin: origin,
					stats: {
						rowCount: 150,
						columnCount: 4,
						fileSizeBytes: 20,
						sha256: '0'.repeat(64),
						hasMissingValues: false
					},
					descriptorUrl: '/datasets/example/descriptor.json?v=123456789abc'
				}
			]
		};
		const descriptor = {
			id: 'example',
			files: {
				csvOrigin: origin,
				csv: invalid
					? 'https://reader@source.example.org/records.csv'
					: 'https://source.example.org/records.csv',
				datasheet: '/datasets/example/datasheet.html'
			}
		};
		globalThis.fetch = Object.assign(
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const inputUrl = input instanceof Request ? input.url : String(input);
				switch (new URL(inputUrl, location.href).pathname) {
					case '/datasets/index.json':
						return Response.json(fixture);
					case '/datasets/example/descriptor.json':
						return Response.json(descriptor);
					case '/datasets/example/datasheet.html':
						return new Response('<p>Information about the example sample.</p>', {
							headers: { 'content-type': 'text/html' }
						});
					default:
						return previous(input, init);
				}
			},
			{ preconnect: previous.preconnect }
		) as typeof fetch;
		if (rtl) document.documentElement.dir = 'rtl';
		return () => {
			document.documentElement.dir = direction;
			globalThis.fetch = previous;
			resetSampleDatasetCache();
		};
	};
const checkNotice =
	(showSource: boolean) =>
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
	};
/** A same-origin sample has no remote notice. */
export const BundledSample: Story = {
	beforeEach: catalogueFixture('bundled'),
	play: checkNotice(false)
};
/** A direct sample explains its network dependency. */
export const DirectSample: Story = {
	beforeEach: catalogueFixture('remote'),
	play: checkNotice(true)
};
/** Long text fits the same card and notice layout. */
export const LongLabel: Story = {
	beforeEach: catalogueFixture('remote', true),
	play: checkNotice(true)
};
/** The direct notice inherits right-to-left direction. */
export const RTL: Story = {
	beforeEach: catalogueFixture('remote', true, true),
	play: checkNotice(true)
};

/** A source URL with credentials leaves the datasheet usable without a link. */
export const InvalidSource: Story = {
	beforeEach: catalogueFixture('remote', false, false, true),
	play: checkNotice(false)
};

/** A different dataset UUID retires the old modal even when the sample ID and mode are unchanged. */
export const PreviewOwnerReplacement: Story = {
	beforeEach: () => {
		const restoreStores = seedTrainingConfirmation({});
		const restoreCatalogue = catalogueFixture('remote')();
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
