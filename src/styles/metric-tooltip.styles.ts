import { css, type CSSResult } from 'lit';

/** Styles the three text fields in a slotted metric tooltip in the consumer's DOM. */
export const metricTooltipStyles: CSSResult = css`
	.tooltip-surface > .metric-name {
		color: var(--neutral-100);
		font-weight: 600;
		font-size: 0.75rem;
	}

	.tooltip-surface > .metric-value {
		font-weight: 400;
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
	}

	.tooltip-surface > .metric-units {
		color: var(--neutral-300);
		font-weight: 400;
		font-size: 0.75rem;
	}
`;
