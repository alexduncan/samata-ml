import { css, type CSSResult } from 'lit';
import { metricTooltipStyles } from './metric-tooltip.styles';

/**
 * Shared rules for results elements, including chart figures, native disclosures and
 * keyboard-scrollable table regions. Follows COMPONENTS.md §6.2.
 */
export const resultsStyles: CSSResult = css`
	${metricTooltipStyles}

	:host {
		display: block;
	}

	:host([hidden]) {
		display: none;
	}

	figure {
		margin: 0;
	}

	:is(figure, .table-region) + :is(figure, .table-region) {
		margin-block-start: 1rem;
	}

	figcaption {
		margin-block-end: 0.5rem;
	}

	.caption-title {
		display: block;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.chart {
		inline-size: 100%;
	}

	:is(.comparison-summary-chart, .results-chart) {
		box-sizing: border-box;
		border: 1px solid var(--stone-200);
		border-radius: 0.5rem;
		background-color: var(--surface);
		padding: 1rem;
		max-inline-size: calc(60rem + 2rem + 2px);
	}

	:is(.comparison-summary-chart, .results-chart) .caption-title {
		color: var(--stone-900);
		font-weight: 500;
		font-size: 1rem;
	}

	:is(.comparison-summary-chart, .results-chart) .chart svg text {
		font-size: 0.75rem;
	}

	:is(.comparison-summary-chart, .results-chart)
		.chart
		:is([data-plot-axis-text], [data-plot-probe])
		text {
		font-size: 0.875rem;
	}

	:is(.comparison-summary-chart, .results-chart) .chart-legend {
		font-size: 0.875rem;
	}

	:is(.comparison-chart-scroll, .results-chart-scroll) {
		min-inline-size: 0;
		overflow-x: auto;
	}

	:is(.comparison-chart-scroll, .results-chart-scroll) > .chart {
		min-inline-size: 34rem;
	}

	:is(.comparison-chart-scroll, .results-chart-scroll):focus-visible {
		outline: 2px solid var(--focus-ring);
		outline-offset: -2px;
	}

	.results-chart--square {
		max-inline-size: calc(45rem + 2rem + 2px);
	}

	.results-chart--square .results-chart-scroll > .chart {
		min-inline-size: 28rem;
	}

	.exact-value {
		display: inline-block;
	}

	.exact-value:focus-visible {
		outline: 2px solid var(--focus-ring);
		outline-offset: 2px;
	}

	.caption-title:has(> .swatch) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem;
	}
	.caption-title > .swatch {
		margin-inline-end: 0.25rem;
	}

	.confusion-matrix {
		flex: none;
		border-collapse: collapse;
		inline-size: 18rem;
		table-layout: fixed;
	}

	.confusion-matrix .actual-columns {
		inline-size: 2rem;
	}

	.confusion-matrix .predicted-columns {
		inline-size: 7rem;
	}

	.confusion-matrix--multiclass {
		inline-size: max-content;
		table-layout: auto;
		font-size: 0.875rem;
	}

	.confusion-layout {
		display: flex;
		gap: 1.5rem;
		margin-block: 0.75rem;
		inline-size: max-content;
	}

	.confusion-matrix th {
		color: var(--stone-800);
		font-weight: 500;
		font-size: 0.875rem;
	}

	.confusion-matrix th > span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.confusion-matrix thead th {
		padding-block-end: 0.5rem;
		text-align: center;
	}

	.confusion-matrix thead th > span {
		display: block;
	}

	.confusion-matrix tbody th {
		vertical-align: middle;
		padding-inline: 0.25rem;
		text-align: center;
	}

	.confusion-matrix tbody th > span {
		display: inline-block;
		vertical-align: middle;
		transform: rotate(180deg);
		max-inline-size: 6.875rem;
		writing-mode: vertical-rl;
		text-align: start;
	}

	.confusion-matrix th[scope='rowgroup'] > span {
		max-inline-size: 13.5rem;
	}

	.confusion-matrix td:is([data-intensity], .is-undefined) {
		border: 1px solid var(--stone-900);
		padding: 0;
	}

	.confusion-matrix td.is-undefined {
		background-color: var(--stone-100);
		color: var(--stone-900);
	}

	.confusion-matrix--multiclass th[scope='row'] {
		padding-inline: 0.5rem;
		min-inline-size: 6rem;
	}

	.confusion-matrix--multiclass th[scope='row'] > span {
		display: block;
		transform: none;
		max-inline-size: 12rem;
		writing-mode: horizontal-tb;
		text-align: center;
	}

	.confusion-cell {
		display: grid;
		place-content: center;
		place-items: center;
		box-sizing: border-box;
		padding: 1rem;
		aspect-ratio: 1;
		inline-size: 100%;
		text-align: center;
	}

	.confusion-cell.not-confused {
		box-shadow: inset 0 0 0 0.5rem color-mix(in srgb, var(--surface) 20%, transparent);
	}

	.confusion-matrix--multiclass .confusion-cell {
		inline-size: 7rem;
	}

	.confusion-matrix--multiclass th[scope='col'] > span {
		max-inline-size: 7rem;
	}

	.confusion-matrix--multiclass .not-confused .confusion-value {
		font-weight: 700;
	}

	.confusion-label {
		display: block;
		font-weight: 500;
		font-size: 0.875rem;
	}

	.confusion-value,
	.confusion-support,
	.confusion-count {
		font-variant-numeric: tabular-nums;
	}

	.confusion-matrix-legend {
		display: grid;
		grid-template-columns: 0.75rem max-content;
		gap: 0.5rem;
	}

	.confusion-matrix-legend .legend {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
	}

	.confusion-matrix-legend .gradient {
		border: 1px solid var(--neutral-800);
		border-radius: 0.125rem;
		background: linear-gradient(to bottom, var(--surface), var(--teal-500), var(--blue-600));
	}

	@media (forced-colors: active), print {
		.confusion-cell.not-confused {
			outline: 2px solid currentColor;
			outline-offset: -4px;
		}
	}

	.results-evidence-table :is(.cell-float, .cell-percentage) {
		padding-inline-end: 0.5rem;
		font-variant-numeric: tabular-nums;
		text-align: end;
	}

	.results-evidence-table .cell-note {
		color: var(--stone-700);
		font-size: 0.75rem;
		text-align: center;
	}

	.results-evidence-table.table-compact th.cell-subheading {
		border: none;
		background-color: var(--stone-800);
		padding: 0.5rem;
		color: var(--surface);
	}

	.chart-sides {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
	}

	.chart-sides > span {
		max-inline-size: 50%;
		overflow-wrap: anywhere;
	}

	.visually-hidden {
		position: absolute;
		clip-path: inset(50%);
		margin: -1px;
		border: 0;
		padding: 0;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		white-space: nowrap;
	}

	.chart-legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		padding: 0;
		list-style: none;
	}

	.chart-legend li {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}

	.chart-legend .amber {
		outline: 1.5px solid var(--stone-900);
	}

	details > summary,
	button,
	input,
	select {
		min-block-size: 24px;
	}

	details {
		margin-block-start: 0.5rem;
	}

	summary {
		cursor: pointer;
		padding-block: 0.25rem;
	}

	summary:focus-visible,
	.table-region:focus-visible,
	select:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--focus-ring);
		outline-offset: 2px;
	}

	.table-region {
		position: relative;
		contain: inline-size;
		max-inline-size: 100%;
		overflow-x: auto;
	}
	:host(
			:is(
				app-model-results,
				app-class-metrics-table,
				app-classee-strips,
				app-threshold-explorer,
				app-reliability-diagram
			)
		)
		.table-region,
	.confusion-figure .table-region {
		max-inline-size: calc(60rem + 2rem + 2px);
	}

	.table-region .table {
		inline-size: max-content;
		min-inline-size: 100%;
	}

	caption {
		padding-block: 0.25rem;
		font-weight: 600;
		text-align: start;
	}

	.table td.number,
	.table th.number {
		text-align: end;
	}

	.muted {
		color: var(--stone-700);
	}

	select {
		border: 1px solid var(--stone-600);
		border-radius: 0.25rem;
		background-color: var(--surface);
		padding: 0.25rem 0.5rem;
		max-inline-size: 100%;
		color: var(--stone-900);
		font-size: 1rem;
		font-family: inherit;
	}

	.training-summary {
		margin-inline: min(2rem, 5%);
		margin-block: 0 2rem;
		border: 1px solid var(--stone-300);
		border-radius: 0.5rem;
		background-color: var(--stone-100);
		padding: 0.75rem;
	}

	.training-summary > summary {
		min-block-size: 0;
		color: var(--stone-800);
		font-weight: bold;
	}

	.training-summary[open] > summary {
		margin-block-end: 0.5rem;
	}

	.description-list {
		display: grid;
		grid-template-columns: minmax(0, 10rem) minmax(0, 40rem);
		align-items: stretch;
		margin: 0;
	}

	.description-list > :is(dt, dd) {
		border-block-end: 1px solid var(--stone-300);
		padding-block: 0.5rem;
		font-size: 0.875rem;
	}

	.description-list > dt {
		display: flex;
		align-items: center;
		padding-inline-end: 1rem;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.description-list > dd {
		margin: 0;
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}

	.description-list > :is(dt:last-of-type, dd:last-child) {
		border-block-end: none;
	}

	.description-list dd > :first-child {
		margin-block-start: 0;
	}

	.description-list .chiclet {
		margin-inline-start: 0.5rem;
	}

	.classification-performance .table {
		min-inline-size: min(100%, 30rem);
		max-inline-size: 30rem;
	}
	.training-value {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.training-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-inline-start: auto;
	}
	.selected-features {
		column-width: 10rem;
		column-count: 3;
	}
	.selected-features > li {
		break-inside: avoid-column;
	}

	.results-section {
		margin: 2rem clamp(1rem, 3vw, 2rem);
	}

	.results-section-header {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-areas: 'title action' 'description action';
		align-items: center;
		gap: 0.25rem 1rem;
		border-block-end: 1px solid var(--stone-200);
		padding-block-end: 0.5rem;
	}

	.results-section-title {
		grid-area: title;
		margin: 0;
		color: var(--stone-900);
		font-weight: 500;
		font-size: 1.25rem;
	}

	.results-section-description {
		grid-area: description;
		margin: 0;
		color: var(--stone-700);
		font-size: 0.875rem;
		line-height: 1.5rem;
		toverflow-wrap: anywhere;
	}

	.results-section-actions {
		grid-area: action;
		align-self: center;
	}

	.results-section-summary,
	.results-section-details {
		margin-block: 1rem;
		min-inline-size: 0;
	}

	.results-section-summary:empty {
		margin-block: 0;
	}

	@media (width <= 28rem) {
		.results-section-header {
			grid-template-columns: minmax(0, 1fr);
			grid-template-areas: 'title' 'description' 'action';
		}
	}

	.results-control-group {
		box-sizing: border-box;
		margin: 0;
		border: 1px solid var(--stone-300);
		border-radius: 0.75rem;
		background: var(--stone-50);
		padding: 0.75rem 1rem 1rem;
		min-inline-size: 0;
	}

	.results-control-group > legend {
		padding-inline: 0.375rem;
		font-weight: 600;
	}

	.results-control-fields {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 0.75rem;
	}

	.results-control-field,
	.results-control-field > label:has(> select) {
		display: grid;
		gap: 0.25rem;
		min-inline-size: 0;
	}

	.results-control-field {
		flex: 1 1 13rem;
	}

	.results-control-field select {
		box-sizing: border-box;
		inline-size: 100%;
		min-block-size: 3rem;
	}

	.results-control-choice {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-block-size: 3rem;
	}

	.results-control-group .comparison-pair-swap {
		min-block-size: 3rem;
	}
`;
