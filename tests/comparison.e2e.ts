import { expect, test, type Locator, type Page } from '@playwright/test';
import { DIST_URL } from '../scripts/ports';
import { expectReservedModalClosed } from './helpers/e2e-settlement';
import {
	interceptResultReads,
	downgradeEvaluationToV1,
	seedComparableFour,
	seedComparableGroups,
	seedComparablePair
} from './helpers/seed-results';
import type { StoredEvaluation } from '../src/types/model-evaluation';

// Each journey publishes model results through the training UI and reads them from storage.
test.setTimeout(60_000);

function comparison(page: Page): Locator {
	return page.locator('app-results-view');
}

function section(view: Locator, name: string): Locator {
	return view.getByRole('region', { name, exact: true });
}

function toggleDetails(region: Locator): Locator {
	return region.locator('header .results-section-actions button[aria-expanded]');
}

function modelChoice(view: Locator, num: number): Locator {
	return view.locator(`app-comparison-model-selector input[value="${num}"]`);
}

function overviewTable(view: Locator): Locator {
	return section(view, 'Overview').locator('app-comparison-metric-table');
}

function metricRow(table: Locator, name: string): Locator {
	return table
		.getByRole('row')
		.filter({ has: table.page().getByRole('rowheader', { name, exact: true }) });
}

function publishedPreferences(page: Page) {
	return page.evaluate(() => JSON.parse(localStorage.getItem('samata-ml:state')!).results.ui);
}

test.describe('Production comparison width', () => {
	test.use({ baseURL: DIST_URL });
	test('MCR-04 / MCR-05: named sections keep the same native Overview table through disclosure', async ({
		page
	}) => {
		await seedComparablePair(page, 'divergent-binary-cv');
		await page.setViewportSize({ width: 320, height: 900 });
		await page.goto('/results');
		const view = comparison(page);
		const overview = section(view, 'Overview');
		const table = overviewTable(view);
		await expect(table).toBeVisible();
		await expect(table.locator('.compare-table-scroll')).toHaveCSS('max-inline-size', '100%');
		await expect(view.locator('section.results-section > header h2')).toHaveText([
			'Overview',
			'Fold Scores',
			'Class Errors',
			'Pairwise Comparison',
			'Practical Equivalence',
			'Instance Agreement',
			'Feature Importance'
		]);
		await expect(
			view.locator('section.results-section > header .results-section-description')
		).toHaveCount(7);
		await expect(view.locator('section.results-section section.results-section')).toHaveCount(
			0
		);
		await expect(view.locator('app-comparison-model-selector .swatch')).toHaveText(['1', '2']);
		for (const num of [1, 2]) {
			await expect(
				table.getByRole('columnheader', { name: new RegExp(`^${num} Logistic Regression`) })
			).toBeVisible();
		}
		await expect(table.getByRole('columnheader', { name: /baseline/i })).toHaveCount(0);
		await expect(table.locator('.bar')).toHaveCount(0);
		await expect(table.locator('td.best')).toHaveCount(0);
		const score = metricRow(table, 'Balanced accuracy').locator('.exact-value').first();
		await expect(score).toHaveText('83.3%');
		await expect(score).toHaveAccessibleDescription(/^Balanced accuracy 83\.3\d+ percent$/i);
		await expect(metricRow(table, 'Train–test balanced-accuracy gap')).toHaveCount(0);
		const button = toggleDetails(overview);
		await expect(button).toHaveAttribute('aria-expanded', 'false');
		const tableId = await table.getAttribute('id');
		expect(tableId).toBeTruthy();
		await expect(button).toHaveAttribute('aria-controls', tableId!);
		const tableIdentity = await table.elementHandle();
		const firstColumn = await table
			.getByRole('columnheader', { name: /^1 Logistic Regression/ })
			.elementHandle();
		const region = table.getByRole('region');
		const scrollPosition = await region.evaluate((el) => {
			el.scrollLeft = 32;
			return el.scrollLeft;
		});
		expect(scrollPosition).toBeGreaterThan(0);
		await button.press('Enter');
		await expect(button).toHaveAttribute('aria-expanded', 'true');
		await expect(overview.locator('app-comparison-metric-table')).toHaveCount(1);
		await expect(
			metricRow(table, 'Train–test balanced-accuracy gap').locator('.exact-value').first()
		).toHaveAccessibleDescription(
			/^Train–test balanced-accuracy gap \+?25 percentage points$/i
		);
		for (const label of [
			'Ranking Performance',
			'Probability Quality',
			'Classification Counts',
			'Generalisation & Stability'
		]) {
			await expect(table.getByText(label, { exact: true })).toBeVisible();
		}
		await button.press('Enter');
		await expect(button).toBeFocused();
		await expect(metricRow(table, 'Train–test balanced-accuracy gap')).toHaveCount(0);
		await expect
			.poll(() => table.evaluate((element, original) => element === original, tableIdentity))
			.toBe(true);
		await expect.poll(() => firstColumn!.evaluate((element) => element.isConnected)).toBe(true);
		await expect
			.poll(() => region.evaluate((element) => element.scrollLeft))
			.toBe(scrollPosition);
	});
});

test.describe('Production Agreement', () => {
	test.use({ baseURL: DIST_URL, hasTouch: true });
	test('HEP-GUIDE-1: Compare Results Help preserves the selected pair', async ({ page }) => {
		await seedComparablePair(page);
		await page.goto('/results');
		const view = comparison(page);
		await expect(modelChoice(view, 1)).toBeChecked();
		await expect(modelChoice(view, 2)).toBeChecked();
		const link = view.getByRole('link', { name: 'Comparing models' });
		await link.focus();
		await expect(view.getByRole('tooltip')).toBeVisible();
		await page.keyboard.press('Enter');
		const modal = page.locator('app-content-modal dialog');
		await expect(page).toHaveURL('/help/metrics/comparing-models');
		await expect(modal).toHaveAccessibleName('Comparing models');
		await page.keyboard.press('Escape');
		await expectReservedModalClosed(page, modal, '/results');
		await expect(link).toBeFocused();
		await expect(modelChoice(view, 1)).toBeChecked();
		await expect(modelChoice(view, 2)).toBeChecked();
	});
	test('RF-COMPARE-2: Help opens and returns focus without an inline glossary', async ({
		page
	}) => {
		await seedComparablePair(page);
		await page.goto('/results');
		const view = comparison(page);
		const agreement = section(view, 'Instance Agreement');
		const tile = agreement.locator('ul.metric-tiles > li.metric-tile');
		await expect(tile).toHaveCount(1);
		await expect(tile.locator('.metric-tile-label')).toHaveText(
			'Matched rows all selected models classified correctly'
		);
		await expect(tile.locator('.exact-value')).toHaveAccessibleDescription(
			/Instance Agreement.*percent/i
		);
		const link = tile.locator('a.metric-tile-help-link');
		await expect(link).toHaveAttribute('href', '/help/metrics/instance-agreement');
		await expect(link).toHaveText('Understand Metric');
		await expect(view.locator('.comparison-terms')).toHaveCount(0);
		await link.focus();
		await link.press('Enter');
		await expect(page.locator('app-content-modal dialog')).toHaveAccessibleName(
			'Instance agreement'
		);
		await page.keyboard.press('Escape');
		await expectReservedModalClosed(page, page.locator('app-content-modal dialog'), '/results');
		await expect(link).toBeFocused();
		await link.tap();
		await expect(page.locator('app-content-modal dialog')).toHaveAccessibleName(
			'Instance agreement'
		);
		await page.keyboard.press('Escape');
		await expectReservedModalClosed(page, page.locator('app-content-modal dialog'), '/results');
		await expect(view.locator('.comparison-terms')).toHaveCount(0);
		await page.reload();
		await expect(view.locator('.comparison-terms')).toHaveCount(0);
	});
	test('RF-COMPARE-1 and RF-COMPARE-2: incompatible evidence has a named state and no glossary', async ({
		page
	}) => {
		await seedComparablePair(page);
		await page.evaluate(async () => {
			const { dataset } = window.__appState!.get();
			const db = await new Promise<IDBDatabase>((resolve, reject) => {
				const request = indexedDB.open('samata-db');
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			await new Promise<void>((resolve, reject) => {
				const transaction = db.transaction('model_results', 'readwrite');
				const store = transaction.objectStore('model_results');
				const request = store.get([dataset!.id, 2]);
				request.onsuccess = () => {
					const envelope = request.result as { evaluation: StoredEvaluation };
					const { evaluation } = envelope;
					const trueIndex = evaluation.outputs.trueIndex.slice();
					trueIndex[0] = (trueIndex[0]! + 1) % evaluation.classLabels.length;
					store.put({
						...envelope,
						evaluation: { ...evaluation, outputs: { ...evaluation.outputs, trueIndex } }
					});
				};
				transaction.oncomplete = () => resolve();
				transaction.onerror = () => reject(transaction.error);
			});
			db.close();
		});
		await page.goto('/results');
		const view = comparison(page);
		const agreement = section(view, 'Instance Agreement');
		await expect(agreement).toContainText(
			'The selected runs did not score the same held-out rows.'
		);
		await expect(agreement.locator('.metric-tile')).toHaveCount(0);
		await expect(view.locator('.comparison-terms')).toHaveCount(0);
		await page.reload();
		await expect(agreement).toContainText(
			'The selected runs did not score the same held-out rows.'
		);
		await expect(view.locator('.comparison-terms')).toHaveCount(0);
	});
});

for (const [fixture, label] of [
	['iris', 'Fit and scoring time across folds'],
	['breast-cancer', 'One-Shot fit time']
] as const) {
	test(`MCR-06: ${fixture} saved duration is available in Fold Scores Details`, async ({
		page
	}) => {
		await seedComparablePair(page, fixture);
		await page.goto('/results');
		const folds = section(comparison(page), 'Fold Scores');
		await expect(folds.locator('.results-section-details')).toHaveCount(0);
		await toggleDetails(folds).click();
		const timing = metricRow(
			folds.locator('.results-section-details > app-comparison-metric-table'),
			label
		);
		await expect(timing).toBeVisible();
		await expect(timing.locator('.exact-value').first()).toHaveAccessibleDescription(
			/seconds?$/i
		);
	});
}

test('MCR-09: default saved selection, pair, width and deliberate empty selection survive reload', async ({
	page
}) => {
	await seedComparablePair(page);
	await page.goto('/results');
	const view = comparison(page);
	await expect(overviewTable(view)).toBeVisible();
	await expect(modelChoice(view, 1)).toBeChecked();
	await expect(modelChoice(view, 2)).toBeChecked();
	await expect.poll(async () => (await publishedPreferences(page)).seenModelNums).toEqual([1, 2]);
	const pair = view.locator('app-model-pair-picker');
	await expect(pair.getByLabel('Model A')).toHaveValue('1');
	await pair.getByRole('button', { name: /Swap/ }).click();
	await expect(pair.getByLabel('Model A')).toHaveValue('2');
	const rope = section(view, 'Practical Equivalence');
	await toggleDetails(rope).click();
	const width = rope.getByRole('spinbutton', { name: /Equivalence width/i });
	await width.fill('2');
	await width.blur();
	await expect
		.poll(async () => {
			const { pairA, ropeWidth } = await publishedPreferences(page);
			return [pairA, ropeWidth];
		})
		.toEqual([2, 0.02]);
	await page.reload();
	await expect(pair.getByLabel('Model A')).toHaveValue('2');
	await expect(pair.getByLabel('Model B')).toHaveValue('1');
	await expect(toggleDetails(rope)).toHaveAttribute('aria-expanded', 'false');
	await toggleDetails(rope).click();
	await expect(width).toHaveValue('2');
	await modelChoice(view, 1).uncheck();
	await modelChoice(view, 2).uncheck();
	await expect.poll(async () => (await publishedPreferences(page)).selected).toEqual([]);
	await page.reload();
	await expect(modelChoice(view, 1)).not.toBeChecked();
	await expect(modelChoice(view, 2)).not.toBeChecked();
	await expect(overviewTable(view)).toHaveCount(0);
});

test('MCR-09: legacy choices migrate, and a new context discards the obsolete owner', async ({
	page
}) => {
	await seedComparableFour(page);
	await page.goto('/results');
	const view = comparison(page);
	await expect
		.poll(async () => (await publishedPreferences(page)).selected)
		.toEqual([1, 2, 3, 4]);
	await page.evaluate(() => {
		const key = 'samata-ml:state';
		const state = JSON.parse(localStorage.getItem(key)!);
		delete state.results.ui.seenModelNums;
		state.results.ui = {
			...state.results.ui,
			fingerprint: 'a'.repeat(64),
			sort: { column: 'accuracy', direction: 'descending' },
			selected: [4, 2]
		};
		localStorage.setItem(key, JSON.stringify(state));
	});
	await page.reload();
	await expect(overviewTable(view).locator('.swatch')).toHaveText(['2', '4']);
	const hydrated = await page.evaluate(() => window.__appState!.get().results.ui);
	expect(hydrated.seenModelNums).toEqual([1, 2, 3, 4]);
	expect(hydrated).not.toHaveProperty('fingerprint');
	expect(hydrated).not.toHaveProperty('sort');
	await modelChoice(view, 3).check();
	await expect.poll(async () => (await publishedPreferences(page)).selected).toEqual([2, 3, 4]);
	await expect
		.poll(async () => (await publishedPreferences(page)).seenModelNums)
		.toEqual([1, 2, 3, 4]);
	const preferences = await publishedPreferences(page);
	expect(preferences).not.toHaveProperty('fingerprint');
	expect(preferences).not.toHaveProperty('sort');
	await toggleDetails(section(view, 'Overview')).click();
	await page.evaluate(() => {
		const store = window.__appState!;
		const state = store.get();
		store.set({ ...state, comparisonContextEpoch: state.comparisonContextEpoch + 1 });
	});
	await expect(overviewTable(view).locator('.swatch')).toHaveText(['1', '2', '3', '4']);
	await expect(toggleDetails(section(view, 'Overview'))).toHaveAttribute(
		'aria-expanded',
		'false'
	);
});

test('MCR-09: a selected missing result is identified and can be restored by retry', async ({
	page
}) => {
	await seedComparablePair(page);
	await page.goto('/results');
	const view = comparison(page);
	await expect.poll(async () => (await publishedPreferences(page)).selected).toEqual([1, 2]);
	// Boot on the model list so startup validation finishes before the comparison read fails.
	await page.goto('/models');
	await expect(page.locator('app-models-view')).toBeVisible();
	await interceptResultReads(page, { outcome: 'missing', after: 0 });
	await page.locator('app-sidebar a[href="/results"]').click();
	await expect(modelChoice(view, 1)).toBeDisabled();
	await expect(modelChoice(view, 1)).toBeChecked();
	await expect(modelChoice(view, 2)).toBeChecked();
	await expect.poll(async () => (await publishedPreferences(page)).selected).toEqual([1, 2]);
	await view.getByRole('button', { name: /Retry/i }).first().click();
	await expect(modelChoice(view, 1)).toBeEnabled();
	await expect(modelChoice(view, 1)).toBeChecked();
	await expect(overviewTable(view).locator('.swatch')).toHaveText(['1', '2']);
});

test('MCR-05 / MCR-06: mixed selections retain individual values and expose disabled joint work', async ({
	page
}) => {
	await seedComparableGroups(page);
	await page.goto('/results');
	const view = comparison(page);
	const overview = section(view, 'Overview');
	const table = overviewTable(view);
	await expect(table.locator('.swatch')).toHaveText(['1', '2', '3', '4']);
	await expect(overview.locator('.results-section-summary > .notification-info')).toBeVisible();
	await expect(table.locator('td.best')).toHaveCount(0);
	await toggleDetails(overview).click();
	await expect(overview.locator('app-comparison-metric-table')).toHaveCount(1);
	await expect(metricRow(table, 'Accuracy')).toBeVisible();
	const pair = section(view, 'Pairwise Comparison');
	const picker = pair.locator('app-model-pair-picker');
	await picker.getByLabel('Model B').selectOption('3');
	const equivalence = section(view, 'Practical Equivalence');
	await expect(toggleDetails(equivalence)).toBeDisabled();
	await expect(equivalence.locator('.notification-alert')).toBeVisible();
	await picker.getByLabel('Model B').selectOption('2');
	await expect(toggleDetails(pair)).toBeEnabled();
	await expect(section(view, 'Practical Equivalence').locator('app-rope-bar figure')).toBeVisible(
		{ timeout: 45_000 }
	);
});

test('MCR-06: charts and evidence follow the seven section disclosures', async ({ page }) => {
	await seedComparablePair(page);
	await page.goto('/results');
	const view = comparison(page);
	await expect(view.locator('app-rope-bar svg[role="img"]')).toBeVisible({ timeout: 45_000 });
	for (const [name, tag] of [
		['Fold Scores', 'app-fold-strip'],
		['Class Errors', 'app-class-error-bars'],
		['Practical Equivalence', 'app-rope-bar'],
		['Feature Importance', 'app-importance-comparison']
	] as const) {
		const region = section(view, name);
		const summary = region.locator('.results-section-summary');
		const chart = summary.locator(tag).getByRole('img');
		await expect(chart).toBeVisible();
		await expect(chart).toHaveAccessibleDescription(/.+/);
		await expect(region.locator('.results-section-details')).toHaveCount(0);
		await toggleDetails(region).click();
		await expect(
			region.locator('.results-section-details > app-comparison-metric-table').first()
		).toBeVisible();
		await expect(region.locator('.results-section-details details')).toHaveCount(0);
		await toggleDetails(region).click();
		await expect(chart).toBeVisible();
		await expect(region.locator('.results-section-details')).toHaveCount(0);
	}
	await expect(section(view, 'Fold Scores').locator('app-fold-strip .chart-legend')).toHaveCount(
		0
	);
	const models = section(view, 'Class Errors').locator('app-class-error-bars .chart-legend');
	await expect(models.locator('.swatch')).toHaveText(['1', '2']);
	const pair = section(view, 'Pairwise Comparison');
	await expect(pair.locator('.results-section-summary > app-model-pair-picker')).toBeVisible();
	await toggleDetails(pair).click();
	await expect(pair.locator('.results-section-details > app-confusion-delta')).toBeVisible();
});

test.describe('Production comparison reflow', () => {
	test.use({ baseURL: DIST_URL });
	test('MCR-06: comparison reflows with 200% zoom, RTL, forced colours and keyboard operation', async ({
		page,
		browserName
	}) => {
		await seedComparablePair(page);
		await page.setViewportSize({ width: 640, height: 900 });
		await page.goto('/results');
		await page.evaluate(() => {
			document.documentElement.dir = 'rtl';
			document.documentElement.style.zoom = '2';
		});
		if (browserName !== 'webkit') await page.emulateMedia({ forcedColors: 'active' });
		const view = comparison(page);
		const first = modelChoice(view, 1);
		await expect(first).toBeChecked();
		await first.focus();
		await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
		await expect(modelChoice(view, 2)).toBeFocused();
		const button = toggleDetails(section(view, 'Overview'));
		await button.press('Enter');
		await expect(button).toBeFocused();
		await expect(button).toHaveAttribute('aria-expanded', 'true');
		await expect(overviewTable(view).getByRole('region')).toBeVisible();
		const size = await button.evaluate((element) => ({
			width: element.clientWidth,
			height: element.clientHeight,
			outline: getComputedStyle(element).outlineStyle
		}));
		expect(size.width).toBeGreaterThanOrEqual(24);
		expect(size.height).toBeGreaterThanOrEqual(24);
		expect(size.outline).toBe('solid');
		await expect
			.poll(() =>
				page.evaluate(
					() =>
						document.documentElement.scrollWidth <= document.documentElement.clientWidth
				)
			)
			.toBe(true);
	});
});

test.describe('Production Agreement shares', () => {
	test.use({ baseURL: DIST_URL });
	test('RF-COMPARE-1 / MCR-10: agreement shows the same all-correct share in Summary and Details, including zero', async ({
		page
	}) => {
		await seedComparablePair(page);
		await page.goto('/results');
		const view = comparison(page);
		const agreement = section(view, 'Instance Agreement');
		const summary = agreement.locator('.results-section-summary');
		const table = agreement.locator('.results-section-details > app-comparison-metric-table');
		await expect(summary).toContainText(/\d(?:\.\d+)?%/);
		await toggleDetails(agreement).click();
		const all = metricRow(table, '2').locator('td').last().locator('.exact-value');
		await expect(all).toHaveText(/^\d+(?:\.\d+)?%$/);
		const share = await all.innerText();
		await expect(summary).toContainText(share);
		await expect(
			metricRow(table, '0').locator('td').first().locator('.exact-value')
		).toHaveText(/^\d+$/);
		await page.evaluate(async () => {
			const { dataset } = window.__appState!.get();
			const db = await new Promise<IDBDatabase>((resolve, reject) => {
				const request = indexedDB.open('samata-db');
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			try {
				await new Promise<void>((resolve, reject) => {
					const transaction = db.transaction('model_results', 'readwrite');
					const store = transaction.objectStore('model_results');
					const request = store.get([dataset!.id, 1]);
					request.onsuccess = () => {
						const envelope = request.result as { evaluation: StoredEvaluation };
						const { evaluation } = envelope;
						const { outputs } = evaluation;
						const predictedIndex = Uint16Array.from(
							outputs.trueIndex,
							(index) => (index + 1) % evaluation.classLabels.length
						);
						store.put({
							...envelope,
							evaluation: { ...evaluation, outputs: { ...outputs, predictedIndex } }
						});
					};
					transaction.oncomplete = () => resolve();
					transaction.onerror = () => reject(transaction.error);
				});
			} finally {
				db.close();
			}
		});
		await page.reload();
		await expect(summary.locator('.exact-value')).toHaveText('0%');
		await toggleDetails(agreement).click();
		await expect(all).toHaveText('0%');
	});
});
test('MCR-09: swapping reverses confusion differences and ignores superseded analysis replies', async ({
	page
}) => {
	await seedComparablePair(page, 'iris', 'different-confusion');
	await page.addInitScript(() => {
		const NativeWorker = window.Worker;
		window.Worker = new Proxy(NativeWorker, {
			construct(target, args, newTarget) {
				if (!String(args[0]).endsWith('/analysis.worker.js'))
					return Reflect.construct(target, args, newTarget);
				let requests = 0;
				const worker = {
					onmessage: null as ((event: MessageEvent) => void) | null,
					onerror: null,
					onmessageerror: null,
					postMessage(request: { id: number }) {
						const deliver = () =>
							worker.onmessage?.(
								new MessageEvent('message', {
									data: {
										type: 'rope-result',
										id: request.id,
										result: {
											probabilityLower: 0.2,
											probabilityEquivalent: 0.3,
											probabilityHigher: 0.5
										}
									}
								})
							);
						const pending = window as Window & {
							releaseSwapAnalysis?: () => void;
							releaseLatestAnalysis?: () => void;
						};
						if (++requests === 1) setTimeout(deliver, 0);
						else if (requests === 2) pending.releaseSwapAnalysis = deliver;
						else pending.releaseLatestAnalysis = deliver;
					},
					terminate() {}
				};
				return worker;
			}
		});
	});
	await page.goto('/results');
	const view = page.locator('app-results-view');
	await toggleDetails(section(view, 'Pairwise Comparison')).click();
	const matrix = view.locator('app-confusion-delta tbody td');
	await expect(matrix.first()).toContainText('+1');
	const best = metricRow(overviewTable(view), 'Balanced accuracy').locator('td.best');
	await expect(best).toHaveCount(1);
	await expect(best).toHaveAccessibleDescription('Highest comparable value');
	await expect(best).toHaveCSS('font-weight', '500');
	const rope = view.locator('app-rope-bar');
	await expect(rope.locator('figure')).toBeVisible({ timeout: 45_000 });
	const swap = view.locator('app-model-pair-picker').getByRole('button', { name: /Swap/ });
	await swap.click();
	await expect(matrix.first()).toContainText('-1');
	await expect(rope).toHaveJSProperty('status', 'loading');
	await expect
		.poll(() =>
			page.evaluate(
				() =>
					typeof (window as Window & { releaseSwapAnalysis?: () => void })
						.releaseSwapAnalysis
			)
		)
		.toBe('function');
	await swap.click();
	await expect(matrix.first()).toContainText('+1');
	await expect
		.poll(() =>
			page.evaluate(
				() =>
					typeof (window as Window & { releaseLatestAnalysis?: () => void })
						.releaseLatestAnalysis
			)
		)
		.toBe('function');
	await page.evaluate(() =>
		(window as Window & { releaseSwapAnalysis?: () => void }).releaseSwapAnalysis!()
	);
	await expect(rope).toHaveJSProperty('status', 'loading');
	await expect(rope.locator('figure')).toHaveCount(0);
	await page.evaluate(() =>
		(window as Window & { releaseLatestAnalysis?: () => void }).releaseLatestAnalysis!()
	);
	await expect(rope).toHaveJSProperty('status', 'ready');
	await expect(rope.locator('figure')).toBeVisible({ timeout: 45_000 });
	await expect(
		view
			.locator('app-comparison-model-selector')
			.getByRole('checkbox', { name: 'Logistic Regression' })
			.nth(0)
	).toBeChecked();
	await expect(
		view
			.locator('app-comparison-model-selector')
			.getByRole('checkbox', { name: 'Logistic Regression' })
			.nth(1)
	).toBeChecked();
});

test('WML-P5-UI-11: settlement waits for visible charts and releases on disconnection', async ({
	page
}) => {
	await seedComparablePair(page);
	await page.goto('/results');
	await expect(page.locator('app-results-view app-rope-bar figure')).toBeVisible({
		timeout: 45_000
	});
	const result = await page.locator('app-results-view').evaluate(async (element) => {
		const view = element as HTMLElement & { whenSettled(): Promise<void> };
		const chart = view.shadowRoot!.querySelector('app-fold-strip') as HTMLElement & {
			whenSettled(): Promise<void>;
		};
		chart.whenSettled = () => new Promise<void>(() => {});
		let completed = false;
		const settling = view.whenSettled().then(() => {
			completed = true;
		});
		await new Promise((resolve) => setTimeout(resolve, 100));
		const waitedForChart = !completed;
		view.remove();
		const released = await Promise.race([
			settling.then(() => true),
			new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1000))
		]);
		return { waitedForChart, released };
	});
	expect(result).toEqual({ waitedForChart: true, released: true });
});

test('BETA-ERR-3 / WML-P5-UI-11: initial settlement waits for the paired analysis without a Lit lifecycle warning', async ({
	page
}) => {
	const warnings: string[] = [];
	page.on('console', (message) => {
		const text = message.text();
		if (text.includes('app-results-view') && text.includes('change-in-update'))
			warnings.push(text);
	});
	await seedComparablePair(page);
	await page.addInitScript(() => {
		const NativeWorker = window.Worker;
		window.Worker = new Proxy(NativeWorker, {
			construct(target, args, newTarget) {
				if (!String(args[0]).endsWith('/analysis.worker.js'))
					return Reflect.construct(target, args, newTarget);
				const worker = {
					onmessage: null as ((event: MessageEvent) => void) | null,
					onerror: null,
					onmessageerror: null,
					postMessage(request: { id: number }) {
						(window as Window & { releaseAnalysis?: () => void }).releaseAnalysis =
							() =>
								worker.onmessage?.(
									new MessageEvent('message', {
										data: {
											type: 'rope-result',
											id: request.id,
											result: {
												probabilityLower: 0.2,
												probabilityEquivalent: 0.3,
												probabilityHigher: 0.5
											}
										}
									})
								);
					},
					terminate() {}
				};
				return worker;
			}
		});
	});
	await page.goto('/results');
	await expect(page.locator('app-rope-bar')).toHaveJSProperty('status', 'loading');
	await expect
		.poll(() =>
			page.evaluate(
				() => typeof (window as Window & { releaseAnalysis?: () => void }).releaseAnalysis
			)
		)
		.toBe('function');
	await page.locator('app-results-view').evaluate((element) => {
		const view = element as HTMLElement & { whenSettled(): Promise<void> };
		view.dataset.settled = 'no';
		void view.whenSettled().then(() => {
			view.dataset.settled = 'yes';
		});
	});
	await expect(page.locator('app-results-view')).toHaveAttribute('data-settled', 'no');
	await page.evaluate(() =>
		(window as Window & { releaseAnalysis?: () => void }).releaseAnalysis!()
	);
	await expect(page.locator('app-results-view')).toHaveAttribute('data-settled', 'yes');
	expect(warnings).toEqual([]);
});

test('BETA-ERR-3b / WML-P5-UI-11: a superseded pair releases the previous settlement', async ({
	page
}) => {
	await seedComparablePair(page);
	await page.goto('/results');
	await expect(page.locator('app-rope-bar figure')).toBeVisible({ timeout: 45_000 });
	const view = page.locator('app-results-view');
	await view.evaluate((element) => {
		const host = element as HTMLElement & { whenSettled(): Promise<void> };
		const chart = host.shadowRoot!.querySelector('app-fold-strip') as HTMLElement & {
			whenSettled(): Promise<void>;
		};
		chart.whenSettled = () => new Promise<void>(() => {});
		host.dataset.settled = 'no';
		void host.whenSettled().then(() => {
			host.dataset.settled = 'yes';
		});
	});
	await expect(view).toHaveAttribute('data-settled', 'no');
	await view
		.locator('app-model-pair-picker')
		.getByRole('button', { name: 'Swap models A and B' })
		.click();
	await expect(view).toHaveAttribute('data-settled', 'yes');
});

test('WML-P5-UI-11: comparison scroll position returns after navigation', async ({ page }) => {
	await seedComparablePair(page);
	await page.goto('/results');
	await expect(page.locator('app-results-view app-rope-bar figure')).toBeVisible({
		timeout: 45_000
	});
	await page.evaluate(() => window.scrollTo(0, 500));
	await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(450);
	await page.waitForTimeout(300);
	await page.locator('app-sidebar a[href="/models"]').click();
	await page.goBack();
	await expect
		.poll(() => page.evaluate(() => Math.abs(window.scrollY - 500)), { timeout: 10_000 })
		.toBeLessThanOrEqual(2);
});

test('MCR-09: the selected true class survives reload with Details collapsed', async ({ page }) => {
	await seedComparablePair(page, 'many-classes');
	await page.goto('/results');
	const pair = section(comparison(page), 'Pairwise Comparison');
	const filter = pair.locator('app-confusion-delta').getByLabel('True class');
	await toggleDetails(pair).click();
	await filter.selectOption('3');
	await expect.poll(async () => (await publishedPreferences(page)).classFilter).toBe(3);
	await page.reload();
	await expect(filter).toHaveCount(0);
	await toggleDetails(pair).click();
	await expect(filter).toHaveValue('3');
	await expect(pair.locator('app-confusion-delta tbody tr')).toHaveCount(1);
});

test('MCR-06: feature importance preferences persist and old saved evaluations keep their scores', async ({
	page
}) => {
	await seedComparableFour(page);
	await page.goto('/results');
	const view = comparison(page);
	const importance = section(view, 'Feature Importance');
	const legend = importance.locator('app-importance-comparison .chart-legend li');
	await expect(legend).toHaveCount(4);
	await toggleDetails(importance).click();
	const order = importance.getByLabel('Order features by');
	const share = importance.getByLabel('Show each feature as a share of the model total');
	await order.selectOption('alphabetical');
	await share.check();
	await modelChoice(view, 4).uncheck();
	await expect(legend).toHaveCount(3);
	await expect(toggleDetails(importance)).toHaveAttribute('aria-expanded', 'true');
	await expect
		.poll(async () => {
			const { importanceSort, importanceShare, selected } = await publishedPreferences(page);
			return { importanceSort, importanceShare, selected };
		})
		.toEqual({ importanceSort: 'alphabetical', importanceShare: true, selected: [1, 2, 3] });
	await downgradeEvaluationToV1(page, 2);
	await page.reload();
	await expect(toggleDetails(importance)).toHaveAttribute('aria-expanded', 'false');
	await toggleDetails(importance).click();
	await expect(order).toHaveValue('alphabetical');
	await expect(share).toBeChecked();
	await expect(overviewTable(view).locator('.swatch')).toHaveText(['1', '2', '3']);
	await expect(
		importance
			.getByText('Trained before feature importance was saved', { exact: false })
			.first()
	).toBeVisible();
	await expect(importance.locator('svg[role="img"]')).toBeVisible();
});
