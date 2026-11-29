import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, within } from 'storybook/test';

function wizard(title: string, dir = 'ltr') {
	return html`
		<ol class="train-model" aria-label="Model training steps" role="list" dir=${dir}>
			<li class="train-step">
				<section>
					<header class="train-step-header">
						<h2>Choose Model</h2>
						<span class="train-step-action train-step-status">Completed</span>
					</header>
				</section>
			</li>
			<li class="train-step" aria-current="step">
				<section>
					<header class="train-step-header"><h2>${title}</h2></header>
					<div class="train-step-content">
						Choose the columns to use as model features.
					</div>
				</section>
			</li>
			<li class="train-step train-step-pending">
				<section>
					<header class="train-step-header"><h2>Configure Model</h2></header>
				</section>
			</li>
		</ol>
	`;
}

const meta = {
	title: 'Primitives/Model training steps',
	parameters: {
		layout: 'fullscreen',
		docs: {
			description: {
				component:
					'Do keep steps in an ordered list and identify the current step. Don’t hide completed headings or give pending panels controls that cannot be used.'
			}
		}
	},
	render: () => wizard('Select Features')
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Completed, current and pending steps share one capped list. */
export const Steps: Story = {
	play: async ({ canvasElement }) => {
		const list = within(canvasElement).getByRole('list', { name: 'Model training steps' });
		await expect(getComputedStyle(list).maxInlineSize).toBe('1040px');
		await expect(list.querySelector('[aria-current="step"]')).toBeVisible();
	}
};

/** Long step heading wraps within the current panel. */
export const LongLabel: Story = {
	render: () => wizard('Select the features you would like to include when training this model')
};

/** Content follows logical edges in right-to-left direction. */
export const RTL: Story = { render: () => wizard('اختيار أعمدة البيانات للتدريب', 'rtl') };
