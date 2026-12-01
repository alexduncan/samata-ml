import { LitElement, css, html, unsafeCSS, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import aligned from '../../specification/mockups/04-1_results-comparison-aligned.html?raw';
import mixed from '../../specification/mockups/04-2_results-comparison-mixed.html?raw';
import states from '../../specification/mockups/04-3_results-comparison-states.html?raw';
import formCss from '../../specification/mockups/css/base.css?raw';
import draftNotificationCss from '../../specification/mockups/css/notifications.css?raw';
import resultsCss from '../../specification/mockups/css/results.css?raw';
import compareTableCss from '../../specification/mockups/css/compare-table.css?raw';
import { buttonStyles } from '../../src/styles/button.styles';
import { chicletStyles } from '../../src/styles/chiclet.styles';
import { modelSwatchStyles } from '../../src/styles/model-swatch.styles';
import { notificationStyles } from '../../src/styles/notification.styles';
import { pageHeaderStyles } from '../../src/styles/page-header.styles';
import { tableStyles } from '../../src/styles/table.styles';
import '../../src/features/shell/app-sidebar';
import { installComparisonReview } from './compare-results-review-controls.js';

/** The three sample evaluations used to review the comparison design. */
export type ComparisonReviewScenario = 'aligned' | 'mixed' | 'states';

const samples = { aligned, mixed, states };

function readSample(scenario: ComparisonReviewScenario) {
	const document = new DOMParser().parseFromString(samples[scenario], 'text/html');
	const main = document.querySelector('main')!;
	// Read only the trusted layout from the repository. Canvas behaviour is installed separately.
	main.querySelectorAll('script').forEach((script) => script.remove());
	main.querySelector('h1')?.setAttribute('tabindex', '-1');
	return {
		icons: document.querySelector('body > svg')!.outerHTML,
		results: main.innerHTML
	};
}

/** Story-only comparison layout using the production shell and the current design fixtures. */
@customElement('app-compare-results-review')
export class AppCompareResultsReview extends LitElement {
	static override styles = [
		unsafeCSS(formCss),
		buttonStyles,
		chicletStyles,
		modelSwatchStyles,
		tableStyles,
		unsafeCSS(draftNotificationCss),
		notificationStyles,
		pageHeaderStyles,
		unsafeCSS(resultsCss),
		unsafeCSS(compareTableCss),
		css`
			:host {
				display: block;
			}

			main {
				margin-left: 0;
				margin-inline-start: var(--sidebar-width);
			}

			@media (width <= 50rem) {
				main {
					margin-inline-start: 0;
				}
			}

			.icon {
				display: block;
				flex: none;
				inline-size: 1.5rem;
				block-size: 1.5rem;
				color: currentColor;
			}

			.visually-hidden {
				position: absolute;
				clip-path: inset(50%);
				inline-size: 1px;
				block-size: 1px;
				overflow: hidden;
				white-space: nowrap;
			}

			[hidden] {
				display: none;
			}
		`
	];

	/** Review scenario to load into the canvas. */
	@property({ attribute: false }) accessor scenario: ComparisonReviewScenario = 'aligned';

	private disconnectReview?: () => void;

	/** Restore interaction bindings if Storybook reattaches the existing canvas. */
	override connectedCallback(): void {
		super.connectedCallback();
		this.requestUpdate();
	}

	/** Release the canvas listeners and chart observer when leaving the canvas. */
	override disconnectedCallback(): void {
		this.disconnectReview?.();
		this.disconnectReview = undefined;
		super.disconnectedCallback();
	}

	protected override updated(changed: PropertyValues<this>): void {
		if (!this.isConnected || (this.disconnectReview && !changed.has('scenario'))) return;
		this.disconnectReview?.();
		this.disconnectReview = installComparisonReview(this.shadowRoot!, this.scenario);
	}

	protected override render() {
		const sample = readSample(this.scenario);
		return html`
			<div class="results-preview">
				${unsafeHTML(sample.icons)}
				<app-sidebar></app-sidebar>
				<main id="content">${unsafeHTML(sample.results)}</main>
			</div>
		`;
	}
}
