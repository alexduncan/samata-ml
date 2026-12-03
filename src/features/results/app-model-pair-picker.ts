import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { buttonStyles } from '../../styles/button.styles';
import { resultsStyles } from '../../styles/results.styles';
import { modelSwatchStyles } from '../../styles/model-swatch.styles';
import type { ModelOptionView } from './app-comparison-model-selector';

/** Text supplied by the connected comparison view. */
export interface ModelPairPickerLabels {
	/** When supplied, groups the two selections and Swap in a named fieldset. */
	legend?: string;
	modelA: string;
	modelB: string;
	swap: string;
	order: string;
}
/** Empty labels supplied until translations are provided. */
export const DEFAULT_MODEL_PAIR_PICKER_LABELS: ModelPairPickerLabels = {
	modelA: '',
	modelB: '',
	swap: '',
	order: ''
};
/** An atomic ordered-pair change. */
export interface ModelPairChangeDetail {
	pairA: number;
	pairB: number;
}

/**
 * Selects and swaps an ordered pair of models.
 * @fires app-model-pair-change - Both model numbers in their new order.
 */
@customElement('app-model-pair-picker')
export class AppModelPairPicker extends LitElement {
	static override styles = [
		buttonStyles,
		resultsStyles,
		modelSwatchStyles,
		css`
			button:focus-visible {
				outline: 2px solid var(--focus-ring);
				outline-offset: 2px;
			}
			button {
				font-family: inherit;
			}
		`
	];
	/** Available labelled models. */
	@property({ attribute: false }) accessor models: readonly ModelOptionView[] = [];
	/** Model currently assigned to A. */
	@property({ attribute: false }) accessor pairA: number | null = null;
	/** Model currently assigned to B. */
	@property({ attribute: false }) accessor pairB: number | null = null;
	/** Translated visible labels and committed order announcement. */
	@property({ attribute: false }) accessor labels: ModelPairPickerLabels =
		DEFAULT_MODEL_PAIR_PICKER_LABELS;
	private announced = '';
	private initialised = false;
	private valid = false;

	override willUpdate(changed: PropertyValues<this>): void {
		this.valid =
			this.pairA !== null &&
			this.pairB !== null &&
			this.pairA !== this.pairB &&
			this.models.some((model) => model.num === this.pairA) &&
			this.models.some((model) => model.num === this.pairB);
		if (this.initialised && (changed.has('pairA') || changed.has('pairB')))
			this.announced = this.labels.order;
		this.initialised = true;
	}

	private emit(pairA: number | null, pairB: number | null): void {
		if (
			pairA === null ||
			pairB === null ||
			pairA === pairB ||
			!this.models.some((model) => model.num === pairA) ||
			!this.models.some((model) => model.num === pairB)
		)
			return;
		this.dispatchEvent(
			new CustomEvent<ModelPairChangeDetail>('app-model-pair-change', {
				detail: { pairA, pairB },
				bubbles: true,
				composed: true
			})
		);
	}
	private changeA(event: Event): void {
		this.emit(Number((event.currentTarget as HTMLSelectElement).value), this.pairB);
	}
	private changeB(event: Event): void {
		this.emit(this.pairA, Number((event.currentTarget as HTMLSelectElement).value));
	}
	private swap(): void {
		if (this.valid) this.emit(this.pairB, this.pairA);
	}

	private renderSelect(side: 'a' | 'b', withSwatch: boolean) {
		const isA = side === 'a';
		const selected = isA ? this.pairA : this.pairB;
		const disabled = isA ? this.pairB : this.pairA;
		const model = withSwatch ? this.models.find((option) => option.num === selected) : null;
		return html`
			<label for=${`pair-${side}`}>${isA ? this.labels.modelA : this.labels.modelB}</label>
			${model
				? html`<span class=${`swatch swatch-${model.color}`} aria-hidden="true"
						>${model.num}</span
					>`
				: nothing}
			<select
				id=${`pair-${side}`}
				.value=${selected === null ? '' : String(selected)}
				@change=${isA ? this.changeA : this.changeB}>
				${repeat(
					this.models,
					(model) => model.num,
					(model) =>
						html`<option
							value=${model.num}
							?disabled=${model.num === disabled}
							?selected=${model.num === selected}>
							${model.num} ${model.label}
						</option>`
				)}
			</select>
		`;
	}

	override render() {
		const fieldset = Boolean(this.labels.legend);
		const swap = html`
			<button
				class=${fieldset ? 'btn comparison-pair-swap' : nothing}
				type="button"
				?disabled=${!this.valid}
				@click=${this.swap}>
				${this.labels.swap}
			</button>
		`;
		return html`
			${fieldset
				? html`
						<fieldset class="comparison-pair-controls results-control-group">
							<legend>${this.labels.legend}</legend>
							<div class="results-control-fields">
								<div class="results-control-field">
									${this.renderSelect('a', false)}
								</div>
								<div class="results-control-field">
									${this.renderSelect('b', false)}
								</div>
								${swap}
							</div>
						</fieldset>
					`
				: html`${this.renderSelect('a', true)} ${this.renderSelect('b', true)} ${swap}`}
			<span role="status" class="visually-hidden">${this.announced || nothing}</span>
		`;
	}
}

declare global {
	interface HTMLElementTagNameMap {
		'app-model-pair-picker': AppModelPairPicker;
	}
}
