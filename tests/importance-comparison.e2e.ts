import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { AppImportanceComparison } from '../src/features/results/app-importance-comparison';
import { bundleResultsFixture, mountResultsFixture } from './helpers/mount-results-fixture';
import type { ImportanceScenario } from './fixtures/results/importance-scenarios';
import type { ImportanceSort } from '../src/types/state';

const bundle = bundleResultsFixture('tests/fixtures/results/importance-comparison.browser.ts');
test.afterAll(() => bundle.dispose());

type Harness = {
	events: { name: string; detail: unknown }[];
	set(
		scenario: ImportanceScenario,
		choices?: { sort?: ImportanceSort; share?: boolean; showAll?: boolean }
	): void;
};
declare global {
	interface Window {
		importanceHarness: Harness;
	}
}

test.beforeEach(async ({ page }) => {
	await mountResultsFixture(page, bundle, 'summaryFixture');
});

async function show(
	page: Page,
	scenario: ImportanceScenario,
	choices: { sort?: ImportanceSort; share?: boolean; showAll?: boolean } = {}
): Promise<void> {
	await page.evaluate(
		({ scenario, choices }) => window.importanceHarness.set(scenario, choices),
		{ scenario, choices }
	);
	await page
		.locator('app-importance-comparison')
		.evaluate((element) => (element as AppImportanceComparison).whenSettled());
}

const dots = (page: Page) =>
	page.locator('app-importance-comparison svg[role="img"]  g[stroke-width] > :is(path, circle)');

test('CFI-UI-1: one dot per model and feature, accessible SVG and whiskers', async ({ page }) => {
	await show(page, 'cross-validation');
	const svg = page.locator('app-importance-comparison svg[role="img"]');
	await expect(svg).toHaveCount(1);
	await expect(dots(page)).toHaveCount(12);
	const facts = await svg.evaluate((node) => {
		const root = node.getRootNode() as ShadowRoot;
		const id = node.getAttribute('aria-describedby');
		return {
			label: node.getAttribute('aria-label'),
			description: id ? root.getElementById(id)?.textContent?.trim() : '',
			descendantLabels: node.querySelectorAll('[aria-label]').length,
			unhidden: node.querySelectorAll('g:not([aria-hidden="true"])').length,
			fonts: Array.from(node.querySelectorAll('text'), (text) =>
				Number.parseFloat(getComputedStyle(text).fontSize)
			),
			rules: node.querySelectorAll('line').length
		};
	});
	expect(facts.label).toBe('Feature importance by model');
	expect(facts.description).toBeTruthy();
	expect(facts.descendantLabels).toBe(0);
	expect(facts.unhidden).toBe(0);
	expect(facts.fonts.every((size) => size >= 12)).toBe(true);
	expect(facts.rules).toBeGreaterThan(12);
	await expect(page.getByText('Whiskers show variation across folds.')).toBeVisible();
	await expect(page.locator('app-importance-comparison .chart-legend li')).toHaveCount(3);
});

test('CFI-UI-1: one-shot names its whiskers and share mode drops them', async ({ page }) => {
	await show(page, 'one-shot');
	await expect(page.getByText('Whiskers show shuffle noise.')).toBeVisible();
	await expect(page.getByText('Measured on one held-out split', { exact: false })).toBeVisible();
	await show(page, 'cross-validation', { share: true });
	await expect(page.getByText('Whiskers show variation across folds.')).toHaveCount(0);
	await expect(page.getByText('Share of total importance')).toBeVisible();
	await expect(page.locator('app-importance-comparison svg rect')).toHaveCount(0);
});

test('CFI-UI-1: no positive share renders the empty state and keeps the table', async ({
	page
}) => {
	const root = page.locator('app-importance-comparison');
	await show(page, 'all-legacy', { share: true });
	await expect(
		page.getByText('No selected model has feature importance to compare.')
	).toBeVisible();
	await show(page, 'mixed-status', { share: true });
	await expect(root.locator('.chart-legend li')).toHaveCount(4);

	await show(page, 'one-no-positive-share', { share: true });
	await expect(root.locator('.chart-legend li')).toHaveCount(2);
	await expect(
		root.locator('.chart-legend li', {
			hasText: 'No feature helped this model, so it has no shares'
		})
	).toHaveCount(1);
	await expect(
		root.locator('.chart-legend li', { hasText: 'Model 1' }).getByText('No feature helped')
	).toHaveCount(0);
	await expect(root.locator('svg[role="img"]')).toHaveCount(1);
	await expect(dots(page)).toHaveCount(4);

	await show(page, 'no-positive-share', { share: true });
	await expect(
		root.getByText('No feature helped any compared model, so there are no shares to show.')
	).toBeVisible();
	await expect(root.locator('svg[role="img"]')).toHaveCount(0);
	await expect(root.locator('details')).toHaveCount(1);
	await root.locator('details summary').click();
	await expect(root.locator('details tbody tr')).not.toHaveCount(0);
});

test('CFI-UI-2: truncation, table structure and the no-effect band', async ({ page }) => {
	await show(page, 'many-features');
	const root = page.locator('app-importance-comparison');
	await expect(root.getByRole('button', { name: 'Show all 18 features' })).toBeVisible();
	const tables = root.locator('details table');
	await root.locator('details summary').click();
	await expect(tables.locator('tbody')).toHaveCount(18);
	await expect(tables.locator('tbody').first().locator('th[scope="rowgroup"]')).toHaveAttribute(
		'rowspan',
		'2'
	);
	await expect(tables.locator('tbody tr')).toHaveCount(36);
	await root.getByRole('button', { name: 'Show all 18 features' }).click();
	await expect(root.getByRole('button', { name: 'Show top 15 features' })).toBeVisible();

	await show(page, 'negative-and-disagreement');
	await expect(root.getByText('No reliable effect', { exact: true }).first()).toBeVisible();
	const covered = await root.locator('svg[role="img"]').evaluate((svg) => {
		const band = svg.querySelector('rect')!.getBoundingClientRect();
		const marks = Array.from(
			svg.querySelectorAll('g[stroke-width] > :is(path, circle)'),
			(mark) => mark.getBoundingClientRect()
		);
		return marks.every((mark) => mark.top >= band.top - 1 && mark.bottom <= band.bottom + 1);
	});
	expect(covered).toBe(true);
	await root
		.locator('details')
		.evaluate((details) => ((details as HTMLDetailsElement).open = true));
	await expect(
		root.getByRole('cell', { name: 'No reliable effect; models disagree' }).first()
	).toBeVisible();
	await show(page, 'mixed-status');
	await expect(root.getByText('No better than guessing, so not compared')).toBeVisible();
	await expect(root.locator('details tbody tr')).toHaveCount(4);
	await show(page, 'all-below-baseline');
	await expect(
		root.getByText('No selected model beats guessing, so none is compared.')
	).toBeVisible();
	await expect(root.locator('details')).toHaveCount(0);
	await expect(root.locator('.chart-legend li')).toHaveCount(2);
});

test('CFI-UI-3: controls fire bubbling events and update the live status', async ({ page }) => {
	await show(page, 'many-features');
	const root = page.locator('app-importance-comparison');
	await root.getByLabel('Order features by').selectOption('alphabetical');
	await root.getByLabel('Show each feature as a share of the model total').check();
	await root.getByRole('button', { name: 'Show all 18 features' }).click();
	const events = await page.evaluate(() => window.importanceHarness.events);
	expect(events.map((event) => event.name)).toEqual([
		'app-importance-sort-change',
		'app-importance-share-change',
		'app-importance-show-all-change'
	]);
	await expect(root.locator('[aria-live="polite"]')).toContainText('as shares');
	for (const control of [
		root.getByLabel('Order features by'),
		root.getByLabel('Show each feature as a share of the model total'),
		root.getByRole('button', { name: /Show top/ })
	]) {
		const box = (await control.boundingBox())!;
		expect(box.width).toBeGreaterThanOrEqual(24);
		expect(box.height, String(await control.evaluate((n) => n.tagName))).toBeGreaterThanOrEqual(
			24
		);
	}
});

test('CFI-UI-3: forced colours, RTL, long labels, zoom and narrow widths', async ({ page }) => {
	await page.emulateMedia({ forcedColors: 'active' });
	await show(page, 'negative-and-disagreement');
	const root = page.locator('app-importance-comparison');
	await expect(root.getByText('No reliable effect', { exact: true }).first()).toBeVisible();
	expect(await root.locator('svg line').count()).toBeGreaterThan(0);
	await expect(dots(page)).not.toHaveCount(0);
	await page.emulateMedia({ forcedColors: 'none' });

	await page.evaluate(() => {
		document.documentElement.dir = 'rtl';
		document.documentElement.style.fontSize = '200%';
		document.getElementById('column')!.style.inlineSize = '320px';
	});
	await show(page, 'long-label');
	const ticks = await root.locator('svg[role="img"]').evaluate((svg) => {
		const texts = Array.from(svg.querySelectorAll('text'));
		const marked = texts.filter((text) => text.textContent?.endsWith('≠'));
		return {
			marked: marked.map((text) => text.getBBox().width),
			svgWidth: svg.getBoundingClientRect().width
		};
	});
	expect(ticks.marked.length).toBeGreaterThan(0);
	for (const width of ticks.marked) expect(width).toBeLessThanOrEqual(ticks.svgWidth * 0.38);
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
		)
	).toBe(true);
});

test('CFI-UI-3: axe finds no violations in any state', async ({ page }) => {
	test.setTimeout(120_000);
	for (const scenario of [
		'cross-validation',
		'one-shot',
		'many-features',
		'mixed-status',
		'all-below-baseline',
		'all-colours'
	] as const) {
		await show(page, scenario);
		await page
			.locator('app-importance-comparison')
			.evaluate((element) =>
				element
					.shadowRoot!.querySelectorAll('details')
					.forEach((details) => (details.open = true))
			);
		const { violations } = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
			.analyze();
		expect(
			violations.map((violation) => violation.id),
			scenario
		).toEqual([]);
	}
});

test('CFI-UI-3: every plotted value appears in the data table', async ({ page }) => {
	await show(page, 'cross-validation');
	const root = page.locator('app-importance-comparison');
	await root.locator('details summary').click();
	const cells = await root
		.locator('details tbody tr:first-child td.number')
		.allTextContents()
		.then((all) => all.map((text) => text.trim()));
	expect(cells[0]).toMatch(/^#\d+$/);
	expect(cells[1]).toMatch(/^[+−]\d+\.\d$/);
	expect(cells[2]).toMatch(/^\d+\.\d$/);
});
