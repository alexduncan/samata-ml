import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent } from 'storybook/test';
import '../../.storybook/fixtures/storybook-tooltip-table';
import { helpLinkStyles } from '../styles/help-link.styles';
import './ui-tooltip';

const description = 'The share of actual positive cases that the model identified.';
const exactValue = '3.187526 percentage points';

function renderHelpExample(label: string, copy: string, direction: 'ltr' | 'rtl' = 'ltr') {
	return html`<div dir=${direction}>
		<p id="recall-context">Classification metric</p>
		<ui-tooltip>
			<a
				class="help-tip"
				href="/help/metrics/recall"
				aria-describedby="recall-context recall-definition">
				${label}
			</a>
			<span class="help-tooltip" slot="tooltip" id="recall-definition" role="tooltip"
				>${copy}</span
			>
		</ui-tooltip>
	</div>`;
}

const meta = {
	title: 'Components/Tooltip',
	component: 'ui-tooltip',
	parameters: {
		docs: {
			description: {
				component:
					'Do: link the trigger to a short tooltip with aria-describedby. Use the light surface for contextual Help and put the full explanation at the native link destination. For a read-only value, provide focus and opt in to taps with data-tooltip-touch. Don’t put links or other controls inside the tooltip.'
			}
		}
	},
	beforeEach: () => {
		const previous = document.adoptedStyleSheets;
		const sheet = helpLinkStyles.styleSheet;
		if (sheet) document.adoptedStyleSheets = [...previous, sheet];
		return () => {
			document.adoptedStyleSheets = previous;
		};
	},
	render: () => renderHelpExample('Recall', description)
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

/** A longer contextual Help link and tooltip wrap together. */
export const LongHelpLabel: Story = {
	render: () =>
		renderHelpExample(
			'How many of the actual positive examples did the model find?',
			description
		)
};

/** Light contextual Help follows the reading direction. */
export const RightToLeftHelp: Story = {
	render: () =>
		renderHelpExample('الاستدعاء', 'نسبة الحالات الإيجابية التي تعرّف عليها النموذج.', 'rtl')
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
