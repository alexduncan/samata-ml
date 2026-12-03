import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import { notificationStyles } from '../../styles/notification.styles';
import { resultsStyles } from '../../styles/results.styles';
import type { ModelColor } from '../../types/state';

/** A labelled model choice and its assigned swatch. */
export interface ModelOptionView {
	num: number;
	label: string;
	readonly color: ModelColor;
}

/** Detail of a valid model-selection change. */
export interface ComparisonSelectionChangeDetail {
	selected: number[];
}

/** One numbered model choice and, when disabled, its visible reason. */
export interface ComparisonControlModelOption extends ModelOptionView {
	unavailableReason?: string;
}

/** Localised legend and selection-limit message. */
export interface ComparisonModelSelectorLabels {
	models: string;
	limit: string;
}

const maximumSelection = 8;

function orderedUnique(values: readonly number[]): number[] {
	return [...new Set(values)].sort((a, b) => a - b);
}

function sameSelection(a: readonly number[], b: readonly number[]): boolean {
	return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * Presents model choices and keeps over-limit attempts local until corrected.
 * @fires app-comparison-selection-change - The next valid selection in model-number order.
 */
@customElement('app-comparison-model-selector')
export class AppComparisonModelSelector extends LitElement {
	static override styles = [
		resultsStyles,
		modelSwatchStyles,
		notificationStyles,
		css`
			.model-fieldset {
				margin: 0;
				border: 0;
				padding: 0;
				min-inline-size: 0;
			}

			.model-fieldset legend {
				padding: 0;
				color: var(--stone-900);
				font-weight: 500;
				font-size: 0.875rem;
			}

			.model-toggles {
				display: grid;
				grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr));
				gap: 0.5rem;
				margin-block-start: 0.5rem;
			}

			.model-toggle {
				display: flex;
				align-items: center;
				gap: 0.5rem;
				cursor: pointer;
				border: 1px solid var(--stone-100);
				border-radius: 0.5rem;
				background-color: var(--stone-100);
				padding: 0.5rem;
				min-inline-size: 0;
				color: var(--stone-700);
				font-weight: 500;
				font-size: 0.875rem;
			}

			.model-toggle:hover {
				border-color: var(--stone-200);
				background-color: var(--stone-50);
			}

			.model-toggle:has(input:checked) {
				border-color: var(--stone-900);
				background-color: var(--surface);
				color: var(--stone-900);
			}

			.model-toggle:has(input:disabled) {
				cursor: not-allowed;
			}

			.model-toggle:has(input:focus-visible) {
				outline: 2px solid var(--focus-ring);
				outline-offset: 2px;
			}

			.model-toggle input {
				flex: none;
				font-family: inherit;
			}

			.model-name {
				overflow-wrap: anywhere;
			}

			.model-name small {
				display: block;
			}

			.notification-error {
				margin-block: 0.75rem 0;
				border: 2px solid var(--red-700);
				background-color: var(--red-100);
				color: var(--red-700);
			}

			.notification .icon {
				flex: none;
				inline-size: 1.5rem;
				block-size: 1.5rem;
			}
		`
	];

	/** Model choices in display order. */
	@property({ attribute: false }) accessor models: readonly ComparisonControlModelOption[] = [];

	/** Last selection confirmed by the consumer. */
	@property({ attribute: false }) accessor selected: readonly number[] = [];

	/** Translated text supplied by the consumer. */
	@property({ attribute: false }) accessor labels: ComparisonModelSelectorLabels = {
		models: '',
		limit: ''
	};

	@state() private accessor draft: number[] | null = null;
	private confirmed: number[] = [];
	private eligible: number[] = [];
	private announcement = '';

	override willUpdate(changed: PropertyValues<this>): void {
		if (changed.has('models') || changed.has('selected')) {
			const confirmed = orderedUnique(this.selected);
			const eligible = orderedUnique(
				this.models
					.filter((model) => model.unavailableReason === undefined)
					.map((model) => model.num)
			);
			if (
				!sameSelection(confirmed, this.confirmed) ||
				!sameSelection(eligible, this.eligible)
			) {
				this.draft = null;
				this.announcement = '';
			}
			this.confirmed = confirmed;
			this.eligible = eligible;
		}
	}

	private changeSelection(event: Event): void {
		const input = event.currentTarget as HTMLInputElement;
		const num = Number(input.value);
		if (!this.eligible.includes(num)) return;

		const current = this.draft ?? this.confirmed;
		const requested = input.checked
			? orderedUnique([...current, num])
			: current.filter((value) => value !== num);
		if (requested.length > maximumSelection) {
			if (!this.draft) this.announcement = this.labels.limit;
			this.draft = requested;
			return;
		}

		this.draft = null;
		this.announcement = '';
		this.requestUpdate();
		if (sameSelection(requested, this.confirmed)) return;
		this.dispatchEvent(
			new CustomEvent<ComparisonSelectionChangeDetail>('app-comparison-selection-change', {
				detail: { selected: requested },
				bubbles: true,
				composed: true
			})
		);
	}

	override render() {
		const checked = this.draft ?? this.confirmed;
		return html`
			<fieldset
				class="model-fieldset"
				aria-describedby=${ifDefined(this.draft ? 'model-selection-error' : undefined)}>
				<legend>${this.labels.models}</legend>
				<div class="model-toggles">
					${repeat(
						this.models,
						(model) => model.num,
						(model) => html`
							<label class="model-toggle">
								<input
									type="checkbox"
									value=${model.num}
									.checked=${live(checked.includes(model.num))}
									?disabled=${model.unavailableReason !== undefined}
									@change=${this.changeSelection} />
								<span class=${`swatch swatch-${model.color}`}>${model.num}</span>
								<span class="model-name">
									${model.label}
									${model.unavailableReason === undefined
										? nothing
										: html`<small>${model.unavailableReason}</small>`}
								</span>
							</label>
						`
					)}
				</div>
				${this.draft
					? html`<div class="notification notification-error" id="model-selection-error">
							<svg
								class="icon"
								aria-hidden="true"
								focusable="false"
								viewBox="0 0 24 24"
								fill="currentColor"
								fill-rule="evenodd">
								<path
									d="M13.3 2c1 .4 1.5 1.5 2.5 3.6l5 10c1 2 1.5 2.9 1.3 3.8a3 3 0 0 1-1.2 2q-1 .8-4 .6H7.1q-3.1.1-4-.5a3 3 0 0 1-1.3-2c-.2-1 .3-2 1.3-4l5-9.9q1.3-3 2.5-3.6a3 3 0 0 1 2.6 0M12 16.8a1.3 1.3 0 1 0 0 2.5 1.3 1.3 0 0 0 0-2.6m0-10.3a1 1 0 0 0-.9.5L11 8.1v4.8l.1 1a1 1 0 0 0 1.8 0l.1-1V8.1l-.1-1a1 1 0 0 0-.9-.6"></path>
							</svg>
							<p class="notification-text">${this.labels.limit}</p>
						</div>`
					: nothing}
				<p class="visually-hidden" role="status">${this.announcement || nothing}</p>
			</fieldset>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-comparison-model-selector': AppComparisonModelSelector;
	}
}
