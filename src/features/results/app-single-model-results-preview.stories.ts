import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, userEvent } from 'storybook/test';
import {
	AppSingleModelResultsPreview,
	previewCase
} from '../../../.storybook/fixtures/single-model-results-preview';
import { expectQuantitativeChart } from '../../../tests/fixtures/results/chart-presentation';
import { importanceModelStatus } from './importance-comparison-view-model';
import type { StoredEvaluation } from '../../types/model-evaluation';
import {
	englishReliabilityLabels,
	englishThresholdLabels
} from '../../../tests/fixtures/results/labels';

const meta = {
	title: 'Results/Single Model Results Preview',
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do use the Training Details disclosure, then open a section to inspect its evidence. Focus, hover or tap a value for its exact figure and unit. Do not treat the temporary threshold as a changed saved model.'
			}
		}
	}
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function luminance(colour: string) {
	const [r, g, b] = colour
		.match(/\d+(?:\.\d+)?/g)!
		.slice(0, 3)
		.map((value) => {
			const c = Number(value) / 255;
			return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
		});
	return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function description(root: ShadowRoot, id: string) {
	const trigger = root.getElementById(id);
	expect(trigger?.closest('ui-tooltip')).not.toBeNull();
	const descriptions = trigger!.getAttribute('aria-describedby')!.split(' ');
	const surface = root.getElementById(descriptions.at(-1)!)!;
	expect(surface).toHaveClass('tooltip-surface');
	return Array.from(surface.children, (field) => field.textContent!.trim()).join(' ');
}

function expectMatrixLayout(figure: HTMLElement, longLabels = false) {
	const table = figure.querySelector('table')!;
	const legend = figure.querySelector('aside')!;
	const layout = getComputedStyle(figure.querySelector('.confusion-layout')!);
	const gradient = getComputedStyle(legend.querySelector('.gradient')!);
	const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
	const tableRect = table.getBoundingClientRect();
	const legendRect = legend.getBoundingClientRect();
	const rtl = getComputedStyle(figure).direction === 'rtl';
	const gap = rtl ? tableRect.left - legendRect.right : legendRect.left - tableRect.right;
	expect(gap).toBeCloseTo(rem * 1.5, 0);
	expect(layout.marginBlockStart).toBe(`${rem * 0.75}px`);
	expect(layout.marginBlockEnd).toBe(`${rem * 0.75}px`);
	expect(gradient.borderTopWidth).toBe('1px');
	expect(gradient.borderTopStyle).toBe('solid');
	expect(gradient.borderTopColor).toBe('rgb(30, 41, 59)');
	expect(gradient.borderTopLeftRadius).toBe(`${rem * 0.125}px`);
	expect(getComputedStyle(table).tableLayout).toBe('fixed');
	for (const header of table.querySelectorAll('th')) {
		const label = header.querySelector('span')!;
		const vertical = Boolean(header.closest('tbody'));
		const bounds = header.getBoundingClientRect();
		const labelBounds = label.getBoundingClientRect();
		expect(getComputedStyle(header).fontSize).toBe(`${rem * 0.875}px`);
		expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
		if (vertical) expect(bounds.width).toBeCloseTo(rem * 2, 0);
		expect(labelBounds.left).toBeGreaterThanOrEqual(bounds.left - 1);
		expect(labelBounds.right).toBeLessThanOrEqual(bounds.right + 1);
		expect(labelBounds.top).toBeGreaterThanOrEqual(bounds.top - 1);
		expect(labelBounds.bottom).toBeLessThanOrEqual(bounds.bottom + 1);
		const overflow = vertical
			? label.scrollHeight - label.clientHeight
			: label.scrollWidth - label.clientWidth;
		if (longLabels && label.textContent!.includes('long descriptive label')) {
			expect(overflow).toBeGreaterThan(1);
		} else {
			expect(overflow).toBeLessThanOrEqual(1);
		}
	}
	const labels = [...legend.querySelectorAll('.legend span')];
	expect(labels).toHaveLength(3);
	const labelTops = labels.map((label) => label.getBoundingClientRect().top);
	expect(labelTops[1]).toBeGreaterThan(labelTops[0]!);
	expect(labelTops[2]).toBeGreaterThan(labelTops[1]!);
}

function expectEvidenceSpacing(root: ShadowRoot, count: number, rem: number) {
	const items = root.querySelectorAll(':is(figure, .table-region) + :is(figure, .table-region)');
	expect(items).toHaveLength(count);
	for (const item of items) {
		const gap =
			item.getBoundingClientRect().top -
			item.previousElementSibling!.getBoundingClientRect().bottom;
		expect(gap).toBeCloseTo(rem, 0);
	}
}

function story(index: number): Story {
	return {
		render: () => new AppSingleModelResultsPreview(previewCase(index)),
		play: async ({ canvasElement, step }) => {
			const host = canvasElement.querySelector<AppSingleModelResultsPreview>(
				'app-single-model-results-preview'
			)!;
			await host.updateComplete;
			const root = host.shadowRoot!;
			const training = root.querySelector<HTMLDetailsElement>('.training-summary')!;
			const buttons = [
				...root.querySelectorAll<HTMLButtonElement>('.results-section-actions button')
			];
			const { evaluation, modelNum, modelColour } = previewCase(index);
			const heading = root.querySelector('header.page-header > h1.model-results')!;
			const matrix = root.querySelector<HTMLElement>('figure.confusion-figure')!;
			const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
			await step(
				'RF-IMPORTANCE-3: show this run’s captured importance and availability',
				async () => {
					const run = {
						num: modelNum,
						label: heading.textContent ?? '',
						modelColor: modelColour,
						evaluation: evaluation as unknown as StoredEvaluation
					};
					const status = importanceModelStatus(run);
					const section = root.getElementById('importance-title')!.closest('section')!;
					const chart = section.querySelector('app-importance-comparison');
					if (status === 'eligible') {
						expect(chart).not.toBeNull();
						await chart!.whenSettled();
						expect(chart!.view?.models[0]?.num).toBe(modelNum);
						expect(chart!.view?.rows.map((row) => row.feature).sort()).toEqual(
							[...run.evaluation.featureImportance!.features].sort()
						);
						const captured = run.evaluation.featureImportance!;
						for (const [index, feature] of captured.features.entries()) {
							const means = captured.partitions.map((part) => {
								const values = Array.from(part.importances).slice(
									index * part.nRepeats,
									(index + 1) * part.nRepeats
								);
								return (
									values.reduce((sum, value) => sum + value, 0) / values.length
								);
							});
							const expected =
								means.reduce((sum, value) => sum + value, 0) / means.length;
							expect(
								chart!.view!.rows.find((row) => row.feature === feature)!.cells[0]!
									.meanImportance
							).toBeCloseTo(expected, 12);
						}
						expect(chart!.shadowRoot!.querySelector('svg[role="img"]')).not.toBeNull();
					} else {
						expect(chart).toBeNull();
						expect(section.textContent).toContain(
							status === 'below-baseline'
								? 'did not beat the most-frequent baseline'
								: 'unavailable'
						);
					}
				}
			);
			await step('SMR-G01: Sticky numbered header and consistent model identity', () => {
				expect(heading).toHaveAttribute('tabindex', '-1');
				expect(getComputedStyle(heading.parentElement!).position).toBe('sticky');
				expect(heading.querySelector('.swatch-large')).toHaveClass(`swatch-${modelColour}`);
				expect(heading.querySelector('.swatch-large')).toHaveTextContent(String(modelNum));
				expect(heading.querySelector('.step-model-name')).not.toHaveTextContent(
					/ Results$/
				);
				expect(heading).toHaveTextContent(/ Results$/);
				const caption = matrix.querySelector('figcaption.caption-title')!;
				expect(caption.querySelector('.swatch')).toHaveClass(`swatch-${modelColour}`);
				expect(caption.querySelector('.swatch')).toHaveTextContent(String(modelNum));
				expect(caption.querySelector('.step-model-name')?.textContent).toBe(
					heading.querySelector('.step-model-name')?.textContent
				);
			});

			await step(
				'SMR-F01: Source counts and configured settings use the native training disclosure',
				async () => {
					expect(training.open).toBe(false);
					expect(training.querySelector('summary')).toHaveTextContent('Training Details');
					await userEvent.click(training.querySelector('summary')!);
					expect(training.open).toBe(true);
					const box = getComputedStyle(training);
					const summary = getComputedStyle(training.querySelector('summary')!);
					expect(box.borderTopWidth).toBe('1px');
					expect(box.borderTopStyle).toBe('solid');
					expect(box.borderTopLeftRadius).toBe(`${rem * 0.5}px`);
					expect(box.paddingBlockStart).toBe(`${rem * 0.75}px`);
					expect(box.marginBlockEnd).toBe(`${rem * 2}px`);
					expect(summary.marginBlockEnd).toBe(`${rem * 0.5}px`);
					expect(summary.fontWeight).toBe('700');
					expect(summary.minBlockSize).toBe('0px');
					expect(
						training.querySelector('summary')!.getBoundingClientRect().height
					).toBeGreaterThanOrEqual(24);
					expect(
						[...training.querySelectorAll('dt')].map((term) => term.textContent?.trim())
					).toEqual([
						'Dataset',
						'Model',
						'Source Records',
						'Target',
						'Selected Features',
						'Training Strategy',
						'Hyperparameters',
						'Training Rows',
						'Held-out Rows'
					]);
					expect(training.querySelectorAll('.table.table-compact')).toHaveLength(2);
					expect(training).toHaveTextContent('4-fold Cross-Validation');
					expect(training).toHaveTextContent('Target Class Distribution');
					expect(
						training.querySelectorAll('table')[1]!.tBodies[0]!.rows.length
					).toBeGreaterThan(0);
					expect(training.querySelectorAll('dd')[4]!.querySelectorAll('li')).toHaveLength(
						20
					);
					expect(description(root, 'source-count')).toBe('Source Records 1,000 rows');
					expect(description(root, 'held-out-count')).toBe('Held-out Rows 1,000 rows');
					expect(description(root, 'source-class-0')).toBe('good source rows 700 rows');
					expect(description(root, 'source-class-1')).toBe('bad source rows 300 rows');
					for (let fold = 0; fold < 4; fold += 1) {
						expect(description(root, `train-${fold}`)).toMatch(/ 750 rows$/);
					}
					const summaryControl = training.querySelector('summary')!;
					summaryControl.focus();
					expect(root.activeElement).toBe(summaryControl);
					await userEvent.click(summaryControl);
					expect(training.open).toBe(false);
				}
			);

			await step(
				'SMR-F02: Fixed labels and independently mounted compact evidence',
				async () => {
					expect(buttons).toHaveLength(6);
					expect(
						buttons.every((button) => button.textContent?.trim() === 'Show details')
					).toBe(true);
					buttons[0]!.focus();
					await userEvent.keyboard('{Enter}');
					expect(root.activeElement).toBe(buttons[0]);
					expect(buttons[0]).toHaveTextContent(/^Hide details$/);
					expect(buttons[0]).toHaveAccessibleName('Hide details for Overview');
					expect(buttons[1]).toHaveAttribute('aria-expanded', 'false');
					for (const button of buttons.slice(1)) button.click();
					await host.updateComplete;
					const overview = root.getElementById('overview-details')!;
					const table = overview.querySelector('table')!;
					expect(table.caption).toHaveTextContent('Classification Performance');
					expect(getComputedStyle(table).maxInlineSize).toBe(`${rem * 30}px`);
					expect(table.getBoundingClientRect().width).toBeLessThanOrEqual(rem * 30);
					expect(table.parentElement!.getBoundingClientRect().width).toBeLessThanOrEqual(
						rem * 30
					);
					expect(table.tBodies).toHaveLength(3);
					expect(
						table.querySelectorAll('tbody[data-comparison-detail] th[scope="rowgroup"]')
					).toHaveLength(2);
					expect(root.querySelector('.results-section details')).toBeNull();
					expect(root.textContent).not.toContain('Ranking source:');
					expect(root.textContent).not.toContain('Majority-class accuracy:');
					const subheading = getComputedStyle(table.querySelector('th.cell-subheading')!);
					expect(subheading.borderBlockStartStyle).toBe('none');
					expect(subheading.paddingBlockStart).toBe(`${rem * 0.5}px`);
					expect(
						luminance(subheading.color) - luminance(subheading.backgroundColor)
					).toBeGreaterThan(0.5);
					for (const table of root.querySelectorAll(
						'.results-section table:not(.confusion-matrix)'
					))
						expect(table).toHaveClass('table', 'table-compact');
				}
			);

			await step(
				'SMR-F03: Exact units, shared Help icon and roving numeric focus',
				async () => {
					const f = new Intl.NumberFormat('en-GB', {
						style: 'percent',
						maximumSignificantDigits: 21
					});
					expect(description(root, 'tile-bal')).toBe(
						`Pooled balanced accuracy ${f.format(evaluation.pooled.test.balancedAccuracy).replace('%', '')} percent`
					);
					expect(description(root, 'tile-macro')).toBe(
						`Pooled Macro-F1 ${f.format(evaluation.pooled.test.macroF1).replace('%', '')} percent`
					);
					expect(description(root, 'fold-sd')).toMatch(/percentage points?$/);
					expect(description(root, 'fold-time-0')).toMatch(/seconds?$/);
					expect(description(root, 'confusion-1-0')).toMatch(
						/^False Negative \d+ rows?$/
					);
					const accuracy = root.getElementById('accuracy')!;
					accuracy.focus();
					await userEvent.keyboard('{ArrowDown}');
					expect(root.activeElement).toBe(root.getElementById('bal'));
					expect(accuracy.tabIndex).toBe(-1);
					root.getElementById('confusion-1-1')!.focus();
					await userEvent.keyboard('{ArrowDown}');
					expect(root.activeElement).toBe(root.getElementById('confusion-0-1'));
					const link = root.querySelector<HTMLAnchorElement>(
						'a[href="/help/metrics/balanced-accuracy"]'
					)!;
					expect(link).toHaveTextContent(/^Understand Metric$/);
					expect(link).toHaveAccessibleName(
						'Understand Metric: Pooled balanced accuracy'
					);
					expect(link.querySelector('svg circle')).toHaveAttribute(
						'stroke',
						'currentColor'
					);
					expect(getComputedStyle(link.querySelector('svg')!).width).toBe('24px');
					expect(getComputedStyle(link.querySelector('svg')!).height).toBe('24px');
					expect(
						root.querySelector(
							'[aria-labelledby="calibration-title"] .metric-tile-help-link'
						)
					).toHaveAttribute('href', '/help/metrics/expected-calibration-error');
					if (index === 7) {
						expect(root.textContent).toContain('Unavailable');
						expect(root.getElementById('brier')).toBeNull();
					} else {
						expect(description(root, 'brier')).toMatch(/^Brier score .* no units$/);
					}
				}
			);

			await step(
				'SMR-F04: Saved outcomes, contrast and readable chart presentations',
				async () => {
					const expected = [
						'True Positive',
						'False Negative',
						'False Positive',
						'True Negative'
					];
					const positive = evaluation.positiveClassIndex!;
					const order = [positive, 1 - positive];
					const cells = [...root.querySelectorAll<HTMLElement>('.confusion-cell')];
					expect(cells).toHaveLength(4);
					for (const [i, cell] of cells.entries()) {
						const row = order[Math.floor(i / 2)]!;
						const col = order[i % 2]!;
						const td = cell.closest('td')!;
						const style = getComputedStyle(td);
						const { width, height } = cell.getBoundingClientRect();
						expect(width).toBeGreaterThan(0);
						expect(Math.abs(width - height)).toBeLessThan(1);
						const foreground = luminance(style.color);
						const background = luminance(style.backgroundColor);
						expect(
							(Math.max(foreground, background) + 0.05) /
								(Math.min(foreground, background) + 0.05)
						).toBeGreaterThanOrEqual(4.5);
						expect(cell.querySelector('.confusion-label')).toHaveTextContent(
							expected[i]!
						);
						expect(cell.querySelector('.confusion-value')).toHaveTextContent(
							String(evaluation.pooled.test.confusionMatrix[row * 2 + col])
						);
						expect(
							td
								.getAttribute('headers')!
								.split(' ')
								.every((id) => root.getElementById(id))
						).toBe(true);
					}
					expect(matrix.querySelector('table')).toHaveAttribute(
						'class',
						'confusion-matrix'
					);
					expect(matrix).not.toHaveTextContent(
						'Inset borders mark correctly predicted classes.'
					);
					expectMatrixLayout(matrix);
					const folds = root.querySelector('app-fold-strip')!;
					await folds.whenSettled();
					const foldFigure = folds.shadowRoot!.querySelector('figure.results-chart')!;
					const foldCaption = foldFigure.querySelector('figcaption > .caption-title')!;
					expect(foldCaption.querySelector('.swatch')).toHaveClass(
						`swatch-${modelColour}`
					);
					expect(foldCaption.querySelector('.swatch')).toHaveTextContent(
						String(modelNum)
					);
					const modelName = heading
						.querySelector('.step-model-name')!
						.textContent!.trim();
					expect(foldCaption.querySelector('.step-model-name')).toHaveTextContent(
						modelName
					);
					const foldPlot = foldFigure.querySelector('svg[role="img"]')!;
					expect(foldPlot.querySelector('foreignObject')).toBeNull();
					expect(foldPlot).not.toHaveTextContent(modelName);
					expect(folds.shadowRoot?.querySelector('details')).toBeNull();
					const explorer = [...root.querySelectorAll('app-threshold-explorer')];
					const reliability = root.querySelector('app-reliability-diagram')!;
					await reliability.whenSettled();
					if (index === 7) {
						expect(explorer[0]!.shadowRoot?.querySelector('figure')).toBeNull();
						expect(reliability.shadowRoot?.querySelector('figure')).toBeNull();
					} else {
						await explorer[0]!.whenSettled();
						expect(
							explorer[0]!.shadowRoot?.querySelector('figure.results-chart')
						).not.toBeNull();
						expect(explorer[0]!.shadowRoot?.querySelector('input')).toBeNull();
						expect(explorer[1]!.shadowRoot?.querySelector('details')).toBeNull();
						const bins = explorer[1]!.shadowRoot!.querySelector('table')!;
						expect(bins).toHaveClass('table', 'table-compact');
						expect(bins.querySelectorAll('ui-tooltip').length).toBeGreaterThan(0);
						expect(
							reliability.shadowRoot?.querySelectorAll('figure.results-chart')
						).toHaveLength(2);
						expect(reliability.shadowRoot?.querySelector('details')).toBeNull();
						expectEvidenceSpacing(reliability.shadowRoot!, 2, rem);
						expect(reliability.shadowRoot?.querySelector('table')).toHaveClass(
							'table',
							'table-compact'
						);
						if (index === 0) {
							const histogram =
								explorer[0]!.shadowRoot!.querySelector<SVGSVGElement>(
									'svg[role="img"]'
								)!;
							const [probability, frequency] =
								reliability.shadowRoot!.querySelectorAll<SVGSVGElement>(
									'svg[role="img"]'
								);
							expectQuantitativeChart(histogram, englishThresholdLabels.yAxis, false);
							expectQuantitativeChart(
								probability!,
								englishReliabilityLabels.yAxis,
								true,
								false
							);
							expectQuantitativeChart(
								frequency!,
								englishReliabilityLabels.countsAxis,
								true
							);
						}
					}
				}
			);

			expectEvidenceSpacing(root, 1, rem);
			for (const button of buttons) button.click();
			await host.updateComplete;
			(root.activeElement as HTMLElement | null)?.blur();
			host.scrollIntoView({ block: 'start' });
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
		const figure = host.shadowRoot!.querySelector<HTMLElement>('figure.confusion-figure')!;
		expectMatrixLayout(figure, true);
		const table = figure.querySelector('table')!;
		expect(table).toHaveTextContent('Positive (bad with a long descriptive label)');
		expect(table).toHaveTextContent('Negative (good with a long descriptive label)');
		const scroll = figure.querySelector('.table-region')!;
		expect(scroll.scrollWidth).toBeGreaterThan(scroll.clientWidth);
		expect(host.scrollWidth).toBeLessThanOrEqual(host.clientWidth);
	}
};
