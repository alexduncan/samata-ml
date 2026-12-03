import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent } from 'storybook/test';
import '../../.storybook/fixtures/storybook-tooltip-table';
import './ui-tooltip';

const description = 'The share of actual positive cases that the model identified.';
const exactValue = '3.187526 percentage points';

const meta = {
	title: 'Components/Tooltip',
	component: 'ui-tooltip',
	parameters: {
		docs: {
			description: {
				component:
					'Use one trigger and one non-interactive tooltip span. Set aria-describedby on the trigger to the tooltip ID in the same DOM tree. Keep existing links and buttons native. For read-only values, provide focus and opt in to taps with data-tooltip-touch. Keep explanations short and put interactive content in a separate Help article.'
			}
		}
	},
	render: () =>
		html`<p id="recall-context">Classification metric</p>
			<ui-tooltip>
				<a href="/help/metrics/recall" aria-describedby="recall-context recall-definition">
					Recall
				</a>
				<span slot="tooltip" id="recall-definition" role="tooltip">${description}</span>
			</ui-tooltip>`
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

/** Hover over the native link for its definition. Keyboard focus opens it immediately. */
export const HelpLink: Story = {
	play: async ({ canvas, canvasElement }) => {
		const link = canvas.getByRole('link', { name: 'Recall' });
		const host = canvasElement.querySelector('ui-tooltip')!;
		const tooltip = host.querySelector('[slot="tooltip"]')!;
		await host.updateComplete;
		await expect(link).toHaveAccessibleDescription(`Classification metric ${description}`);
		await expect(tooltip.getClientRects().length).toBe(0);
		await userEvent.tab();
		await expect(link).toHaveFocus();
		await host.updateComplete;
		await expect(tooltip.getClientRects().length).toBeGreaterThan(0);
		await userEvent.keyboard('{Escape}');
		await host.updateComplete;
		await expect(tooltip.getClientRects().length).toBe(0);
		await expect(link).toHaveFocus();
	}
};

/** An exact value in a horizontally scrolling table. Scroll the cell out of view to dismiss. */
export const ReadOnlyValue: Story = {
	render: () => html`<storybook-tooltip-table></storybook-tooltip-table>`
};

/** A longer explanation wraps beside its trigger. */
export const LongLabel: Story = {
	render: () =>
		html`<ui-tooltip>
			<button type="button" aria-describedby="long-definition">Mean decrease</button>
			<span slot="tooltip" id="long-definition" role="tooltip">
				The average drop in balanced accuracy across the held-out folds when the values in
				one feature were shuffled. A larger drop suggests the model relied more on that
				feature.
			</span>
		</ui-tooltip>`
};

/** Inline alignment mirrors in a right-to-left context. */
export const RightToLeft: Story = {
	render: () =>
		html`<div dir="rtl" lang="ar">
			<ui-tooltip>
				<span tabindex="0" data-tooltip-touch aria-describedby="rtl-value">٣٫١٩</span>
				<span slot="tooltip" id="rtl-value" role="tooltip">٣٫١٨٧٥٢٦ نقطة مئوية</span>
			</ui-tooltip>
		</div>`
};

/** The tooltip flips below the trigger and aligns within the viewport. */
export const ViewportEdge: Story = {
	parameters: { layout: 'fullscreen' },
	render: () =>
		html`<div dir="rtl">
			<ui-tooltip>
				<span dir="ltr" tabindex="0" data-tooltip-touch aria-describedby="edge-value"
					>3.19</span
				>
				<span dir="ltr" slot="tooltip" id="edge-value" role="tooltip">${exactValue}</span>
			</ui-tooltip>
		</div>`
};

/** Native controls stay operable when a tooltip has no text or has no trigger. */
export const MissingContent: Story = {
	render: () => html`
		<ui-tooltip>
			<button type="button" aria-describedby="empty-description">Empty description</button>
			<span slot="tooltip" id="empty-description" role="tooltip"></span>
		</ui-tooltip>
		<ui-tooltip>
			<a href="#valid-link">Missing description</a>
		</ui-tooltip>
		<ui-tooltip>
			<span slot="tooltip" id="unused-description" role="tooltip">Missing trigger</span>
		</ui-tooltip>
		<p id="valid-link">Native link destination</p>
	`,
	play: async ({ canvas, canvasElement }) => {
		const types = canvasElement.querySelectorAll('ui-tooltip');
		await Promise.all(Array.from(types, (element) => element.updateComplete));
		const tooltips = Array.from(canvasElement.querySelectorAll('[slot="tooltip"]'));
		await userEvent.tab();
		await expect(canvas.getByRole('button')).toHaveFocus();
		await expect(tooltips.every((tooltip) => tooltip.getClientRects().length === 0)).toBe(true);
		await userEvent.tab();
		await expect(canvas.getByRole('link')).toHaveFocus();
		await expect(tooltips.every((tooltip) => tooltip.getClientRects().length === 0)).toBe(true);
	}
};
