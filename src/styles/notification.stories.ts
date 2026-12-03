import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, within } from 'storybook/test';

const meta = {
	title: 'Primitives/Notification',
	parameters: {
		docs: {
			description: {
				component:
					'Do use the information notice for relevant source details and the alert variant for failures. Don’t substitute colour for explanatory text or remove the source link underline.'
			}
		}
	},
	render: () => html`
		<div class="notification notification-info" role="note">
			<p class="notification-text">
				This dataset comes from <a href="https://example.org/">example.org</a>.
			</p>
		</div>
	`
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** A source notice with a descriptive, underlined link. */
export const Information: Story = {
	play: async ({ canvasElement }) => {
		const source = within(canvasElement).getByRole('link', { name: 'example.org' });
		await expect(getComputedStyle(source).textDecorationLine).toBe('underline');
	}
};

/** A distinct alert for a failure the learner can address. */
export const Alert: Story = {
	render: () => html`
		<div class="notification notification-alert" role="alert">
			<p class="notification-text">The datasheet could not be loaded.</p>
		</div>
	`
};

/** Extended information text wraps together with its source link. */
export const LongLabel: Story = {
	render: () => html`
		<div class="notification notification-info" role="note">
			<p class="notification-text">
				When you load this dataset it will be downloaded from the repository hosted at
				<a href="https://example.org/">example.org</a>, using your internet connection.
			</p>
		</div>
	`
};

/** Information stays readable in right-to-left direction around a host name. */
export const RTL: Story = {
	render: () => html`
		<div class="notification notification-info" role="note" dir="rtl">
			<p class="notification-text">
				سيتم تنزيل مجموعة البيانات من <a href="https://example.org/">example.org</a>.
			</p>
		</div>
	`
};
