import AxeBuilder from '@axe-core/playwright';
import { runAdvisoryAxe } from './helpers/advisory-a11y';
import { expect, test, type Page } from '@playwright/test';
import { expectHistogramTicksToFit } from './helpers/calibration-histogram-geometry';
import {
	seedComparableFour,
	seedComparablePair,
	seedTrainedModel,
	type SeedName
} from './helpers/seed-results';

test.setTimeout(90_000);

async function openNumberedEvidence(page: Page): Promise<void> {
	const results = page.locator('app-model-results');
	await expect(results.locator('#overview')).toBeVisible();
	const buttons = results.locator('section.results-section > header button[aria-expanded]');
	for (const button of await buttons.all()) {
		if (
			(await button.isEnabled()) &&
			(await button.getAttribute('aria-expanded')) === 'false'
		) {
			await button.click();
		}
	}
}

async function openTables(page: Page): Promise<void> {
	await page.evaluate(() => {
		const open = (root: ParentNode) => {
			for (const element of root.querySelectorAll('*')) {
				if (element instanceof HTMLDetailsElement) element.open = true;
				if (element.shadowRoot) open(element.shadowRoot);
			}
		};
		open(document);
	});
}

async function checkCharts(page: Page, container: string): Promise<void> {
	await page.locator(container).evaluate(async (element) => {
		await (element as HTMLElement & { whenSettled(): Promise<void> }).whenSettled();
	});
	const charts = page.locator(`${container} svg[role="img"]`);
	await expect(charts.first()).toBeVisible();
	for (const chart of await charts.all()) {
		const result = await chart.evaluate((svg) => {
			const id = svg.getAttribute('aria-describedby');
			const root = svg.getRootNode() as ShadowRoot;
			const description = id ? root.getElementById(id)?.textContent?.trim() : '';
			return {
				label: svg.getAttribute('aria-label'),
				description,
				descendantLabels: svg.querySelectorAll('[aria-label]').length,
				unhiddenGroups: svg.querySelectorAll('g:not([aria-hidden="true"])').length,
				fontSizes: Array.from(svg.querySelectorAll('text'), (text) =>
					Number.parseFloat(getComputedStyle(text).fontSize)
				)
			};
		});
		expect(result.label).toBeTruthy();
		expect(result.description).toBeTruthy();
		expect(result.descendantLabels).toBe(0);
		expect(result.unhiddenGroups).toBe(0);
		expect(result.fontSizes.every((size) => size >= 12)).toBe(true);
	}
}

for (const [seed, kind] of [
	['breast-cancer', 'binary'],
	['iris', 'multiclass']
] as const satisfies readonly (readonly [SeedName, string])[]) {
	test(`CHT-A11Y-1: ${kind} results expose described charts and open tables without axe violations`, async ({
		page
	}, testInfo) => {
		await seedTrainedModel(page, seed);
		await expect(page.locator('app-model-results')).toBeVisible();
		await openNumberedEvidence(page);
		await openTables(page);
		await checkCharts(page, 'app-model-results');
		await runAdvisoryAxe(
			testInfo,
			async () => {
				const { violations } = await new AxeBuilder({ page })
					.include('app-model-builder-view')
					.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
					.analyze();
				return violations;
			},
			{ label: 'CHT-A11Y-1 results' }
		);
	});
}

test('CHT-A11Y-1: comparison exposes described charts and open tables without axe violations', async ({
	page
}, testInfo) => {
	await seedComparableFour(page);
	await page.goto('/results');
	await expect(
		page.locator('app-results-view #overview app-comparison-metric-table')
	).toBeVisible();
	await page.evaluate(() => {
		const store = window.__appState!;
		const state = store.get();
		const colours = ['amber', 'sky', 'olive', 'neutral'] as const;
		store.set({
			...state,
			models: state.models.map((model) => ({
				...model,
				modelColor: colours[model.num - 1] ?? model.modelColor
			}))
		});
	});
	const view = page.locator('app-results-view');
	for (const colour of ['amber', 'sky', 'olive', 'neutral']) {
		await expect(view.locator(`app-comparison-model-selector .swatch-${colour}`)).toHaveCount(
			1
		);
		await expect(
			view.locator(`app-class-error-bars .chart-legend .swatch-${colour}`)
		).toHaveCount(1);
	}
	const foldStrip = view.locator('app-fold-strip');
	await expect(foldStrip.locator('.chart-legend')).toHaveCount(0);
	await expect(foldStrip.locator('.fold-model-label .swatch')).toHaveText(['1', '2', '3', '4']);
	for (const colour of ['amber', 'sky', 'olive', 'neutral']) {
		await expect(foldStrip.locator(`.fold-model-label .swatch-${colour}`)).toHaveCount(1);
	}
	const importance = view.locator('app-importance-comparison');
	for (const colour of ['amber', 'sky', 'olive', 'neutral'])
		await expect(importance.locator(`.chart-legend .swatch-${colour}`)).toHaveCount(1);
	const importanceSymbols = importance.locator('.chart-legend li svg path');
	await expect(importanceSymbols).toHaveCount(4);
	expect(
		new Set(
			await importanceSymbols.evaluateAll((paths) =>
				paths.map((path) => path.getAttribute('d'))
			)
		).size
	).toBe(4);
	await importance.evaluate((element) =>
		(element as unknown as { whenSettled(): Promise<void> }).whenSettled()
	);
	await expect(importance.locator('svg[role="img"]')).toHaveCount(1);
	for (const button of await view
		.locator('section.results-section > header button[aria-expanded]')
		.all()) {
		if (await button.isEnabled()) await button.click();
	}
	await expect(
		view.locator('#fold-scores .results-section-details > app-comparison-metric-table')
	).toBeVisible();
	await checkCharts(page, 'app-results-view');
	await runAdvisoryAxe(
		testInfo,
		async () => {
			const { violations } = await new AxeBuilder({ page })
				.include('app-results-view')
				.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
				.analyze();
			return violations;
		},
		{ label: 'CHT-A11Y-1 comparison' }
	);
});

for (const route of ['binary', 'multiclass', 'comparison'] as const) {
	test(`CHT-A11Y-1: ${route} charts reflow at 320px with enlarged text and RTL`, async ({
		page
	}) => {
		await page.setViewportSize({ width: 320, height: 800 });
		if (route === 'comparison') {
			await seedComparablePair(page);
			await page.goto('/results');
			await expect(
				page.locator('app-results-view #overview app-comparison-metric-table')
			).toBeVisible();
		} else {
			await seedTrainedModel(page, route === 'binary' ? 'breast-cancer' : 'iris');
			await openNumberedEvidence(page);
		}
		await page.addStyleTag({ content: 'html { font-size: 32px }' });
		await page.evaluate(() => (document.documentElement.dir = 'rtl'));
		await expect
			.poll(() =>
				page.evaluate(
					() =>
						document.documentElement.scrollWidth <= document.documentElement.clientWidth
				)
			)
			.toBe(true);
		const container = route === 'comparison' ? 'app-results-view' : 'app-model-results';
		const charts = page.locator(`${container} svg[role="img"]`);
		await expect(charts.first()).toBeVisible();
		for (const svg of await charts.all()) {
			await expect
				.poll(() =>
					svg.evaluate((chart) => {
						const bounds = chart.getBoundingClientRect();
						return Array.from(chart.querySelectorAll('text'))
							.filter((text) => {
								const rect = text.getBoundingClientRect();
								return (
									rect.width > 0 &&
									(rect.left < bounds.left - 1 || rect.right > bounds.right + 1)
								);
							})
							.map((text) => text.textContent);
					})
				)
				.toEqual([]);
		}
		for (const target of await page
			.locator(
				`${container} summary, ${container} button, ${container} input, ${container} select`
			)
			.all()) {
			if (!(await target.isVisible())) continue;
			const size = await target.evaluate((element) => {
				const rect = element.getBoundingClientRect();
				if (element instanceof HTMLInputElement && element.type === 'checkbox') {
					return (
						Array.from(element.labels ?? []).some((label) => {
							const box = label.getBoundingClientRect();
							return box.width >= 24 && box.height >= 24;
						}) ||
						(rect.width >= 24 && rect.height >= 24)
					);
				}
				return rect.width >= 24 && rect.height >= 24;
			});
			expect(size).toBe(true);
		}
		for (const dir of ['ltr', 'rtl'] as const) {
			await page.evaluate((direction) => {
				document.documentElement.dir = direction;
			}, dir);
			for (const width of [320, 360]) {
				await page.setViewportSize({ width, height: 800 });
				await page.locator(container).evaluate(async (element) => {
					await (element as HTMLElement & { whenSettled(): Promise<void> }).whenSettled();
				});
				if (route !== 'comparison') {
					await expectHistogramTicksToFit(
						page.locator(`${container} app-reliability-diagram .counts`),
						undefined,
						'inline'
					);
				}
				for (const svg of await charts.all()) {
					await expect
						.poll(() =>
							svg.evaluate((chart) => {
								const bounds = chart.getBoundingClientRect();
								return Array.from(chart.querySelectorAll('text'))
									.filter((text) => {
										const rect = text.getBoundingClientRect();
										return (
											rect.width > 0 &&
											(rect.left < bounds.left - 1 ||
												rect.right > bounds.right + 1)
										);
									})
									.map((text) => text.textContent);
							})
						)
						.toEqual([]);
				}
			}
		}
	});
}

test('CHT-A11Y-1: forced colours retain chart marks and keyboard focus', async ({
	page,
	browserName
}) => {
	await page.emulateMedia({ forcedColors: 'active' });
	await seedTrainedModel(page, 'breast-cancer');
	const threshold = page.locator('app-model-results #threshold');
	await threshold.locator('header button[aria-expanded]').click();
	const slider = threshold.locator('.results-section-details').getByRole('slider');
	for (
		let index = 0;
		index < 100 && !(await slider.evaluate((element) => element.matches(':focus')));
		index++
	) {
		await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
	}
	await expect(slider).toBeFocused();
	const outline = await slider.evaluate((element) => {
		const style = getComputedStyle(element);
		return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) };
	});
	expect(outline.style).not.toBe('none');
	expect(outline.width).toBeGreaterThan(0);
	const marks = threshold.locator('.results-section-summary svg[role="img"] rect');
	await expect(marks.first()).toBeVisible();
	const fill = await marks.first().evaluate((element) => getComputedStyle(element).fill);
	expect(fill).not.toBe('none');
});

test('CHT-A11Y-1: threshold updates a polite announcement', async ({ page }) => {
	await seedTrainedModel(page, 'breast-cancer');
	const threshold = page.locator('app-model-results #threshold');
	await threshold.locator('header button[aria-expanded]').click();
	const details = threshold.locator('.results-section-details');
	await details.getByRole('slider').fill('75');
	await expect(details.locator('[aria-live="polite"]')).not.toBeEmpty();
});

test('CHT-A11Y-1: comparison class filter updates a polite announcement', async ({ page }) => {
	await seedComparablePair(page, 'many-classes');
	await page.goto('/results');
	const view = page.locator('app-results-view');
	await view.getByRole('button', { name: 'Show details for Pairwise Comparison' }).click();
	const delta = view.locator('app-confusion-delta');
	await delta.locator('select').selectOption('3');
	await expect(delta.locator('[aria-live="polite"]')).not.toBeEmpty();
});

test('CHT-A11Y-1: comparison ROPE and selection update polite announcements', async ({ page }) => {
	await seedComparablePair(page);
	await page.goto('/results');
	const view = page.locator('app-results-view');
	const section = view.getByRole('region', { name: 'Practical Equivalence', exact: true });
	const rope = section.locator('app-rope-bar');
	await expect(rope.locator('figure')).toBeVisible({ timeout: 45_000 });
	await section.getByRole('button', { name: /Show details/ }).click();
	const width = section.getByRole('spinbutton', { name: /Equivalence width/ });
	await expect(width).toBeVisible();
	const ropeStatus = rope.locator('[aria-live="polite"]');
	const previous = await ropeStatus.textContent();
	await width.fill('2');
	await expect.poll(() => ropeStatus.textContent()).not.toBe(previous);
	await view.locator('app-comparison-model-selector input[type="checkbox"]').first().uncheck();
	await expect(view.locator('.page-body > [aria-live="polite"]')).toContainText(
		'Comparison selection updated'
	);
});
