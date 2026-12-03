import { expect, test } from '@playwright/test';
import { bundleResultsFixture, mountResultsFixture } from './helpers/mount-results-fixture';

const bundle = bundleResultsFixture('tests/fixtures/results/comparison-controls.browser.ts');
test.afterAll(() => bundle.dispose());

test.beforeEach(async ({ page }) => {
	await mountResultsFixture(page, bundle, 'summaryFixture', { width: '320px' });
});

test('MCR-04 / CHT-COMP-1/2: duplicate model labels remain distinguishable', async ({ page }) => {
	await page.evaluate(() => {
		const models = [
			{ num: 1, label: 'Logistic Regression', color: 'amber' as const },
			{ num: 2, label: 'Logistic Regression', color: 'sky' as const }
		];
		document.querySelector('app-comparison-model-selector')!.models = models;
		document.querySelector('app-model-pair-picker')!.models = models;
		document.querySelector('app-comparison-metric-table')!.columns = models.map((model) => ({
			id: `model:${model.num}`,
			label: model.label,
			swatch: model
		}));
	});
	const controls = page.locator('app-comparison-model-selector');
	const table = page.locator('app-comparison-metric-table');
	const picker = page.locator('app-model-pair-picker');
	for (const num of [1, 2]) {
		const name = `${num} Logistic Regression`;
		await expect(controls.getByRole('checkbox', { name, exact: true })).toHaveCount(1);
		await expect(table.getByRole('columnheader', { name, exact: true })).toHaveCount(1);
		for (const select of [picker.getByLabel('Model A'), picker.getByLabel('Model B')]) {
			await expect(select.getByRole('option', { name, exact: true })).toHaveText(name);
		}
	}
});

test('MCR-06: invalid selections stay visible and publish only after returning to eight', async ({
	page
}) => {
	const controls = page.locator('app-comparison-model-selector');
	const local = controls.locator('input:checked');
	const notification = controls.locator('.notification-error');
	const model = (num: number) => controls.locator(`input[value="${num}"]`);
	const committed = () =>
		controls.evaluate(
			(el: HTMLElementTagNameMap['app-comparison-model-selector']) => el.selected
		);

	await expect(local).toHaveCount(8);
	await expect(notification).toHaveCount(0);
	await expect(model(11)).toBeDisabled();
	await model(9).focus();
	await model(9).press('Space');
	await expect(model(9)).toBeFocused();
	await expect(local).toHaveCount(9);
	await expect(notification).toHaveText('Select up to eight models.');
	await expect(controls.getByRole('group')).toHaveAccessibleDescription(
		'Select up to eight models.'
	);
	await expect(controls.getByRole('status')).toHaveText('Select up to eight models.');
	await model(10).check();
	await expect(local).toHaveCount(10);
	expect(await committed()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
	await model(8).uncheck();
	await expect(local).toHaveCount(9);
	await expect(notification).toBeVisible();
	await model(7).uncheck();
	await expect(local).toHaveCount(8);
	await expect(notification).toHaveCount(0);
	expect(await committed()).toEqual([1, 2, 3, 4, 5, 6, 9, 10]);
});

test('WML-P5-UI-2: ordered pair swap remains operable by keyboard', async ({
	page,
	browserName
}) => {
	const pair = page.locator('app-model-pair-picker');
	await pair.evaluate((element) => {
		const events: unknown[] = [];
		(window as unknown as { pairEvents: unknown[] }).pairEvents = events;
		element.addEventListener('app-model-pair-change', (event) => {
			events.push((event as CustomEvent).detail);
		});
	});
	const swap = pair.getByRole('button', { name: 'Swap models A and B' });
	await pair.getByLabel('Model B').focus();
	await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
	await expect(swap).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(pair.getByLabel('Model A')).toHaveValue('2');
	await expect(pair.getByLabel('Model B')).toHaveValue('1');
	await expect(pair.getByRole('status')).toContainText('Model A is Model 2; Model B is Model 1.');
	await expect(swap).toBeFocused();
	await page.keyboard.press('Space');
	await expect(pair.getByLabel('Model A')).toHaveValue('1');
	await expect(pair.getByLabel('Model B')).toHaveValue('2');
	await expect(swap).toBeFocused();
	expect(
		await page.evaluate(() => (window as unknown as { pairEvents: unknown[] }).pairEvents)
	).toEqual([
		{ pairA: 2, pairB: 1 },
		{ pairA: 1, pairB: 2 }
	]);
	await pair.evaluate((element: HTMLElementTagNameMap['app-model-pair-picker']) => {
		element.pairB = element.pairA;
	});
	await expect(swap).toBeDisabled();
});

test('MCR-06: narrow RTL tables retain native headers, exact values and unavailable reasons', async ({
	page
}) => {
	await page.evaluate(() => {
		document.documentElement.dir = 'rtl';
		const table = document.querySelector('app-comparison-metric-table')!;
		table.columns = table.columns.map((column, index) =>
			index === 0
				? {
						...column,
						label: 'A classifier with an exceptionally long descriptive model name'
					}
				: column
		);
	});
	const table = page.getByRole('table', { name: 'Comparison of models' });
	const header = table.getByRole('columnheader', { name: /exceptionally long/ });
	await expect(header).toBeAttached();
	await expect(header).toHaveAttribute('scope', 'col');
	await expect(table.getByRole('rowheader', { name: 'Balanced accuracy' })).toBeVisible();
	const value = table.locator('.exact-value');
	await expect(value).toHaveText('80%');
	await expect(value).toHaveAccessibleDescription('Balanced accuracy: 80.04%');
	await expect(table.getByRole('cell', { name: 'Unavailable' })).toBeVisible();
	await expect(table.locator('.bar')).toHaveCount(0);
	expect(await header.evaluate((element) => element.getBoundingClientRect().width)).toBeLessThan(
		320
	);
});
