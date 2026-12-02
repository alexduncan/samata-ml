import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { expect, waitFor } from 'storybook/test';
import {
	englishImportanceLabels,
	importanceFormatters
} from '../../../tests/fixtures/results/labels';
import {
	importanceScenario,
	type ImportanceScenario
} from '../../../tests/fixtures/results/importance-scenarios';
import type { ImportanceSort } from '../../types/state';
import type { AppImportanceComparison } from './app-importance-comparison';
import './app-importance-comparison';
import { buildImportanceComparison } from './importance-comparison-view-model';

interface ImportanceArgs {
	scenario: ImportanceScenario;
	sort?: ImportanceSort;
	share?: boolean;
	showAll?: boolean;
	dir?: 'ltr' | 'rtl';
	summary?: boolean;
	featureLimit?: number;
}

const meta = {
	title: 'Results/Importance comparison',
	component: 'app-importance-comparison',
	tags: ['autodocs'],
	parameters: {
		a11y: { test: 'error' },
		docs: {
			description: {
				component:
					'Do show one dot per model for each raw column, keep the zero line and the data table, and say what the whiskers mean. Do list every selected model in the legend, including models that are not compared. Don’t compare a model that does not beat guessing, and don’t draw a confidence interval.'
			}
		}
	},
	argTypes: {
		scenario: { control: 'select' },
		dir: { control: 'radio', options: ['ltr', 'rtl'] }
	},
	render: ({
		scenario,
		sort = 'average',
		share = false,
		showAll = false,
		dir = 'ltr',
		summary = false,
		featureLimit
	}: ImportanceArgs) => {
		const wrapper = document.createElement('div');
		wrapper.dir = dir;
		const element = document.createElement('app-importance-comparison');
		const models = importanceScenario(scenario);
		const refresh = (): void => {
			element.view = buildImportanceComparison(models, {
				sort: element.sort,
				share: element.share,
				showAll: element.showAll,
				featureLimit,
				ropeWidth: 0.01
			});
		};
		element.labels = englishImportanceLabels;
		element.presentation = summary ? 'comparison-summary' : 'default';
		Object.assign(element, importanceFormatters);
		element.sort = sort;
		element.share = share;
		element.showAll = showAll;
		refresh();
		element.addEventListener('app-importance-sort-change', (event) => {
			element.sort = (event as CustomEvent<{ sort: ImportanceSort }>).detail.sort;
			refresh();
		});
		element.addEventListener('app-importance-share-change', (event) => {
			element.share = (event as CustomEvent<{ share: boolean }>).detail.share;
			refresh();
		});
		element.addEventListener('app-importance-show-all-change', (event) => {
			element.showAll = (event as CustomEvent<{ showAll: boolean }>).detail.showAll;
			refresh();
		});
		wrapper.append(element);
		return wrapper;
	}
} satisfies Meta<ImportanceArgs>;
export default meta;
type Story = StoryObj<ImportanceArgs>;

async function settled(canvasElement: HTMLElement): Promise<AppImportanceComparison> {
	const element = canvasElement.querySelector<AppImportanceComparison>(
		'app-importance-comparison'
	)!;
	await element.whenSettled();
	return element;
}

/** Cross-validation with three models: whiskers show variation across folds. */
export const CrossValidation: Story = {
	args: { scenario: 'cross-validation' },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		await waitFor(() =>
			expect(element.shadowRoot!.querySelector('svg[role="img"]')).toBeTruthy()
		);
		expect(element.presentation).toBe('default');
		expect(element.shadowRoot!.querySelector('details summary')).toHaveTextContent(
			englishImportanceLabels.showData
		);
	}
};
/** One held-out split: whiskers show shuffle noise and a note says so. */
export const OneShot: Story = { args: { scenario: 'one-shot' } };
/** Shares replace drops and the whiskers are removed. */
export const ShareMode: Story = { args: { scenario: 'cross-validation', share: true } };
/** More than 15 features show the top rows and a button for the rest. */
export const ManyFeatures: Story = {
	args: { scenario: 'many-features' },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		expect(element.shadowRoot!.querySelector('button.btn')?.textContent).toContain(
			'Show all 18 features'
		);
	}
};
/** Every row is charted once the learner asks for all features. */
export const ShowAll: Story = { args: { scenario: 'many-features', showAll: true } };
/** Models that are not compared stay in the legend with the reason. */
export const MixedStatuses: Story = { args: { scenario: 'mixed-status' } };
/** No model beats guessing. */
export const AllBelowBaseline: Story = { args: { scenario: 'all-below-baseline' } };
/** Every model predates feature importance or could not be measured. */
export const AllLegacyOrUnavailable: Story = { args: { scenario: 'all-legacy' } };
/** One compared model has no positive mean, so it has no shares and no dots. */
export const ShareModeOneWithoutShares: Story = {
	args: { scenario: 'one-no-positive-share', share: true }
};
/** No compared model has a positive mean, so only the empty state and data table remain. */
export const ShareModeNoShares: Story = {
	args: { scenario: 'no-positive-share', share: true },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		expect(element.shadowRoot!.querySelector('svg[role="img"]')).toBeNull();
		expect(element.shadowRoot!.querySelector('details')).toBeTruthy();
	}
};
/** Negative means sit left of zero in the shaded band and models can disagree. */
export const NegativeAndDisagreement: Story = {
	args: { scenario: 'negative-and-disagreement' }
};
/** A very long column name is truncated without losing the disagreement marker. */
export const LongLabel: Story = { args: { scenario: 'long-label' } };
/** All ten model colours keep their own symbol. */
export const AllColours: Story = { args: { scenario: 'all-colours' } };
/** Logical layout under right-to-left direction. */
export const RTL: Story = { args: { scenario: 'cross-validation', dir: 'rtl' } };

/** The host can expand the chart without replacing its mounted figure or dismissing the Summary. */
export const ComparisonSummary: Story = {
	name: 'MCR-C19 Feature importance in comparison Summary',
	args: { scenario: 'many-features', summary: true, showAll: true, featureLimit: 5 },
	play: async ({ canvasElement }) => {
		const element = await settled(canvasElement);
		const shadow = element.shadowRoot!;
		const figure = shadow.querySelector('figure.comparison-summary-chart');
		const graphic = figure?.querySelector<SVGSVGElement>('.chart svg[role="img"]');
		expect(graphic?.style.color).toBe('var(--stone-800)');
		expect(graphic).toHaveAttribute('aria-describedby', 'chart-desc');
		expect(graphic).toHaveTextContent(element.labels.axisDrop);
		for (const point of graphic!.querySelectorAll('circle, g[fill] path')) {
			expect(getComputedStyle(point).stroke).toBe('none');
		}
		const dividers = [...graphic!.querySelectorAll('g[stroke-opacity="0.1"] line')].filter(
			(line) => line.getAttribute('y1') === line.getAttribute('y2')
		);
		expect(dividers).toHaveLength(4);
		const categoryCentres = [...graphic!.querySelectorAll('[data-plot-axis-text] text')]
			.filter((label) => label.textContent?.startsWith('feature '))
			.map((label) => {
				const box = label.getBoundingClientRect();
				return box.top + box.height / 2;
			});
		expect(categoryCentres).toHaveLength(5);
		for (const [index, divider] of dividers.entries()) {
			expect(divider).toHaveAttribute('x1', '0');
			expect(
				Math.abs(
					divider.getBoundingClientRect().top -
						(categoryCentres[index]! + categoryCentres[index + 1]!) / 2
				)
			).toBeLessThan(2);
		}
		expect(element.view?.shownRowCount).toBe(5);
		expect(element.view?.rows).toHaveLength(18);
		expect(shadow.querySelector('details, table, select, input, button')).toBeNull();

		const collapsed = element.view;
		element.view = buildImportanceComparison(importanceScenario('many-features'), {
			sort: element.sort,
			share: element.share,
			showAll: true,
			ropeWidth: 0.01
		});
		await element.whenSettled();
		expect(element.view.shownRowCount).toBe(18);
		expect(shadow.querySelector('figure')).toBe(figure);

		element.view = buildImportanceComparison(importanceScenario('negative-and-disagreement'), {
			sort: element.sort,
			share: element.share,
			showAll: true,
			ropeWidth: 0.01
		});
		await element.whenSettled();
		const signed = figure!.querySelector<SVGSVGElement>('svg[role="img"]')!;
		expect(signed).toHaveTextContent(element.labels.noEffect);
		const band = signed.querySelector('rect')!;
		const axes = [...signed.children].slice(-2);
		for (const axis of axes) {
			expect(axis.localName).toBe('line');
			expect(getComputedStyle(axis).stroke).toBe(getComputedStyle(signed).color);
			expect(getComputedStyle(axis).strokeDasharray).toBe('none');
			expect(
				band.compareDocumentPosition(axis) & Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
		}
		element.view = collapsed;
		await element.whenSettled();
	}
};

/** The comparison host may show the saved evidence independently of the empty share chart. */
export const ComparisonSummaryNoShares: Story = {
	name: 'MCR-C08 Feature importance with no positive shares',
	args: { scenario: 'no-positive-share', share: true, summary: true },
	play: async ({ canvasElement }) => {
		const shadow = (await settled(canvasElement)).shadowRoot!;
		expect(shadow.querySelector('.chart svg[role="img"], details, table')).toBeNull();
		expect(shadow.textContent).toContain(englishImportanceLabels.noPositiveShareEmpty);
	}
};
