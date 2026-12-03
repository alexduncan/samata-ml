import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent } from 'storybook/test';
import {
	AppSingleModelResultsPreview,
	previewCase
} from '../../../.storybook/fixtures/single-model-results-preview';

const meta = {
	title: 'Results/Single Model Results Preview',
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do review each trained German Credit run and its independently opened details. The preview reuses complete fold and threshold charts, so their own controls and tables remain alongside the proposed section layout; this combined placement is a preview-only chart-layout limit. Do not treat the temporary threshold as a changed saved model.'
			}
		}
	}
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function story(index: number): Story {
	return {
		render: () => new AppSingleModelResultsPreview(previewCase(index)),
		play: async ({ canvasElement }) => {
			const host = canvasElement.querySelector<AppSingleModelResultsPreview>(
				'app-single-model-results-preview'
			)!;
			await host.updateComplete;
			const root = host.shadowRoot!;
			const buttons = [
				...root.querySelectorAll<HTMLButtonElement>('.results-section-actions button')
			];
			expect(buttons).toHaveLength(6);
			expect(
				buttons.every((button) => button.getAttribute('aria-expanded') === 'false')
			).toBe(true);
			expect(root.querySelector('.confusion-matrix')).not.toBeNull();
			for (const cell of root.querySelectorAll<HTMLElement>('.confusion-cell')) {
				const style = getComputedStyle(cell);
				const luminance = (colour: string) => {
					const channels = colour
						.match(/\d+(?:\.\d+)?/g)!
						.slice(0, 3)
						.map(Number)
						.map((value) => {
							const c = value / 255;
							return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
						});
					return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
				};
				const foreground = luminance(style.color),
					background = luminance(style.backgroundColor);
				expect(
					(Math.max(foreground, background) + 0.05) /
						(Math.min(foreground, background) + 0.05)
				).toBeGreaterThanOrEqual(4.5);
				expect(cell.getAttribute('headers')!.split(' ')).toHaveLength(4);
			}
			expect(root.textContent).toContain(
				new Intl.NumberFormat('en-GB', {
					style: 'percent',
					maximumFractionDigits: 1
				}).format(previewCase(index).evaluation.pooled.test.balancedAccuracy)
			);
			buttons[0]!.focus();
			await userEvent.keyboard('{Enter}');
			expect(root.activeElement).toBe(buttons[0]);
			expect(buttons[0]).toHaveAttribute('aria-expanded', 'true');
			expect(buttons[1]).toHaveAttribute('aria-expanded', 'false');
			await userEvent.keyboard('{Enter}');
			expect(root.activeElement).toBe(buttons[0]);
			expect(buttons[0]).toHaveAttribute('aria-expanded', 'false');
			expect(root.textContent!.replace(/\s+/g, ' ')).toContain('Four-fold Cross-Validation');
			expect(root.textContent).toContain(
				new Intl.NumberFormat('en-GB', {
					style: 'percent',
					maximumFractionDigits: 1
				}).format(previewCase(index).evaluation.pooled.test.macroF1)
			);
			await userEvent.click(buttons[2]!);
			expect(root.querySelector('#folds-details')).not.toBeNull();
			expect(root.querySelector('#folds-details')!.textContent).toContain('Fold mean');
			await userEvent.click(buttons[3]!);
			expect(
				root.querySelector('#predictions-details app-class-metrics-table')
			).not.toBeNull();
			await userEvent.click(buttons[1]!);
			expect(root.querySelector('#overview-details')!.textContent).toContain(
				index === 7 ? 'decision function scores' : 'probabilities'
			);
			if (index === 7) {
				expect(root.textContent).toContain('Probability evidence is unavailable');
				expect(root.textContent).toContain(
					'Unavailable because probability estimates are unavailable'
				);
			} else {
				expect(root.querySelector('app-threshold-explorer')).not.toBeNull();
				expect(root.textContent).toContain('Expected calibration error');
			}
			const link = root.querySelector<HTMLAnchorElement>('a[href="#balanced-definition"]')!;
			await userEvent.click(link);
			expect(root.activeElement).toBe(root.querySelector('#balanced-definition'));
			await userEvent.click(buttons[1]!);
			await userEvent.click(buttons[2]!);
			await userEvent.click(buttons[3]!);
			(root.activeElement as HTMLElement | null)?.blur();
			root.querySelector('h1')!.scrollIntoView({ block: 'start' });
		}
	};
}
/** Logistic Regression trained on German Credit. */
export const LogisticRegression = story(0);
/** Decision Tree trained on German Credit. */
export const DecisionTree = story(1);
/** K-Nearest Neighbours trained on German Credit. */
export const KNearestNeighbours = story(2);
/** Gaussian Naive Bayes trained on German Credit. */
export const GaussianNaiveBayes = story(3);
/** Multinomial Naive Bayes trained on German Credit. */
export const MultinomialNaiveBayes = story(4);
/** Bernoulli Naive Bayes trained on German Credit. */
export const BernoulliNaiveBayes = story(5);
/** Multilayer Perceptron trained on German Credit. */
export const MultilayerPerceptron = story(6);
/** Support Vector Classifier trained on German Credit. */
export const SupportVectorClassifier = story(7);

/** A narrow right-to-left canvas with long class labels, retaining the captured scores. */
export const LongLabelRTL: Story = {
	render: () => {
		const item = structuredClone(previewCase(0));
		item.evaluation.classLabels = item.evaluation.classLabels.map(
			(label) => label + ' with a long descriptive label'
		);
		const wrapper = document.createElement('div');
		wrapper.dir = 'rtl';
		wrapper.style.inlineSize = '320px';
		wrapper.append(new AppSingleModelResultsPreview(item));
		return wrapper;
	},
	play: async ({ canvasElement }) => {
		const host = canvasElement.querySelector<AppSingleModelResultsPreview>(
			'app-single-model-results-preview'
		)!;
		await host.updateComplete;
		expect(getComputedStyle(host).direction).toBe('rtl');
		expect(host.shadowRoot!.querySelector('.confusion-matrix')!.textContent).toContain(
			'long descriptive label'
		);
		expect(host.scrollWidth).toBeLessThanOrEqual(host.clientWidth);
	}
};
