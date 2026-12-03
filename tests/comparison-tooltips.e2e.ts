import { expect, test, type Locator, type Page } from '@playwright/test';
import {
	bundleResultsFixture,
	mountResultsFixture,
	type ResultsFixtureBundle
} from './helpers/mount-results-fixture';
import type { AppComparisonMetricTable } from '../src/features/results/app-comparison-metric-table';

let bundle: ResultsFixtureBundle;

test.beforeAll(() => {
	bundle = bundleResultsFixture('tests/fixtures/results/comparison-tooltips.browser.ts');
});

test.afterAll(() => bundle.dispose());

function comparison(page: Page): Locator {
	return page.getByRole('table', { name: 'Held-out scores by model' });
}

function triggers(table: Locator, row: string): Locator {
	return table
		.getByRole('row')
		.filter({ has: table.page().getByRole('rowheader', { name: row }) })
		.locator('.exact-value');
}

test.beforeEach(async ({ page }) => {
	await mountResultsFixture(page, bundle, 'comparisonTooltipFixture', { width: '320px' });
});

test('MCR-C14: exact descriptions carry names and units alongside rounded values', async ({
	page
}) => {
	const table = comparison(page);
	const score = triggers(table, 'Balanced accuracy').first();
	const tooltip = table.getByRole('tooltip');
	await expect(table.getByRole('columnheader', { name: 'Logistic Regression' })).toBeVisible();
	await expect(table.locator('td.best')).toHaveAccessibleDescription('Highest comparable value');
	await expect(table.locator('td[title], .exact-value[title]')).toHaveCount(0);
	await expect(score).toHaveText('89%');
	await expect(score).toHaveAccessibleDescription('Balanced accuracy: 89.1234%');
	await expect(triggers(table, 'Expected calibration error')).toHaveCount(1);
	await expect(triggers(table, 'Expected calibration error')).toHaveAccessibleDescription(
		'Expected calibration error: 0%'
	);
	await expect(triggers(table, 'Train–test gap').first()).toHaveAccessibleDescription(
		'Train–test gap: 3.187526 percentage points'
	);
	await expect(triggers(table, 'Fit time')).toHaveAccessibleDescription(
		'Fit time: 1.230004 seconds'
	);
	await expect(triggers(table, 'Matthews correlation coefficient')).toHaveAccessibleDescription(
		'Matthews correlation coefficient: 0.784326 (no units)'
	);
	await expect(tooltip).toBeHidden();
	await score.hover();
	await expect(tooltip).toHaveText('Balanced accuracy: 89.1234%');
	await expect(score).toHaveText('89%');
	await page.keyboard.press('Escape');
	await expect(tooltip).toBeHidden();
});

test('MCR-C15: one Tab stop, arrow movement and focus recovery in a narrow table', async ({
	page,
	browserName
}) => {
	const table = comparison(page);
	const region = page.getByRole('region', { name: 'Held-out scores by model' });
	const score = triggers(table, 'Balanced accuracy');
	const gap = triggers(table, 'Train–test gap');
	const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
	const backTab = browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab';

	await region.focus();
	expect(await region.evaluate((el) => el.scrollWidth)).toBeGreaterThan(320);
	await page.keyboard.press(tab);
	await expect(score.first()).toBeFocused();
	await expect(table.getByRole('tooltip')).toHaveText('Balanced accuracy: 89.1234%');
	await page.keyboard.press('Escape');
	await expect(table.getByRole('tooltip')).toBeHidden();
	await expect(score.first()).toBeFocused();

	await page.keyboard.press('ArrowRight');
	await expect(score.nth(1)).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(gap.nth(1)).toBeFocused();
	await expect(table.locator('.exact-value[tabindex="0"]')).toHaveCount(1);
	await page.keyboard.press(backTab);
	await expect(region).toBeFocused();
	await page.keyboard.press(tab);
	await expect(gap.nth(1)).toBeFocused();
	await page.keyboard.press(tab);
	await expect(page.getByRole('button', { name: 'After table' })).toBeFocused();
	await page.keyboard.press(backTab);
	await expect(gap.nth(1)).toBeFocused();

	const component = page.locator('app-comparison-metric-table');
	const previousScroll = await region.evaluate((el) => el.scrollLeft);
	await component.evaluate((el: AppComparisonMetricTable) => {
		el.columns = el.columns.slice(0, 2);
	});
	await expect(gap.nth(1)).toBeFocused();
	expect(await region.evaluate((el) => el.scrollLeft)).toBeLessThanOrEqual(previousScroll);

	await component.evaluate((el: AppComparisonMetricTable) => {
		el.columns = el.columns.slice(0, 1);
	});
	await expect(score.first()).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(triggers(table, 'Expected calibration error')).toBeFocused();
	await page.keyboard.press('ArrowDown');
	await expect(gap.first()).toBeFocused();
	await component.evaluate((el: AppComparisonMetricTable) => {
		el.groups = el.groups.slice(0, 1);
	});
	await expect(score.first()).toBeFocused();
	await component.evaluate((el: AppComparisonMetricTable) => {
		el.groups = [
			{
				id: 'replacement',
				heading: null,
				rows: [
					{
						id: 'missing',
						label: 'Unavailable result',
						cells: { 'model:1': { kind: 'unavailable', text: 'Result unavailable' } }
					}
				]
			}
		];
	});
	await expect(region).toBeFocused();
	await expect(table.locator('ui-tooltip')).toHaveCount(0);
});

test.describe('touch', () => {
	test.use({ hasTouch: true });

	test('MCR-C14: tapping the rounded value toggles the same exact tooltip', async ({ page }) => {
		const table = comparison(page);
		const value = triggers(table, 'Train–test gap').first();
		await value.tap();
		await expect(table.getByRole('tooltip')).toHaveText(
			'Train–test gap: 3.187526 percentage points'
		);
		await value.tap();
		await expect(table.getByRole('tooltip')).toBeHidden();
		await expect(value).toHaveText('3.19 pp');
	});
});
