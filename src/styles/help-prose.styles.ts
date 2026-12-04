import { css, type CSSResult } from 'lit';

/** Layout for compiled Help article figures, callouts, disclosures and tables. */
export const helpProseStyles: CSSResult = css`
	.modal-content {
		.help-navigation {
			overflow-wrap: anywhere;
		}

		.help-figure {
			margin-inline: 0;
			max-inline-size: 100%;
		}

		.help-figure-image {
			display: block;
			max-inline-size: 100%;
			block-size: auto;
		}

		.concept-callout,
		.help-details,
		.help-children,
		.option-facts {
			margin-block: 1rem;
		}

		.help-details > summary {
			cursor: pointer;
			min-inline-size: 1.5rem;
			min-block-size: 1.5rem;
		}

		a:focus-visible,
		.help-article :is(h2, h3, h4, h5, h6):focus-visible,
		.help-details > summary:focus-visible {
			outline: 2px solid var(--focus-ring);
			outline-offset: 2px;
		}

		.help-children p {
			margin-block-start: 0;
		}

		.option-facts {
			border-collapse: collapse;
			inline-size: 100%;
			table-layout: fixed;
		}

		.option-facts caption,
		.option-facts th,
		.option-facts td {
			text-align: start;
			overflow-wrap: anywhere;
		}

		.option-facts th,
		.option-facts td {
			vertical-align: top;
			padding: 0.25rem;
		}

		.ui-label {
			overflow-wrap: anywhere;
		}
	}
`;
