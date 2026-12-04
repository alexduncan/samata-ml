import { expect, test, type Locator, type Page } from '@playwright/test';
import { DIST_URL } from '../scripts/ports';
import type { PersistedAppState } from '../src/types/state';
import { expectReservedModalClosed } from './helpers/e2e-settlement';
import { MODEL_HELP_PATHS, provideModelHelp } from './helpers/content-fixtures';
import {
	breastCancerOneShot,
	divergentBinaryCrossValidation,
	irisCrossValidation
} from './fixtures/results/evaluations';
import {
	deleteEnvelope,
	downgradeEnvelope,
	interceptResultReads,
	payloadFor,
	replyWithEvaluation,
	seedBooleanUpload,
	seedComparablePair,
	seedTrainedModel
} from './helpers/seed-results';

function results(page: Page): Locator {
	return page.locator('app-model-results');
}

function storedModel(page: Page) {
	return page.evaluate(() => {
		const state = JSON.parse(localStorage.getItem('samata-ml:state')!) as PersistedAppState;
		return state.models[0]!;
	});
}

function section(page: Page, id: string): Locator {
	return results(page).locator(`section.results-section[id="${id}"]`);
}

function sectionToggle(owner: Locator): Locator {
	return owner.getByRole('button', { name: /^(Show|Hide) details for / });
}

function trainingValue(details: Locator, label: string): Locator {
	return details.locator(`dt:text-is("${label}") + dd`);
}

async function waitForResults(page: Page): Promise<void> {
	await expect(section(page, 'overview')).toBeVisible({ timeout: 15_000 });
	await settled(page);
}

/** Awaits the builder's route settling, which includes the results and their charts. */
function settled(page: Page): Promise<void> {
	return page
		.locator('app-model-builder-view')
		.evaluate((builder) =>
			(builder as unknown as { whenSettled(): Promise<void> }).whenSettled()
		);
}

test.describe('Section 6 shared results', () => {
	test.describe('Production Feature Importance', () => {
		test.use({ baseURL: DIST_URL });
		for (const protocol of ['one-shot', 'cross-validation'] as const) {
			test(`RF-IMPORTANCE-1: ${protocol} uses saved drops and all Details rows`, async ({
				page
			}) => {
				if (protocol === 'one-shot') await seedBooleanUpload(page, true);
				else await seedTrainedModel(page, 'iris');
				await waitForResults(page);
				const importance = section(page, 'feature-importance');
				const chart = importance.locator('app-importance-comparison');
				await expect(chart.getByRole('figure')).toBeVisible();
				await expect(chart.locator('svg[role="img"]')).toBeVisible();
				await expect(chart.locator('svg[role="img"]')).toContainText(
					'Drop in balanced accuracy'
				);
				expect(
					await chart
						.locator('svg[role="img"]')
						.evaluate((svg) =>
							[...svg.children].slice(-2).every((axis) => axis.localName === 'line')
						)
				).toBe(true);
				await expect(chart).toContainText('Logistic Regression');
				await expect(importance).toContainText(
					protocol === 'one-shot'
						? 'Shuffle standard error'
						: 'Standard deviation across folds'
				);
				await sectionToggle(importance).click();
				const table = importance.getByRole('table', {
					name: 'Held-out feature importance'
				});
				await expect(table).toBeVisible();
				await expect(table.locator('tbody tr')).toHaveCount(
					protocol === 'one-shot' ? 12 : 4
				);
				await expect(table.locator('.exact-value').first()).toHaveAccessibleDescription(
					/percentage points/i
				);
				if (protocol === 'one-shot') {
					const plotted = await chart.evaluate((element) => {
						const view = (element as HTMLElementTagNameMap['app-importance-comparison'])
							.view!;
						return {
							shown: view.shownRowCount,
							features: view.rows
								.slice(0, view.shownRowCount)
								.map((row) => row.feature),
							drops: view.rows
								.slice(0, view.shownRowCount)
								.map((row) => row.cells[0]!.meanImportance)
						};
					});
					expect(plotted).toEqual({
						shown: 5,
						features: [
							'sepal length',
							'sepal width',
							'petal length',
							'petal width',
							'feature five'
						],
						drops: [0.2, 0.2, 0.1, 0.08, 0.04]
					});
					await expect(table.getByRole('rowheader')).toHaveText([
						'sepal length',
						'sepal width',
						'petal length',
						'petal width',
						'feature five',
						'feature six',
						'feature seven with an exceptionally long descriptive name',
						'feature eight',
						'feature nine',
						'feature ten',
						'feature eleven',
						'feature twelve'
					]);
					await expect(table).toContainText('0 pp');
					await expect(table).toContainText('-2 pp');
				}
				await page.reload();
				await waitForResults(page);
				expect(
					await page.evaluate(
						() =>
							window.__trainingFixture!.requests.filter(
								({ kind }) => kind === 'start'
							).length
					)
				).toBe(0);
			});
		}
		for (const mode of ['legacy', 'missing', 'invalid', 'baseline'] as const) {
			test(`RF-IMPORTANCE-2: ${mode} evidence names its state without marks`, async ({
				page
			}) => {
				await seedTrainedModel(page, 'iris');
				await waitForResults(page);
				await page.evaluate(async (mode) => {
					const state = window.__appState!.get();
					const db = await new Promise<IDBDatabase>((resolve, reject) => {
						const request = indexedDB.open('samata-db');
						request.onsuccess = () => resolve(request.result);
						request.onerror = () => reject(request.error);
					});
					await new Promise<void>((resolve, reject) => {
						const tx = db.transaction('model_results', 'readwrite');
						const store = tx.objectStore('model_results');
						const get = store.get([state.dataset!.id, 1]);
						get.onsuccess = () => {
							const envelope = get.result;
							if (mode === 'legacy') {
								envelope.evaluation.schemaVersion = 1;
								envelope.evaluation.featureImportance = null;
							}
							if (mode === 'missing') envelope.evaluation.featureImportance = null;
							if (mode === 'invalid')
								envelope.evaluation.featureImportance.partitions = [];
							if (mode === 'baseline')
								envelope.evaluation.partitions = envelope.evaluation.partitions.map(
									(part: {
										test: { balancedAccuracy: number };
										baselines: { mostFrequent: { balancedAccuracy: number } };
									}) => ({
										...part,
										baselines: {
											...part.baselines,
											mostFrequent: {
												...part.baselines.mostFrequent,
												balancedAccuracy: part.test.balancedAccuracy
											}
										}
									})
								);
							store.put(envelope);
						};
						tx.oncomplete = () => resolve();
						tx.onerror = () => reject(tx.error);
					});
					db.close();
				}, mode);
				await page.reload();
				await waitForResults(page);
				const importance = section(page, 'feature-importance');
				await expect(importance).toContainText(
					mode === 'legacy'
						? 'older result did not save'
						: mode === 'baseline'
							? 'did not beat the most-frequent baseline'
							: 'unavailable for this saved result'
				);
				await expect(importance.locator('svg[role="img"]')).toHaveCount(0);
			});
		}
	});
	test.describe('Production Training Details actions', () => {
		// The error and supersession cases need their injected Help and datasheet requests.
		test.use({ baseURL: DIST_URL, hasTouch: true, serviceWorkers: 'block' });
		test('PWA-DATA-1: Results shows the offline remote note and Escape restores the Datasheet action', async ({
			page
		}) => {
			await seedTrainedModel(page, 'iris');
			await waitForResults(page);
			// Keep the saved fixture's model and data identity. Its sample reference points at the
			// built direct descriptor so the dialog exercises the real catalogue and datasheet.
			await page.evaluate(() => {
				const state = window.__appState!.get();
				window.__appState!.set({
					...state,
					dataset: { ...state.dataset!, sampleId: 'palmer-penguins' }
				});
				Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
				window.dispatchEvent(new Event('offline'));
			});
			const details = results(page).locator('.training-summary');
			await details.locator('summary').click();
			const opener = details.getByRole('button', { name: 'Datasheet' });
			await opener.click();
			const dialog = results(page).locator('app-datasheet-dialog dialog');
			await expect(dialog.getByRole('note')).toContainText(
				'You appear to be offline. Reconnect to download this dataset.'
			);
			await expect(
				dialog.getByRole('link', { name: 'raw.githubusercontent.com' })
			).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(dialog).toBeHidden();
			await expect(opener).toBeFocused();
		});
		test('HEP-GUIDE-1: saved Results Help opens by touch and preserves the run', async ({
			page
		}) => {
			await seedTrainedModel(page, 'iris');
			await waitForResults(page);
			const link = results(page).getByRole('link', { name: 'Understanding results' });
			await expect(link).toHaveAccessibleDescription(
				'See which rows your scores describe and use them to find strengths and errors in one model.'
			);
			await link.tap();
			const modal = page.locator('app-content-modal dialog');
			await expect(page).toHaveURL('/help/metrics/understanding-results');
			await expect(modal).toHaveAccessibleName('Understanding results');
			await modal.getByRole('button', { name: 'Close' }).click();
			await expect(page).toHaveURL('/models/1');
			await expect(link).toBeFocused();
			await waitForResults(page);
		});
		test('RF-TRAIN-2 and RF-TRAIN-3: sample information and preview preserve the run', async ({
			page
		}) => {
			await seedTrainedModel(page, 'iris');
			await waitForResults(page);
			const details = results(page).locator('.training-summary');
			await details.locator('summary').click();
			const datasheet = details.getByRole('button', { name: 'Datasheet' });
			const preview = details.getByRole('link', { name: 'Dataset Preview' });
			const description = details.getByRole('button', { name: 'Model Description' });
			await expect(preview).toHaveAttribute('href', '/data');
			await datasheet.focus();
			await datasheet.press('Enter');
			const sheetDialog = results(page).locator('app-datasheet-dialog dialog');
			await expect(sheetDialog).toBeVisible();
			await expect(sheetDialog.locator('.datasheet-article')).toContainText(/iris/i);
			await page.keyboard.press('Escape');
			await expect(datasheet).toBeFocused();
			await page.reload();
			await waitForResults(page);
			await provideModelHelp(page);
			await details.locator('summary').click();
			await description.tap();
			const modelDialog = page.locator('app-content-modal dialog');
			await expect(page).toHaveURL(MODEL_HELP_PATHS.logistic);
			await expect(modelDialog).toHaveAccessibleName('Logistic Regression');
			await page.keyboard.press('Escape');
			await expectReservedModalClosed(page, modelDialog, '/models/1');
			await expect(description).toBeFocused();
			await preview.click();
			await expect(page).toHaveURL('/data');
			await page.goBack();
			await expect(page).toHaveURL('/models/1');
			await waitForResults(page);
		});
		test('HEP-MODEL-1: the saved model description shows a local delivery alert and can retry', async ({
			page
		}) => {
			await seedTrainedModel(page, 'iris');
			await page.reload();
			await waitForResults(page);
			await provideModelHelp(page, 'index-retry-family');
			const details = results(page).locator('.training-summary');
			await details.locator('summary').click();
			const control = trainingValue(details, 'Model');
			const description = control.getByRole('button', { name: 'Model Description' });
			const alert = control.getByRole('alert');
			const modal = page.locator('app-content-modal dialog');
			const [deliveryFailure] = await Promise.all([
				page.waitForResponse(
					(response) => new URL(response.url()).pathname === '/content/en/help/index.json'
				),
				description.click()
			]);
			expect(deliveryFailure.status()).toBe(503);
			await expect(alert).toContainText('The model description could not be loaded.');
			await expect(description).toBeFocused();
			await expect(page).toHaveURL('/models/1');
			await expect(modal).toBeHidden();

			await page.keyboard.press('Enter');
			await expect(page).toHaveURL(MODEL_HELP_PATHS.linear);
			await expect(modal).toHaveAccessibleName('Linear models');
			await modal.getByRole('button', { name: 'Close' }).click();
			await expectReservedModalClosed(page, modal, '/models/1');
			await expect(description).toBeFocused();
			await expect(alert).toHaveCount(0);
		});
		test('RF-TRAIN-1 and RF-LAYOUT-1: feature columns and numbered evidence reflow', async ({
			page
		}) => {
			await page.setViewportSize({ width: 1440, height: 900 });
			await seedBooleanUpload(page);
			await waitForResults(page);
			const details = results(page).locator('.training-summary');
			await details.locator('summary').click();
			const list = details.locator('.selected-features');
			await expect(list).toHaveCSS('column-count', '3');
			const positions = await list
				.locator('li')
				.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().left));
			expect(new Set(positions).size).toBe(3);
			await expect(list.locator('li')).toHaveText([
				'sepal length',
				'sepal width',
				'petal length',
				'petal width',
				'feature five',
				'feature six',
				'feature seven with an exceptionally long descriptive name',
				'feature eight',
				'feature nine',
				'feature ten',
				'feature eleven',
				'feature twelve'
			]);
			const predictions = section(page, 'predictions');
			const caption = predictions.locator('app-confusion-matrix figcaption');
			await expect(caption).toHaveCSS('column-gap', '4px');
			await expect(caption.locator('.swatch')).toHaveCSS('margin-inline-end', '4px');
			await sectionToggle(section(page, 'overview')).click();
			const region = section(page, 'overview').locator('.classification-performance');
			await expect(region).toHaveCSS('max-inline-size', '994px');
			expect(
				await region
					.locator('table')
					.evaluate((table) => table.getBoundingClientRect().width)
			).toBeLessThanOrEqual(480);
			await sectionToggle(predictions).click();
			await expect(predictions.locator('app-class-metrics-table .table-region')).toHaveCSS(
				'max-inline-size',
				'994px'
			);
			for (const [id, component] of [
				['threshold', 'app-threshold-explorer'],
				['calibration', 'app-reliability-diagram']
			] as const) {
				const panel = section(page, id);
				await sectionToggle(panel).click();
				await expect(
					panel.locator(`.results-section-details ${component} .table-region`).first()
				).toHaveCSS('max-inline-size', '994px');
			}
			await page.setViewportSize({ width: 320, height: 800 });
			await page.evaluate(() => {
				document.documentElement.dir = 'rtl';
				document.documentElement.style.zoom = '2';
			});
			expect(
				await page.evaluate(
					() =>
						document.documentElement.scrollWidth - document.documentElement.clientWidth
				)
			).toBeLessThanOrEqual(1);
		});
		test('RF-TRAIN-2: a failed datasheet load can be retried', async ({ page }) => {
			await seedTrainedModel(page, 'iris');
			await waitForResults(page);
			let attempts = 0;
			await page.route('**/datasets/iris/datasheet.html*', async (route) => {
				if (++attempts === 1) await route.fulfill({ status: 503, body: 'Unavailable' });
				else await route.continue();
			});
			const details = results(page).locator('.training-summary');
			await details.locator('summary').click();
			const button = details.getByRole('button', { name: 'Datasheet' });
			await button.click();
			const dialog = results(page).locator('app-datasheet-dialog dialog');
			await expect(dialog.getByRole('alert')).toBeVisible();
			await dialog.getByRole('button', { name: 'Retry' }).click();
			await expect(dialog.locator('.datasheet-article')).toContainText(/iris/i);
			await page.keyboard.press('Escape');
			await expect(button).toBeFocused();
		});
		test('HEP-MODEL-2 / RF-TRAIN-3: a pending description cannot open on another result of the same classifier', async ({
			page
		}) => {
			await seedComparablePair(page);
			await page.locator('app-sidebar a[href="/models/1"]').click();
			await page.reload();
			await waitForResults(page);
			await provideModelHelp(page);
			let release!: () => void;
			const held = new Promise<void>((resolve) => {
				release = resolve;
			});
			let requested!: () => void;
			const started = new Promise<void>((resolve) => {
				requested = resolve;
			});
			let replayed!: () => void;
			const complete = new Promise<void>((resolve) => {
				replayed = resolve;
			});
			await page.route(
				(url) => url.pathname === '/content/en/help/index.json',
				async (route) => {
					requested();
					await held;
					await route.fallback().catch(() => {});
					await route
						.request()
						.response()
						.catch(() => null);
					replayed();
				},
				{ times: 1 }
			);
			const details = results(page).locator('.training-summary');
			await details.locator('summary').click();
			await details.getByRole('button', { name: 'Model Description' }).click();
			await started;
			try {
				await page.locator('app-sidebar a[href="/models/2"]').click();
				await expect(page).toHaveURL('/models/2');
			} finally {
				release();
			}
			await complete;
			await waitForResults(page);
			await expect(page.locator('app-content-modal dialog[open]')).toHaveCount(0);
			await expect(results(page).getByRole('alert')).toHaveCount(0);
		});
		test('RF-TRAIN-2: a superseded datasheet request cannot reopen on another result', async ({
			page
		}) => {
			await seedComparablePair(page);
			await page.locator('app-sidebar a[href="/models/1"]').click();
			await waitForResults(page);
			let release!: () => void;
			const held = new Promise<void>((resolve) => {
				release = resolve;
			});
			let requested!: () => void;
			const started = new Promise<void>((resolve) => {
				requested = resolve;
			});
			await page.route('**/datasets/iris/datasheet.html*', async (route) => {
				requested();
				await held;
				await route.continue().catch(() => {});
			});
			const details = results(page).locator('.training-summary');
			await details.locator('summary').click();
			await details.getByRole('button', { name: 'Datasheet' }).click();
			await started;
			await page
				.locator('app-sidebar a[href="/models/2"]')
				.evaluate((link: HTMLAnchorElement) => link.click());
			await expect(page).toHaveURL('/models/2');
			release();
			await waitForResults(page);
			await expect(results(page).locator('app-datasheet-dialog dialog[open]')).toHaveCount(0);
		});
	});
	test('BETA-ERR-3: saved results settle after navigation without a Lit lifecycle warning', async ({
		page
	}) => {
		const warnings: string[] = [];
		page.on('console', (message) => {
			const text = message.text();
			if (text.includes('app-model-results') && text.includes('change-in-update'))
				warnings.push(text);
		});
		await seedTrainedModel(page, 'iris');
		await settled(page);
		await expect(section(page, 'overview')).toBeVisible();

		await page.locator('app-sidebar a[href="/models"]').click();
		await page.goBack();
		await settled(page);
		await expect(section(page, 'overview')).toBeVisible();
		await page.reload();
		await settled(page);
		await expect(section(page, 'overview')).toBeVisible();
		expect(warnings).toEqual([]);
	});

	test.describe('Production metric tiles', () => {
		test.use({ baseURL: DIST_URL, hasTouch: true });
		test('RF-MODEL-1 and RF-MODEL-2: scoped tiles open their Help articles', async ({
			page
		}) => {
			await seedTrainedModel(page, 'breast-cancer');
			await waitForResults(page);
			const host = results(page);
			const overview = section(page, 'overview');
			const tiles = overview.locator(
				'.results-section-summary ul.metric-tiles > li.metric-tile'
			);
			await expect(tiles.locator('.metric-tile-label')).toHaveText([
				'Test-split balanced accuracy',
				'Test-split Macro-F1'
			]);
			await expect(overview.locator('.result-headline')).toHaveCount(0);
			await expect(host.locator('.terms-disclosure')).toHaveCount(0);
			for (const [selector, path, title] of [
				[
					'#overview .metric-tile:nth-child(1)',
					'/help/metrics/balanced-accuracy',
					'Balanced accuracy'
				],
				['#overview .metric-tile:nth-child(2)', '/help/metrics/macro-f1', 'Macro-F1'],
				[
					'#calibration .metric-tile',
					'/help/metrics/expected-calibration-error',
					'Expected calibration error'
				]
			] as const) {
				const tile = host.locator(selector);
				const value = tile.locator('.exact-value');
				await expect(value).toHaveAccessibleDescription(/percent/i);
				const link = tile.locator('a.metric-tile-help-link');
				await expect(link).toHaveAttribute('href', path);
				await expect(link).toHaveText('Understand Metric');
				await expect(link.locator('svg')).toHaveCSS('width', '24px');
				await link.focus();
				await link.press('Enter');
				await expect(page.locator('app-content-modal dialog')).toHaveAccessibleName(title);
				await page.keyboard.press('Escape');
				await expectReservedModalClosed(
					page,
					page.locator('app-content-modal dialog'),
					'/models/1'
				);
				await expect(link).toBeFocused();
			}
			await tiles.first().locator('a').tap();
			await expect(page.locator('app-content-modal dialog')).toHaveAccessibleName(
				'Balanced accuracy'
			);
			await page.keyboard.press('Escape');
			await expectReservedModalClosed(
				page,
				page.locator('app-content-modal dialog'),
				'/models/1'
			);
			await expect(tiles.first().locator('a')).toBeFocused();
			await page.reload();
			await waitForResults(page);
			await expect(host.locator('.terms-disclosure')).toHaveCount(0);
			for (const mode of ['zero', 'missing'] as const) {
				await page.evaluate(async (mode) => {
					const state = window.__appState!.get();
					const db = await new Promise<IDBDatabase>((resolve, reject) => {
						const request = indexedDB.open('samata-db');
						request.onsuccess = () => resolve(request.result);
						request.onerror = () => reject(request.error);
					});
					await new Promise<void>((resolve, reject) => {
						const transaction = db.transaction('model_results', 'readwrite');
						const store = transaction.objectStore('model_results');
						const get = store.get([state.dataset!.id, 1]);
						get.onsuccess = () => {
							const envelope = get.result;
							const calibration = envelope.evaluation.curves.calibration;
							envelope.evaluation.curves.calibration =
								mode === 'zero'
									? {
											...calibration,
											observed: [...calibration.meanPredicted],
											expectedCalibrationError: 0
										}
									: null;
							store.put(envelope);
						};
						transaction.oncomplete = () => resolve();
						transaction.onerror = () => reject(transaction.error);
					});
					db.close();
				}, mode);
				await page.reload();
				await waitForResults(page);
				const tile = section(page, 'calibration').locator('.metric-tile');
				if (mode === 'zero') {
					await expect(tile.locator('.exact-value')).toHaveText('0%');
					await expect(tile.locator('.exact-value')).toHaveAccessibleDescription(
						/Expected calibration error.*0 percent/i
					);
				} else {
					await expect(tile.locator('.metric-tile-value')).toContainText(
						/did not save calibration bins/i
					);
				}
				await expect(tile.locator('a')).toHaveAttribute(
					'href',
					'/help/metrics/expected-calibration-error'
				);
			}
		});
	});

	test.describe('Production pooled scores', () => {
		test.use({ baseURL: DIST_URL });
		test('RF-MODEL-1 / SMR-02: pooled balanced accuracy and fold mean have distinct labels', async ({
			page
		}) => {
			const payload = payloadFor(divergentBinaryCrossValidation());
			expect(payload).toMatchObject({
				strategy: 'cross_validation',
				crossValidation: {
					folds: [{ score: 2 / 3 }, { score: 1 }],
					diagnostics: { precision: 0.875, recall: expect.closeTo(5 / 6, 7) },
					meanScore: expect.closeTo(5 / 6, 12),
					standardDeviation: expect.closeTo(1 / 6, 12)
				}
			});
			await seedTrainedModel(page, 'divergent-binary-cv');
			await waitForResults(page);
			const host = results(page);
			const overview = section(page, 'overview');
			const scores = overview.locator('.results-section-summary');
			await expect(
				scores
					.locator('.metric-tile-label')
					.filter({ hasText: /^Pooled balanced accuracy$/ })
			).toBeVisible();
			const score = scores.locator('.exact-value').first();
			await expect(score).toHaveText('83.3%');
			await expect(score).toHaveAccessibleDescription(
				/Pooled balanced accuracy.*83\.33.*percent/i
			);
			const gap = overview.locator('.notification .exact-value').last();
			await expect(gap).toHaveAccessibleDescription(/25 percentage points/i);
			await sectionToggle(overview).press('Enter');
			const folds = section(page, 'folds');
			const clampNote = folds.locator('app-fold-strip .fold-clamped-note');
			await expect(clampNote).toContainText('extends beyond the score range');
			const clampMean = clampNote.locator('#fold-clamped-mean');
			const clampSpread = clampNote.locator('#fold-clamped-sd');
			await expect(clampMean).toHaveText('75%');
			await expect(clampMean).toHaveAccessibleDescription(
				/Fold mean balanced accuracy.*75 percent/i
			);
			await expect(clampSpread).toHaveText('35.4 pp');
			await expect(clampSpread).toHaveAccessibleDescription(
				/Held-out fold standard deviation.*35\.355339.*percentage points/i
			);
			await sectionToggle(folds).press('Enter');
			const foldMean = folds.getByRole('row', { name: /Fold mean balanced accuracy/i });
			await expect(foldMean.locator('.exact-value')).toHaveText('75%');
			await expect(score).toHaveText('83.3%');
			await expect(host.locator('.terms-disclosure')).toHaveCount(0);
		});
	});

	test.describe('Production limitations', () => {
		test.use({ baseURL: DIST_URL });
		test('RF-MODEL-2: limitations remain available without a terms disclosure', async ({
			page
		}) => {
			await seedTrainedModel(page, 'svc-no-probabilities');
			await waitForResults(page);
			const host = results(page);
			const overview = section(page, 'overview');
			const folds = section(page, 'folds');
			await expect(host.locator('.terms-disclosure')).toHaveCount(0);
			await expect(sectionToggle(overview)).toHaveAttribute('aria-expanded', 'false');
			await expect(sectionToggle(folds)).toHaveAttribute('aria-expanded', 'false');
			await sectionToggle(overview).press('Enter');
			await expect(
				overview.getByRole('table', { name: 'Classification Performance' })
			).toBeVisible();
			await expect(overview).toContainText(/without probability estimates/i);
			await sectionToggle(folds).press('Enter');
			await expect(folds.locator('.results-section-details table').first()).toBeVisible();
			await expect(host.locator('.terms-disclosure')).toHaveCount(0);
			await page.reload();
			await waitForResults(page);
			await expect(host.locator('.terms-disclosure')).toHaveCount(0);
			await expect(sectionToggle(overview)).toHaveAttribute('aria-expanded', 'false');
			await expect(sectionToggle(folds)).toHaveAttribute('aria-expanded', 'false');
		});
	});

	test('SMR-01: View Results opens the numbered route with the six binary sections', async ({
		page
	}) => {
		await seedTrainedModel(page, 'breast-cancer');
		await waitForResults(page);
		await expect(page).toHaveURL('/models/1');
		const host = results(page);
		const sections = host.locator('section.results-section');
		await expect(sections.getByRole('heading', { level: 2 })).toHaveText([
			'Overview',
			'Fold Scores',
			'Class Predictions',
			'Probabilities & Threshold',
			'Calibration',
			'Feature Importance'
		]);
		await expect(sections.locator('.results-section-description')).toHaveCount(6);
		expect(
			(await sections.locator('.results-section-description').allTextContents()).every(
				(description) => description.trim().length > 0
			)
		).toBe(true);
		const headings = page.getByRole('heading', { level: 1 });
		await expect(headings).toHaveCount(1);
		await expect(headings).toHaveText('1 Logistic Regression Results');
		await expect(headings).toBeFocused();
		await expect(
			section(page, 'overview')
				.locator('.metric-tile-label')
				.filter({ hasText: /^Test-split balanced accuracy$/ })
		).toBeVisible();
		await expect(host.locator('.results-section-details')).toHaveCount(0);
	});

	test('SMR-03: independent Details dispose chart elements and preserve Summary and focus', async ({
		page
	}) => {
		await seedTrainedModel(page, 'breast-cancer');
		await waitForResults(page);
		const overview = section(page, 'overview');
		const calibration = section(page, 'calibration');
		const calibrationToggle = sectionToggle(calibration);
		const summary = await overview.locator('.results-section-summary').elementHandle();
		const chart = calibration.locator('app-reliability-diagram');
		await expect(chart).toHaveCount(0);
		await expect(calibrationToggle).toHaveAttribute('aria-expanded', 'false');
		await expect(calibrationToggle).not.toHaveAttribute('aria-controls', /.+/);

		await sectionToggle(overview).press('Enter');
		for (let attempt = 0; attempt < 2; attempt += 1) {
			await calibrationToggle.press('Enter');
			await expect(calibrationToggle).toBeFocused();
			await expect(calibrationToggle).toHaveAttribute('aria-expanded', 'true');
			await expect(calibrationToggle).toHaveAttribute('aria-controls', 'calibration-details');
			await settled(page);
			await expect(chart.locator('svg[role="img"]')).toHaveCount(2);
			const mountedChart = await chart.elementHandle();

			if (attempt === 0) {
				const chartRegion = chart.getByRole('region').first();
				await chartRegion.focus();
				await expect(chartRegion).toBeFocused();
				await calibrationToggle.evaluate((button) => (button as HTMLButtonElement).click());
			} else {
				await calibrationToggle.press('Enter');
			}
			await expect(calibrationToggle).toBeFocused();
			await expect(chart).toHaveCount(0);
			expect(await mountedChart!.evaluate((element) => element.isConnected)).toBe(false);
			await expect(sectionToggle(overview)).toHaveAttribute('aria-expanded', 'true');
			expect(await summary!.evaluate((element) => element.isConnected)).toBe(true);
		}
	});

	test.describe('Production binary matrix', () => {
		test.use({ baseURL: DIST_URL });
		test('RF-MATRIX-1 / SMR-04: categorical binary matrix preserves class order and exact counts', async ({
			page
		}) => {
			await seedTrainedModel(page, 'breast-cancer');
			await waitForResults(page);
			const predictions = section(page, 'predictions');
			const matrix = predictions.locator('.results-section-summary app-confusion-matrix');
			const table = matrix.getByRole('table', { name: /Confusion Matrix.*Test Split/i });
			await expect(table).toBeVisible();
			await expect(matrix.locator('figcaption .swatch')).toHaveText('1');
			await expect(matrix.locator('figcaption .step-model-name')).toHaveText(
				'Logistic Regression'
			);
			await expect(
				table.getByRole('columnheader', { name: /^(Malignant|Benign)$/ })
			).toHaveText(['Malignant', 'Benign']);
			await expect(table.getByRole('rowheader', { name: /^(Malignant|Benign)$/ })).toHaveText(
				['Malignant', 'Benign']
			);
			const cells = table.locator('tbody td');
			await expect(cells.locator('.confusion-label')).toHaveText([
				'Correct prediction',
				'Incorrect prediction',
				'Incorrect prediction',
				'Correct prediction'
			]);
			await expect(cells.locator('.confusion-value')).toHaveText(['39', '4', '3', '68']);
			for (const [actual, predicted, name, count] of [
				[1, 1, 'Correct prediction.*Malignant.*Malignant', 39],
				[1, 0, 'Incorrect prediction.*Malignant.*Benign', 4],
				[0, 1, 'Incorrect prediction.*Benign.*Malignant', 3],
				[0, 0, 'Correct prediction.*Benign.*Benign', 68]
			] as const) {
				const headers = `actual-group actual-${actual} predicted-group predicted-${predicted}`;
				const cell = table.locator(`td[headers="${headers}"]`);
				await expect(
					cell.locator('ui-tooltip .confusion-value')
				).toHaveAccessibleDescription(new RegExp(`${name}.*${count}.*rows`, 'i'));
				expect(
					await cell.evaluate((element) => {
						const ids = element.getAttribute('headers')!.split(/\s+/);
						const table = element.closest('table')!;
						return ids.every((id) => table.querySelector(`th[id="${id}"]`));
					})
				).toBe(true);
				await expect(cell.locator('.confusion-cell.not-confused')).toHaveCount(
					actual === predicted ? 1 : 0
				);
			}
		});

		test('RF-MATRIX-1 and RF-TRAIN-2: Boolean upload retains outcomes and offers preview', async ({
			page
		}) => {
			await seedBooleanUpload(page);
			await waitForResults(page);
			const matrix = section(page, 'predictions').locator('app-confusion-matrix');
			const table = matrix.getByRole('table', { name: /Confusion Matrix.*Test Split/i });
			await expect(
				table.getByRole('columnheader').filter({ hasText: /Positive|Negative/ })
			).toHaveText(['Positive (true)', 'Negative (false)']);
			await expect(
				table.getByRole('rowheader').filter({ hasText: /Positive|Negative/ })
			).toHaveText(['Positive (true)', 'Negative (false)']);
			await expect(table.locator('.confusion-label')).toHaveText([
				'True Positive',
				'False Negative',
				'False Positive',
				'True Negative'
			]);
			await expect(table.locator('.confusion-value')).toHaveText(['39', '4', '3', '68']);
			for (const [actual, predicted, count] of [
				[1, 1, 39],
				[1, 0, 4],
				[0, 1, 3],
				[0, 0, 68]
			] as const) {
				const ids = `actual-group actual-${actual} predicted-group predicted-${predicted}`;
				const cell = table.locator(`td[headers="${ids}"]`);
				await expect(cell.locator('.confusion-value')).toHaveAccessibleDescription(
					new RegExp(`${count}.*rows`, 'i')
				);
				expect(
					await cell.evaluate((element) =>
						element
							.getAttribute('headers')!
							.split(/\s+/)
							.every((id) =>
								element.closest('table')!.querySelector(`th[id="${id}"]`)
							)
					)
				).toBe(true);
			}
			const details = results(page).locator('.training-summary');
			await details.locator('summary').click();
			await expect(details.getByRole('button', { name: 'Datasheet' })).toHaveCount(0);
			await expect(details.getByRole('link', { name: 'Dataset Preview' })).toHaveAttribute(
				'href',
				'/data'
			);
			await expect(details.getByRole('button', { name: 'Model Description' })).toBeVisible();
		});
	});

	test('SMR-04: a seeded multiclass model uses Classee strips and full class metrics in Details', async ({
		page
	}) => {
		await seedTrainedModel(page, 'iris');
		await waitForResults(page);
		const host = results(page);
		await expect(
			host.locator('section.results-section').getByRole('heading', { level: 2 })
		).toHaveText([
			'Overview',
			'Fold Scores',
			'Class Predictions',
			'Calibration',
			'Feature Importance'
		]);
		const predictions = section(page, 'predictions');
		await expect(predictions.locator('app-classee-strips')).toHaveCount(0);
		await sectionToggle(predictions).press('Enter');
		const strips = predictions.locator('app-classee-strips');
		await expect(strips).toBeVisible();
		await expect(strips.locator('.table-region')).toHaveCSS('max-inline-size', '994px');
		await expect(strips.locator('table.table.table-compact')).toBeVisible();
		const metrics = predictions.locator('app-class-metrics-table');
		await expect(metrics.locator('tbody th[scope="row"]')).toHaveText([
			'setosa',
			'versicolor',
			'virginica'
		]);
		await expect(
			metrics.locator('tbody tr').first().locator('.exact-value').first()
		).toHaveAccessibleDescription(/50.*rows/i);
		await sectionToggle(section(page, 'calibration')).press('Enter');
		await expect(
			section(page, 'calibration').locator('app-reliability-diagram svg[role="img"]')
		).toHaveCount(2);
		await expect(host.locator('.results-section details')).toHaveCount(0);
		await expect(host.locator('app-threshold-explorer')).toHaveCount(0);
		await expect(
			host.locator('.terms-disclosure').getByText('Probability threshold', { exact: true })
		).toHaveCount(0);
	});

	test('SMR-05: decision scores and confusion evidence stay available without probabilities', async ({
		page
	}) => {
		await seedTrainedModel(page, 'svc-no-probabilities');
		await waitForResults(page);
		const threshold = section(page, 'threshold');
		await expect(threshold).toContainText(/without probability estimates/i);
		await expect(threshold.locator('svg[role="img"]')).toHaveCount(0);
		const overview = section(page, 'overview');
		await sectionToggle(overview).press('Enter');
		await expect(
			overview.getByRole('row', { name: /^ROC-AUC/ }).locator('.exact-value')
		).toHaveText('97%');
		await expect(
			overview.getByRole('row', { name: /^Average precision/ }).locator('.exact-value')
		).toHaveText('95%');
		await expect(overview.getByRole('row', { name: /^Log loss/ })).toContainText(
			/without probability estimates/i
		);
		await expect(
			section(page, 'predictions').locator('app-confusion-matrix table')
		).toBeVisible();
		const calibration = section(page, 'calibration');
		await sectionToggle(calibration).press('Enter');
		await expect(calibration).toContainText(/unavailable/i);
		await expect(calibration.locator('svg[role="img"]')).toHaveCount(0);
		await expect(results(page).getByRole('slider')).toHaveCount(0);
	});

	test('WML-P4-UI-10: a valid version 1 envelope opens numbered results with the legacy message and Models link', async ({
		page
	}) => {
		await seedTrainedModel(page, 'iris');
		await waitForResults(page);
		await downgradeEnvelope(page);
		await page.reload();
		await expect(
			page.getByRole('heading', { level: 1, name: '1 Logistic Regression Results' })
		).toBeVisible();
		await expect(results(page)).toContainText(
			'This model was trained before detailed results were saved.'
		);
		await expect(results(page).getByRole('link', { name: /Train New Model/ })).toHaveAttribute(
			'href',
			'/models'
		);
		await expect(section(page, 'overview')).toHaveCount(0);
		const details = results(page).locator('.training-summary');
		await details.locator('summary').click();
		await expect(trainingValue(details, 'Training Rows')).toHaveText(/unavailable/i);
		await expect(trainingValue(details, 'Held-out Rows')).toHaveText(/unavailable/i);
		expect((await storedModel(page)).status).toBe('trained');
		expect((await storedModel(page)).metrics).toBeNull();
	});

	for (const strategy of ['breast-cancer', 'iris'] as const) {
		test(`MW-MODEL-2: ${strategy} training details show only counts supplied by the saved run`, async ({
			page
		}) => {
			await seedTrainedModel(page, strategy);
			await waitForResults(page);
			const evaluation = strategy === 'iris' ? irisCrossValidation() : breastCancerOneShot();
			const header = page.locator('#content h1.model-results');
			const swatch = header.locator('.swatch-large');
			await expect(swatch).toHaveText('1');
			const sidebarSwatch = page.locator('app-sidebar a[href="/models/1"] .swatch');
			const headerFill = await swatch.evaluate(
				(element) => getComputedStyle(element).backgroundColor
			);
			await expect(sidebarSwatch).toHaveCSS('background-color', headerFill);
			const details = results(page).locator('details.training-summary');
			const summary = details.locator('summary');
			await expect(details).toHaveJSProperty('open', false);
			await summary.press('Enter');
			await expect(details).toHaveJSProperty('open', true);
			await expect(summary).toBeFocused();
			await expect(details.locator('dl.description-list > dt')).toHaveText([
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
			await expect(trainingValue(details, 'Source Records')).toContainText('150');
			await expect(trainingValue(details, 'Target').locator('strong')).toHaveText('class');
			await expect(trainingValue(details, 'Target').locator('.chiclet')).toHaveText(
				/categorical/i
			);
			await expect(
				trainingValue(details, 'Selected Features').getByText('petal length', {
					exact: true
				})
			).toBeVisible();
			const distribution = details.getByRole('table', { name: 'Target Class Distribution' });
			for (const species of ['setosa', 'versicolor', 'virginica']) {
				const row = distribution.getByRole('row', { name: new RegExp(species, 'i') });
				await expect(row.getByRole('cell').first()).toContainText('50');
				await expect(row.getByRole('cell').last()).toContainText(/33\.\d+%/);
			}
			await expect(distribution.locator('tbody tr')).toHaveCount(3);
			const train = trainingValue(details, 'Training Rows');
			const heldOut = trainingValue(details, 'Held-out Rows');
			if (strategy === 'iris') {
				await expect(trainingValue(details, 'Training Strategy')).toContainText(
					'Cross-Validation'
				);
				const foldRows = train.locator('li');
				await expect(foldRows).toHaveCount(evaluation.partitions.length);
				for (const [index, fold] of evaluation.partitions.entries()) {
					await expect(foldRows.nth(index)).toContainText(`Fold ${fold.index + 1}`);
					await expect(foldRows.nth(index)).toContainText(String(fold.trainSampleCount));
				}
				await expect(train).toContainText('Training folds overlap.');
				await expect(heldOut).toContainText(String(evaluation.pooled.test.sampleCount));
			} else {
				await expect(trainingValue(details, 'Training Strategy')).toContainText('One-Shot');
				await expect(train).toContainText(
					String(evaluation.partitions[0]!.trainSampleCount)
				);
				await expect(heldOut).toContainText(
					String(evaluation.partitions[0]!.testSampleCount)
				);
			}

			await page.evaluate(() => {
				const store = window.__appState!;
				const state = store.get();
				store.set({
					...state,
					models: [
						{
							...state.models[0]!,
							modelLabel: 'A long unbroken ModelNameThatMustWrapAtNarrowWidths'
						}
					]
				});
			});
			await page.setViewportSize({ width: 320, height: 900 });
			await page.evaluate(() => {
				document.documentElement.dir = 'rtl';
			});
			await expect(header).toContainText(
				'A long unbroken ModelNameThatMustWrapAtNarrowWidths Results'
			);
			await expect(distribution).toBeVisible();
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth)
			).toBeLessThanOrEqual(320);
			await page.setViewportSize({ width: 640, height: 900 });
			await page.evaluate(() => {
				document.documentElement.style.zoom = '2';
			});
			const scaledHeading = await header.boundingBox();
			expect(scaledHeading!.x + scaledHeading!.width).toBeLessThanOrEqual(640);
			await page.emulateMedia({ forcedColors: 'active' });
			if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches))
				await expect(swatch).toHaveCSS('outline-style', 'solid');
		});
	}

	test('WML-P4-UI-10: a result missing before startup returns to Training Setup with the configuration intact', async ({
		page
	}) => {
		await seedTrainedModel(page, 'breast-cancer');
		await waitForResults(page);
		const before = await storedModel(page);
		await deleteEnvelope(page);
		await page.reload();
		await expect(page.locator('.train-step[aria-current="step"] h2')).toHaveText(/^\s*4\./);
		const after = await storedModel(page);
		expect(after.status).toBe('draft');
		expect(after.error?.message).toBe('Stored model results were lost');
		expect(after.features).toEqual(before.features);
		expect(after.hyperparameters).toEqual(before.hyperparameters);
		expect(after.completedSteps).toContain('configure-model');
		expect(after.completedSteps).not.toContain('results');
		await expect(results(page)).toHaveCount(0);
	});

	test('WML-P4-UI-10: a result deleted after View Results shows the lost state', async ({
		page
	}) => {
		await seedTrainedModel(page, 'breast-cancer', { acknowledge: false });
		await interceptResultReads(page, { outcome: 'missing', after: 2 });
		await page
			.getByTestId('training-step')
			.getByRole('button', { name: 'View Results' })
			.click();
		await expect(results(page)).toContainText('no longer available in this browser');
		await expect(results(page).getByRole('link', { name: /Train New Model/ })).toBeVisible();
		await expect(section(page, 'overview')).toHaveCount(0);
	});

	test('MW-ROUTE-2: a lost provisional result cannot route to a later numbered rerun', async ({
		page
	}) => {
		await seedTrainedModel(page, 'breast-cancer', { acknowledge: false });
		await expect(page).toHaveURL('/models/new');
		const original = (await storedModel(page)).resultRevision;
		expect(original).toBeTruthy();
		expect((await storedModel(page)).provisionalCompletedRunId).toBe(original);

		await interceptResultReads(page, { outcome: 'missing', after: 0 });
		await page.getByRole('button', { name: 'View Results' }).click();
		const recovery = page.getByTestId('provisional-route');
		await expect(recovery.getByRole('link', { name: 'Back to Models' })).toBeVisible();
		const headings = page.locator('app-model-builder-view').getByRole('heading', { level: 1 });
		await expect(headings).toHaveCount(1);
		await expect(headings).toHaveText('Model 1');
		await expect(headings).toHaveAttribute('tabindex', '-1');
		await expect(page).toHaveURL('/models/new');

		await deleteEnvelope(page);
		await page.reload();
		await expect(recovery.getByRole('link', { name: 'Back to Models' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'View Results' })).toHaveCount(0);

		await recovery.getByRole('link', { name: 'Back to Models' }).click();
		await page.locator('app-models-view').getByRole('link', { name: 'Continue' }).click();
		await expect(page).toHaveURL('/models/1');
		await page.getByRole('button', { name: 'Train Model' }).press('Enter');
		await expect
			.poll(() =>
				page.evaluate(
					() =>
						window.__trainingFixture!.requests.filter(({ kind }) => kind === 'start')
							.length
				)
			)
			.toBe(1);
		await replyWithEvaluation(page, 'breast-cancer');
		await waitForResults(page);
		const rerun = await storedModel(page);
		expect(rerun.resultRevision).not.toBe(original);
		expect(rerun.provisionalCompletedRunId).toBe(original);

		await page.goBack();
		await page.goBack();
		await expect(page).toHaveURL('/models/new');
		await expect(recovery.getByRole('link', { name: 'Back to Models' })).toBeVisible();
		await page.locator('app-sidebar a[href="/help"]').click();
		await page.reload();
		await page.getByRole('button', { name: 'Close', exact: true }).click();
		await expect(page).toHaveURL('/models/new');
		await expect(recovery.getByRole('link', { name: 'Back to Models' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'View Results' })).toHaveCount(0);
	});

	test('WML-P4-UI-10: a read error shows an alert and Retry recovers', async ({ page }) => {
		await seedTrainedModel(page, 'breast-cancer', { acknowledge: false });
		await interceptResultReads(page, { outcome: 'fail', after: 2 });
		await page
			.getByTestId('training-step')
			.getByRole('button', { name: 'View Results' })
			.click();
		const alert = results(page).getByRole('alert');
		await expect(alert).toContainText('could not be read from this browser');
		await results(page).getByRole('button', { name: 'Retry' }).click();
		await expect(section(page, 'overview')).toBeVisible({ timeout: 15_000 });
		await expect(results(page).getByRole('alert')).toHaveCount(0);
	});

	test('SMR-05: the cutoff changes the grouped chart, persists, and leaves saved evidence intact', async ({
		page
	}) => {
		await seedTrainedModel(page, 'breast-cancer');
		await waitForResults(page);
		const threshold = section(page, 'threshold');
		const summary = threshold.locator('.results-section-summary');
		const cutoff = summary.locator('svg[role="img"] text').filter({ hasText: /^Cutoff \d+%$/ });
		const matrixCounts = section(page, 'predictions').locator('.confusion-value');
		await expect(summary.locator('svg[role="img"]')).toHaveCount(1);
		await expect(summary.locator('.chart-legend li')).toHaveText(['Benign', 'Malignant']);
		await expect(cutoff).toHaveText('Cutoff 50%');
		await sectionToggle(threshold).press('Enter');
		await threshold.getByRole('slider', { name: 'Probability threshold' }).fill('70');
		await expect(cutoff).toHaveText('Cutoff 70%');
		await expect(matrixCounts).toHaveText(['39', '4', '3', '68']);
		await expect(
			threshold.locator('.results-section-details table.table.table-compact')
		).toBeVisible();
		await expect(
			threshold.locator('.readout dd .exact-value').first()
		).toHaveAccessibleDescription(/threshold.*70 percent/i);
		await expect
			.poll(async () => (await storedModel(page)).ui.results)
			.toEqual({ thresholdIndex: 70 });
		await page.evaluate(() => {
			const store = window.__appState!;
			const state = store.get();
			const model = state.models[0]!;
			store.set({
				...state,
				models: [
					{
						...model,
						ui: { ...model.ui, results: { ...model.ui.results, moreMetricsOpen: true } }
					}
				]
			});
		});
		await expect
			.poll(async () => (await storedModel(page)).ui.results)
			.toEqual({ thresholdIndex: 70, moreMetricsOpen: true });
		await sectionToggle(section(page, 'overview')).press('Enter');
		await page.reload();
		await waitForResults(page);
		await expect(results(page).locator('.results-section-details')).toHaveCount(0);
		await expect(threshold.getByRole('slider')).toHaveCount(0);
		await expect(cutoff).toHaveText('Cutoff 70%');
		await sectionToggle(threshold).press('Enter');
		await expect(threshold.getByRole('slider', { name: 'Probability threshold' })).toHaveValue(
			'70'
		);
		await expect(threshold.locator('.readout dd .exact-value').first()).toHaveText('70%');
	});

	test('SMR-04 / SMR-05: the matrix row filter keeps canonical columns, metric scope and saved choice', async ({
		page
	}) => {
		await seedTrainedModel(page, 'many-classes');
		await waitForResults(page);
		const matrix = results(page).locator('app-confusion-matrix');
		const filter = matrix.getByLabel('Show true class');
		const predictions = section(page, 'predictions');
		const columns = matrix.locator('th[scope="col"][id^="predicted-"]');
		const actualClasses = matrix.locator('tbody th[scope="row"] > span');
		const classes = Array.from({ length: 25 }, (_, index) => `Class ${index + 1}`);
		await expect(actualClasses).toHaveText(classes.slice(0, 20));
		await expect(columns).toHaveText(classes);
		await sectionToggle(predictions).press('Enter');
		const metrics = predictions.locator('app-class-metrics-table tbody th[scope="row"]');
		await expect(metrics).toHaveText(classes);
		await filter.selectOption({ label: 'Class 25' });
		await expect(matrix.locator('tbody tr')).toHaveCount(1);
		await expect(actualClasses).toHaveText('Class 25');
		await expect(columns).toHaveText(classes);
		await expect(metrics).toHaveText(classes);
		const hit = matrix.locator('tbody td').last();
		await expect(hit.locator('.confusion-value')).toHaveText('100%');
		await expect(hit.locator('.confusion-count')).toHaveAccessibleDescription(/10.*rows/i);
		await expect
			.poll(async () => (await storedModel(page)).ui.results)
			.toEqual({ classFilter: 24 });
		await page.reload();
		await waitForResults(page);
		await expect(predictions.locator('app-classee-strips')).toHaveCount(0);
		await sectionToggle(predictions).press('Enter');
		await settled(page);
		const drawn = await predictions
			.locator('app-classee-strips')
			.evaluate((strips) => strips.shadowRoot!.querySelectorAll('svg rect').length);
		expect(drawn).toBeGreaterThan(0);
		await expect(filter).toHaveValue('24');
		await expect(matrix.locator('tbody tr')).toHaveCount(1);
		await expect(metrics).toHaveText(classes);
	});

	test('WML-P4-UI-11: scroll restoration lands on the same Section 6 block after reload', async ({
		page
	}) => {
		await seedTrainedModel(page, 'breast-cancer');
		await waitForResults(page);
		const explorer = section(page, 'threshold');
		const savedTop = await explorer.evaluate((element) => {
			const top = Math.round(element.getBoundingClientRect().top + window.scrollY);
			window.scrollTo({ top, behavior: 'instant' });
			return Math.round(window.scrollY);
		});
		expect(savedTop).toBeGreaterThan(0);
		await expect
			.poll(() =>
				page.evaluate(() => {
					const raw = localStorage.getItem('samata-ml:scroll');
					const snapshot = raw
						? (JSON.parse(raw) as { snapshots: Record<string, { top: number }> })
								.snapshots['models/1']
						: undefined;
					return snapshot ? Math.round(snapshot.top) : null;
				})
			)
			.toBe(savedTop);
		await page.reload();
		await waitForResults(page);
		await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(savedTop);
	});

	test('RF-MODEL-2: tiles reflow and keep focus at narrow widths and RTL', async ({
		page,
		browserName
	}) => {
		await seedTrainedModel(page, 'many-classes');
		await waitForResults(page);
		await page.setViewportSize({ width: 320, height: 800 });
		const summary = section(page, 'overview').locator('.metric-tile-help-link').first();
		await settled(page);
		await expect(summary).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
		await page.setViewportSize({ width: 640, height: 800 });
		await page.evaluate(() => {
			document.documentElement.dir = 'rtl';
			document.documentElement.style.zoom = '2';
		});
		if (browserName !== 'webkit') await page.emulateMedia({ forcedColors: 'active' });
		await summary.focus();
		await page.keyboard.press(browserName === 'webkit' ? 'Shift+Alt+Tab' : 'Shift+Tab');
		await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
		await expect(summary).toBeFocused();
		const target = await summary.evaluate((element) => ({
			inline: element.clientWidth,
			block: element.clientHeight,
			overflow: element.scrollWidth - element.clientWidth,
			outline: getComputedStyle(element).outlineStyle
		}));
		expect(target.inline).toBeGreaterThanOrEqual(24);
		expect(target.block).toBeGreaterThanOrEqual(24);
		expect(target.overflow).toBeLessThanOrEqual(1);
		expect(target.outline).toBe('solid');
		await expect(summary).toBeVisible();
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			)
		).toBeLessThanOrEqual(1);
	});

	test('WML-P4-UI-12: the threshold is keyboard operable in DOM order', async ({
		page,
		browserName
	}) => {
		test.skip(
			browserName === 'webkit',
			'Playwright WebKit does not move Tab focus onto range inputs; the slider is keyboard-tested after focus in WML-P4-UI-7'
		);
		await seedTrainedModel(page, 'breast-cancer');
		await waitForResults(page);
		const order: string[] = [];
		const active = () =>
			page.evaluate(() => {
				let node: Element | null = document.activeElement;
				while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
				return node
					? `${node.tagName.toLowerCase()}:${(node.getAttribute('aria-label') ?? node.textContent ?? '').trim().slice(0, 40)}`
					: '';
			});
		const threshold = section(page, 'threshold');
		await sectionToggle(threshold).press('Enter');
		for (let step = 0; step < 20; step += 1) {
			order.push(await active());
			if (order.at(-1)!.startsWith('input:')) break;
			await page.keyboard.press('Tab');
		}
		expect(order.at(-1)!.startsWith('input:')).toBe(true);
		expect(order[0]).toMatch(/^button:Hide details for Probabilities/);
		const before = Number(
			await results(page)
				.getByRole('slider')
				.evaluate((input) => (input as HTMLInputElement).value)
		);
		await page.keyboard.press('ArrowRight');
		await expect(results(page).getByRole('slider')).toHaveValue(String(before + 1));
	});

	test('SMR-06: result tables and matrix keyboard navigation work at narrow RTL zoom in forced colours', async ({
		page,
		browserName
	}) => {
		test.skip(browserName === 'webkit', 'WebKit does not emulate forced-colors in Playwright');
		await page.emulateMedia({ forcedColors: 'active' });
		await seedTrainedModel(page, 'breast-cancer');
		await waitForResults(page);
		await page.setViewportSize({ width: 640, height: 900 });
		await page.evaluate(() => {
			document.documentElement.dir = 'rtl';
			document.documentElement.style.zoom = '2';
		});
		const matrix = section(page, 'predictions').locator('app-confusion-matrix');
		const region = matrix.getByRole('region', { name: /Confusion Matrix/i });
		await expect(region).toBeVisible();
		expect(
			await region.evaluate((element) => element.scrollWidth - element.clientWidth)
		).toBeGreaterThan(0);
		await region.focus();
		await expect(region).toBeFocused();
		const matrixValues = matrix.locator('tbody td .confusion-value');
		await matrixValues.first().focus();
		await expect(matrixValues.first()).toHaveAccessibleDescription(
			/Correct prediction.*Malignant.*Malignant.*39.*rows/i
		);
		await page.keyboard.press('ArrowLeft');
		await expect(matrixValues.nth(1)).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(matrixValues.nth(3)).toBeFocused();
		await expect(matrix.locator('.not-confused').last()).toHaveCSS('outline-style', 'solid');
		for (const id of ['overview', 'folds', 'threshold', 'calibration']) {
			const evidence = section(page, id);
			await sectionToggle(evidence).press('Enter');
			const table = evidence.locator('.results-section-details table').first();
			await expect(table).toBeVisible();
			await expect(table.locator('tbody tr').first()).toBeVisible();
		}
		await sectionToggle(section(page, 'predictions')).press('Enter');
		await expect(results(page).locator('app-confusion-flowchart .outcomes li')).toHaveCount(4);
		await expect(results(page).locator('app-confusion-flowchart .icon').first()).toBeVisible();
		await expect(results(page).locator('.results-section details')).toHaveCount(0);
		expect(
			await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			)
		).toBeLessThanOrEqual(1);
	});
});
