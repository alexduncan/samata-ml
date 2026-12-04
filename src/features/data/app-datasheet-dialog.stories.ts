import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import './app-datasheet-dialog';

type DatasheetArgs = {
	heading: string;
	status: 'loading' | 'ready' | 'error';
	paragraph: string;
	remoteSourceUrl: string | null;
	offline: boolean;
	remoteOfflineNote?: string;
};

const meta = {
	title: 'Data/Datasheet dialog',
	component: 'app-datasheet-dialog',
	tags: ['autodocs'],
	parameters: {
		docs: {
			description: {
				component:
					'Do supply the source URL only for a direct download and a sanitised fragment. Pass the connectivity hint and translated offline guidance from the caller. Don’t show the source notice before the datasheet is ready.'
			}
		}
	},
	render: ({ heading, status, paragraph, remoteSourceUrl, offline, remoteOfflineNote }) => {
		const fragment = document.createDocumentFragment();
		const prose = document.createElement('p');
		prose.textContent = paragraph;
		fragment.append(prose);
		return html`<app-datasheet-dialog
			.open=${true}
			.heading=${heading}
			.status=${status}
			.remoteSourceUrl=${remoteSourceUrl}
			.offline=${offline}
			.labels=${{ remoteOfflineNote }}
			.content=${fragment}></app-datasheet-dialog>`;
	},
	args: {
		heading: 'Iris',
		status: 'ready' as 'loading' | 'ready' | 'error',
		paragraph: 'Measurements and species of three types of iris.',
		remoteSourceUrl: null,
		offline: false
	}
} satisfies Meta<DatasheetArgs>;
export default meta;
type Story = StoryObj<DatasheetArgs>;

/** Ready datasheet inside the shared content modal. */
export const Ready: Story = {};
/** A remote sample displays its HTTPS source host. */
export const Remote: Story = { args: { remoteSourceUrl: 'https://source.example.org/sample.csv' } };
/** Offline guidance shares the ready source note. */
export const RemoteOffline: Story = { args: { ...Remote.args, offline: true } };
/** A bundled sample needs no offline warning. */
export const BundledOffline: Story = { args: { offline: true } };
/** A pending fragment does not expose a source before it is ready. */
export const Loading: Story = {
	args: { status: 'loading', remoteSourceUrl: 'https://source.example.org/sample.csv' }
};
/** Retry remains available in the content area. */
export const LoadError: Story = { args: { status: 'error' } };
/** The title and dismiss control fit together in RTL. */
export const LongRtlTitle: Story = {
	beforeEach: () => {
		document.documentElement.dir = 'rtl';
	},
	args: {
		...RemoteOffline.args,
		heading: 'معلومات مهمة عن مجموعة البيانات وقياسات أنواع أزهار السوسن',
		remoteOfflineNote:
			'You appear to be offline. Reconnect to download this dataset from the original publisher before starting a new analysis.'
	}
};
