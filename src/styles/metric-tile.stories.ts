import { html } from 'lit';
import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, fn, userEvent } from 'storybook/test';
import { metricTileStyles } from './metric-tile.styles';
import { metricTileHelpIcon } from './metric-tile-help-icon';
import '../components/ui-tooltip';

type Args = {
	value: string;
	exactValue: string | null;
	label: string;
	dir: 'ltr' | 'rtl';
};

const linkName = 'Understand Metric for instance agreement';
const fixtureHelp = 'metric-tile-help';
const meta = {
	title: 'Primitives/Metric Tile',
	args: {
		value: '85%',
		exactValue: 'Instance agreement: 85 percent',
		label: 'Matched rows all selected models classified correctly',
		dir: 'ltr'
	},
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do give every tile a named metric, value or unavailable state, and a Help link for that metric. Don’t replace the native link or make the whole tile interactive.'
			}
		}
	},
	beforeEach: () => {
		const previous = document.adoptedStyleSheets;
		const sheet = metricTileStyles.styleSheet;
		if (sheet) document.adoptedStyleSheets = [...previous, sheet];
		return () => {
			document.adoptedStyleSheets = previous;
		};
	},
	render: ({ value, exactValue, label, dir }: Args) => html`
		<div dir=${dir}>
			<ul class="metric-tiles" role="list">
				<li class="metric-tile">
					<a
						class="metric-tile-help-link"
						href=${`#${fixtureHelp}`}
						aria-label=${linkName}>
						Understand Metric${metricTileHelpIcon}
					</a>
					<div class="metric-tile-value">
						${exactValue
							? html`<ui-tooltip>
									<span
										tabindex="0"
										data-tooltip-touch
										aria-describedby="metric-tile-exact"
										>${value}</span
									>
									<span slot="tooltip" id="metric-tile-exact" role="tooltip"
										>${exactValue}</span
									>
								</ui-tooltip>`
							: value}
					</div>
					<div class="metric-tile-label">${label}</div>
				</li>
			</ul>
			<p id=${fixtureHelp} tabindex="-1">
				Instance agreement describes the share of matched rows all selected models
				classified correctly.
			</p>
		</div>
	`
} satisfies Meta<Args>;
export default meta;
type Story = StoryObj<Args>;

/** The native Help link is operable by keyboard. */
export const Value: Story = {
	name: 'MCR-C09 Value and keyboard Help',
	play: async ({ canvas, canvasElement }) => {
		const link = canvas.getByRole('link', { name: linkName });
		expect(canvas.getByRole('listitem')).toHaveTextContent('85%');
		expect(link).toHaveTextContent(/^Understand Metric$/);
		expect(link.querySelector('svg')).toHaveAttribute('fill-rule', 'evenodd');
		expect(link.querySelector('svg path')).not.toBeNull();
		expect(canvasElement.querySelector('[data-tooltip-touch]')).toHaveAccessibleDescription(
			'Instance agreement: 85 percent'
		);
		expect(link).toHaveAttribute('href', `#${fixtureHelp}`);
		expect(getComputedStyle(link).position).toBe('absolute');
		expect(getComputedStyle(link).paddingBlockStart).toBe('4px');
		expect(canvasElement.querySelector(`#${fixtureHelp}`)).toHaveTextContent(
			'Instance agreement'
		);

		const activated = fn((event: Event) => event.preventDefault());
		link.addEventListener('click', activated, { once: true });
		await userEvent.tab();
		link.focus();
		expect(link).toHaveFocus();
		expect(getComputedStyle(link).outlineStyle).toBe('solid');
		expect(getComputedStyle(link).textDecorationLine).toBe('underline');
		expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(24);
		await userEvent.keyboard('{Enter}');
		expect(activated).toHaveBeenCalledTimes(1);
	}
};

/** A named unavailable value keeps the metric’s Help link. */
export const Unavailable: Story = {
	name: 'MCR-C05 Unavailable',
	args: { value: 'Unavailable', exactValue: null },
	play: ({ canvas }) => {
		expect(canvas.getByRole('listitem')).toHaveTextContent('Unavailable');
		expect(canvas.getByRole('link', { name: linkName })).toBeVisible();
	}
};

/** Longer metric labels wrap within the tile. */
export const LongLabel: Story = {
	args: {
		label: 'Percentage of matched held-out rows all selected models classified correctly on the same examples'
	}
};

/** The native list and Help anchor follow the inherited writing direction. */
export const RTL: Story = {
	args: { dir: 'rtl' }
};
