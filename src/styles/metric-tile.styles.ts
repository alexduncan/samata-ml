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
		position: relative;
		flex: 1 1 10rem;
		box-sizing: border-box;
		border: 3px solid var(--stone-200);
		border-radius: 0.75rem;
		background-color: var(--surface);
		padding: 1.5rem 1rem;
		min-inline-size: 0;
		max-inline-size: min(100%, 16rem);
		text-align: center;
		overflow-wrap: anywhere;
	}

	.metric-tile-value {
		margin-block-end: 0.5rem;
		font-weight: 500;
		font-size: 2rem;
		font-variant-numeric: tabular-nums;
	}

	.metric-tile-label {
		color: var(--stone-700);
	}

	.metric-tile-help-link {
		display: flex;
		position: absolute;
		align-items: center;
		box-sizing: border-box;
		inset-block-start: 0.25rem;
		inset-inline-end: 0.25rem;
		border-radius: 0.5rem;
		padding-inline: 0.5rem 0.25rem;
		padding-block: 0.25rem;
		min-inline-size: 24px;
		max-inline-size: calc(100% - 0.5rem);
		min-block-size: 24px;
		color: transparent;
		font-weight: 500;
		font-size: 0.75rem;
		text-decoration: none;
	}

	.metric-tile-help-link .icon {
		flex: none;
		margin-inline-start: 0.25rem;
		inline-size: 1.5rem;
		block-size: 1.5rem;
		color: var(--stone-800);
	}

	.metric-tile:is(:hover, :focus-within) .metric-tile-help-link {
		background-color: var(--stone-100);
		color: var(--stone-800);
	}

	.metric-tile .metric-tile-help-link:is(:hover, :focus-visible) {
		background-color: var(--blue-100);
		color: var(--blue-700);
		text-decoration: underline;
	}

	.metric-tile-help-link:is(:hover, :focus-visible) .icon {
		color: currentColor;
	}

	.metric-tile-help-link:focus-visible {
		outline: 2px solid var(--focus-ring);
		outline-offset: 2px;
	}

	@media (hover: none), (forced-colors: active) {
		.metric-tile-help-link {
			color: var(--stone-800);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.metric-tile-help-link {
			transition:
				background-color 0.3s ease,
				color 0.3s ease;
		}
	}
`;
