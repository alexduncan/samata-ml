import { html, type TemplateResult } from 'lit';

/** Filled question icon for the native Help link on a Metric Tile. */
export const metricTileHelpIcon: TemplateResult = html`<svg
	class="icon"
	aria-hidden="true"
	focusable="false"
	viewBox="0 0 24 24"
	fill="currentColor"
	fill-rule="evenodd">
	<path
		d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 13a1 1 0 1 0 0 2 1 1 0 0 0 0-2m0-10.2A3 3 0 0 0 8.8 9a.8.8 0 0 0 1.4 0q.2-1.6 1.8-1.7T13.8 9q0 .6-.8 1.5l-.3.3-1 1.2a4 4 0 0 0-.4 2 .7.7 0 1 0 1.4 0q0-1.2 1.1-2.2l.3-.3q1.2-1.2 1.2-2.5c0-2-1.4-3.2-3.3-3.2"></path>
</svg>`;
