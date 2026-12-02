import { css, type CSSResult } from 'lit';

/** Native metric list and Help-link styles from the Metric Tile specification. */
export const metricTileStyles: CSSResult = css`
	.metric-tiles {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.metric-tile {
		display: grid;
		flex: 1 1 10rem;
		align-content: start;
		gap: 0.5rem;
		box-sizing: border-box;
		border: 3px solid var(--stone-200);
		border-radius: 0.75rem;
		background-color: var(--surface);
		padding-inline: 1rem;
		padding-block: 0.25rem 1.5rem;
		min-inline-size: 0;
		max-inline-size: min(100%, 16rem);
		text-align: center;
		overflow-wrap: anywhere;
	}

	.metric-tile-value {
		font-weight: 500;
		font-size: 2rem;
		font-variant-numeric: tabular-nums;
	}

	.metric-tile-label {
		color: var(--stone-700);
	}

	.metric-tile-help-link {
		display: inline-flex;
		align-items: center;
		justify-self: end;
		gap: 0.25rem;
		border-radius: 0.5rem;
		padding-inline: 0.375rem;
		min-inline-size: 24px;
		min-block-size: 24px;
		color: var(--stone-800);
		font-weight: 500;
		font-size: 0.75rem;
	}

	.metric-tile-help-link .icon {
		flex: none;
		inline-size: 1rem;
		block-size: 1rem;
	}

	.metric-tile-help-link:hover {
		background-color: var(--blue-100);
		color: var(--blue-700);
	}

	.metric-tile-help-link:focus-visible {
		outline: 2px solid var(--focus-ring);
		outline-offset: 2px;
	}
`;
