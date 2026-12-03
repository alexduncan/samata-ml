import { html, type TemplateResult } from 'lit';

/** Help icon for the native Help link on a Metric Tile. */
export const metricTileHelpIcon: TemplateResult = html`<svg
	class="icon"
	aria-hidden="true"
	focusable="false"
	viewBox="0 0 24 24">
	<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.5"></circle>
	<path
		fill="currentColor"
		d="M15.3 9.4q0 1.1-1.2 2.2l-.3.3q-1.1 1-1 2-.1.5-.8.6-.6 0-.7-.7 0-1 .4-1.7.3-.5 1-1.1l.3-.3q.9-.8.8-1.3 0-1.6-1.8-1.6-1.6.1-1.7 1.6-.1.6-.8.7t-.7-.7Q9 6.7 12 6.5q3.2.2 3.3 2.9M12 18a1 1 0 1 0 0-2 1 1 0 0 0 0 2"></path>
</svg>`;
