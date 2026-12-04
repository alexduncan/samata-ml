import { expect, test, type Locator, type Page } from '@playwright/test';
import { parityMap, type ParityEntry } from './visual-parity/map';
import {
	createSidebarFixture,
	prepareSidebarFixture,
	prepareSidebarReference,
	setWelcomeParityCopy
} from './visual-parity/fixtures';
import { MOCKUPS_URL } from '../scripts/ports';
import { waitForPublishedPreview } from './helpers/dataset-ready';
import { dismissWelcomeModal, loadSampleDataset } from './journeys/helpers';

async function openSelectFeatures(page: Page): Promise<void> {
	await page.goto('/data');
	await loadSampleDataset(page, 'iris');
	await page.locator('app-sidebar a[href="/target"]').click();
	const target = page.locator('app-target-view');
	await target.getByRole('button', { name: 'Set as Target: class', exact: true }).click();
	await target.locator('header a[href="/models"]').click();
	await page.locator('app-models-view').getByRole('link', { name: 'Train New Model' }).click();
	await expect(page).toHaveURL(/\/models\/new$/);
	await page
		.locator('app-model-builder-view app-model-card[model-id="logistic-regression"]')
		.getByRole('button', { name: 'Select Model' })
		.click();
	await expect(page.locator('app-model-builder-view table.table')).toBeVisible();
}

test('ADV-TABLE-1: the focused Select Features checkbox can scroll to Notes in narrow RTL', async ({
	page,
	browserName
}, testInfo) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await openSelectFeatures(page);
	await page.setViewportSize({ width: 320, height: 540 });
	await page.evaluate(() => (document.documentElement.dir = 'rtl'));
	const builder = page.locator('app-model-builder-view');
	const scrollport = builder.locator('.features-table-container');
	const table = scrollport.getByRole('table', { name: 'Features for Iris Flower Species' });
	const notesHeader = table.getByRole('columnheader', { name: 'Notes', exact: true });
	await expect(notesHeader).toHaveAttribute('scope', 'col');
	await expect(notesHeader).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
	await expect(table.locator('thead')).toHaveCSS('background-color', 'rgb(238, 235, 233)');
	const checkboxName = { name: 'Include petal width', exact: true };
	const checkbox = table.getByRole('checkbox', checkboxName);
	await expect(checkbox).toBeEnabled();
	const targetRow = table.getByRole('row').filter({
		has: page.getByRole('rowheader', { name: 'class', exact: true })
	});
	const notes = targetRow.getByRole('cell', { name: 'Target variable', exact: true });
	await expect(scrollport).toHaveCSS('direction', 'rtl');
	const { clientWidth, scrollWidth } = await scrollport.evaluate((node) => ({
		clientWidth: node.clientWidth,
		scrollWidth: node.scrollWidth
	}));
	expect(scrollWidth, 'the Select Features table overflows its local wrapper').toBeGreaterThan(
		clientWidth
	);
	const visible = (await scrollport.boundingBox())!;
	const before = (await notes.boundingBox())!;
	expect(before.x + before.width).toBeLessThanOrEqual(visible.x);
	const heading = builder.locator('#step-2-title');
	await heading.focus();
	await expect(heading).toBeFocused();
	const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
	for (let attempt = 0; attempt < 20; attempt++) {
		await page.keyboard.press(tab);
		if (await checkbox.evaluate((node) => node.matches(':focus'))) break;
	}
	await expect(checkbox).toBeFocused();
	const readOffset = () => scrollport.evaluate((node) => node.scrollLeft);
	const offset = await readOffset();
	const beforeArrows = (await notes.boundingBox())!;
	await expect
		.poll(async () => {
			await page.keyboard.press('ArrowLeft');
			const after = (await notes.boundingBox())!;
			return (
				(await readOffset()) !== offset &&
				after.x > beforeArrows.x &&
				after.x < visible.x + visible.width &&
				after.x + after.width > visible.x
			);
		})
		.toBe(true);
	await expect(checkbox).toBeFocused();
	expect(
		await page.locator('html').evaluate((node) => node.scrollWidth - node.clientWidth)
	).toBeLessThanOrEqual(1);
	await testInfo.attach('select-features-horizontal-bounds.json', {
		body: JSON.stringify(
			{
				visible,
				before,
				beforeArrows,
				after: await notes.boundingBox(),
				offset,
				finalOffset: await readOffset()
			},
			null,
			2
		),
		contentType: 'application/json'
	});
});

async function setWelcomeComparisonCopy(mockupPage: Page, appPage: Page): Promise<void> {
	await Promise.all([
		setWelcomeParityCopy(
			mockupPage.locator('dialog.modal > h2'),
			mockupPage.locator('dialog.modal > .body')
		),
		setWelcomeParityCopy(
			appPage.locator('app-welcome-modal p.lead'),
			appPage.locator('app-welcome-modal .body')
		)
	]);
}

test.describe('Visual Parity Suite (Chromium 1440x900)', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test.beforeEach(async ({ browserName }) => {
		test.skip(browserName !== 'chromium', 'Visual parity is asserted on Chromium only');
	});

	test('PARITY-contract: mapped surfaces have no drift exemptions', () => {
		expect(parityMap.filter((entry) => entry.knownDrift)).toEqual([]);
	});

	test('PWA-E2E-4: offline guidance preserves the established notification appearance and reflows', async ({
		page
	}) => {
		await page.goto('/data');
		await dismissWelcomeModal(page);
		const card = page.locator('app-dataset-card[dataset-id="palmer-penguins"]');
		await card.getByRole('button', { name: 'Datasheet', exact: true }).click();
		const note = page.locator('app-datasheet-dialog dialog').getByRole('note');
		await expect(note).toBeVisible();
		const appearance = () =>
			note.evaluate((element) => {
				const style = getComputedStyle(element);
				return {
					color: style.color,
					backgroundColor: style.backgroundColor,
					borderColor: style.borderBlockStartColor,
					borderWidth: style.borderBlockStartWidth,
					fontSize: style.fontSize,
					fontWeight: style.fontWeight,
					padding: style.paddingInlineStart
				};
			});
		const onlineStyles = await appearance();
		await page.evaluate(() => {
			Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
			window.dispatchEvent(new Event('offline'));
		});
		await expect(note).toContainText('You appear to be offline.');
		expect(await appearance()).toEqual(onlineStyles);

		await page.setViewportSize({ width: 320, height: 800 });
		await page.evaluate(() => (document.documentElement.dir = 'rtl'));
		await expect(note).toBeVisible();
		expect(await appearance()).toEqual(onlineStyles);
		expect(
			await note.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)
		).toBe(true);
	});

	test('PARITY-welcome-copy: editing nested body copy preserves measured dimensions', async ({
		page,
		context
	}) => {
		const mockupPage = await context.newPage();
		await mockupPage.goto(`${MOCKUPS_URL}/00_first-load.html?clean=1`);
		await page.goto('/data');
		const appDialog = page.locator('app-welcome-modal dialog');
		const mockupDialog = mockupPage.locator('dialog.modal');
		const nestedCopy = appDialog.locator('.body > p:last-child a');
		const mockupNestedCopy = mockupDialog.locator('.body > p:last-child a');
		const measure = () =>
			Promise.all(
				[appDialog, mockupDialog].map((dialog) =>
					dialog.evaluate((element) => {
						const { width, height } = getComputedStyle(element);
						return { width, height };
					})
				)
			);

		await setWelcomeComparisonCopy(mockupPage, page);
		const before = await measure();
		for (const copy of [nestedCopy, mockupNestedCopy]) {
			await copy.evaluate((element) => {
				element.firstChild!.textContent = 'Edited copy adds enough words to wrap. '.repeat(
					40
				);
			});
		}
		const withEditedCopy = await measure();
		expect(withEditedCopy[0]!.height).not.toBe(before[0]!.height);
		expect(withEditedCopy[1]!.height).not.toBe(before[1]!.height);
		await setWelcomeComparisonCopy(mockupPage, page);
		await expect(nestedCopy).toBeVisible();
		expect(await measure()).toEqual(before);

		await appDialog.evaluate((element) => {
			element.style.width = '500px';
		});
		await setWelcomeComparisonCopy(mockupPage, page);
		const withStyleChange = await measure();
		expect(withStyleChange[0]!.width).not.toBe(before[0]!.width);
		expect(withStyleChange[1]).toEqual(before[1]);
		await mockupPage.close();
	});

	for (const entry of parityMap) {
		test(`PARITY-${entry.id}`, async ({ page, context }, testInfo) => {
			if (entry.knownDrift) {
				test.fail(
					true,
					`Expected failure due to known drift tracked in '${entry.knownDrift}'`
				);
			}

			// Open the unmodified mockup document on the review server.
			const mockupPage = await context.newPage();
			await mockupPage.goto(`${MOCKUPS_URL}/${encodeURIComponent(entry.mockupPage)}?clean=1`);
			if (entry.fixture)
				await prepareSidebarReference(mockupPage, entry.fixture, MOCKUPS_URL);
			if (entry.id === 'step-links')
				await expect(mockupPage).toHaveURL(`${MOCKUPS_URL}/${entry.mockupPage}?clean=1`);
			const mockupEl = mockupPage.locator(entry.mockupSelector).first();
			await mockupEl.waitFor({ state: 'attached', timeout: 5000 });

			// Open app route on app server (this checkout's app URL) with fresh state
			await page.goto(entry.appRoute);
			if (entry.fixture) await prepareSidebarFixture(page, entry.fixture);
			if (entry.id.startsWith('preview-')) {
				const getStartedBtn = page.locator('app-welcome-modal button.btn-primary');
				try {
					await getStartedBtn.waitFor({ state: 'visible', timeout: 2000 });
					await getStartedBtn.click();
				} catch {
					// Already dismissed
				}
				const irisCard = page.locator('app-dataset-card[dataset-id="iris"]');
				await irisCard.waitFor({ state: 'visible', timeout: 5000 });
				await irisCard.locator('button.btn-primary').click();
				await waitForPublishedPreview(page);
				if (entry.id.includes('aside')) {
					await page.locator('app-dataset-preview .header-btn').first().click();
					await page
						.locator('app-column-details aside.overlay')
						.waitFor({ state: 'attached', timeout: 5000 });
				}
			}
			if (entry.id.startsWith('vtable-')) {
				const getStartedBtn = page.locator('app-welcome-modal button.btn-primary');
				try {
					await getStartedBtn.waitFor({ state: 'visible', timeout: 2000 });
					await getStartedBtn.click();
				} catch {
					// Already dismissed
				}
				// An upload with a date and a text column, so unsupported columns are present.
				const rows = Array.from({ length: 40 }, (_, index) =>
					[
						index,
						index % 2 ? 'yes' : 'no',
						`2024-01-${String((index % 27) + 1).padStart(2, '0')}`,
						`note ${index}`,
						['basic', 'plus', 'pro'][index % 3]
					].join(',')
				);
				await page.getByRole('button', { name: 'Upload Dataset', exact: true }).click();
				await page.locator('app-upload-dataset-dialog input[type=file]').setInputFiles({
					name: 'parity.csv',
					mimeType: 'text/csv',
					buffer: Buffer.from(['age,member,joined,notes,plan', ...rows].join('\n'))
				});
				await waitForPublishedPreview(page);
				// The upload click left the pointer over the header action: take it off the page.
				await page.mouse.move(0, 0);
			}
			if (entry.id.startsWith('target-')) {
				await page.goto('/data');
				const getStartedBtn = page.locator('app-welcome-modal button.btn-primary');
				try {
					await getStartedBtn.waitFor({ state: 'visible', timeout: 2000 });
					await getStartedBtn.click();
				} catch {
					// Already dismissed
				}
				const irisCard = page.locator('app-dataset-card[dataset-id="iris"]');
				await irisCard.waitFor({ state: 'visible', timeout: 5000 });
				await irisCard.locator('button.btn-primary').click();
				await waitForPublishedPreview(page);
				await page.goto('/target');
				await page
					.locator('app-target-view [data-testid="target-ready"]')
					.waitFor({ state: 'visible', timeout: 5000 });
				if (entry.id.includes('alert')) {
					await page.evaluate(() => {
						const s = window.__appState!.get();
						window.__appState!.set({
							...s,
							models: [
								{
									num: 1,
									createdAt: Date.now(),
									status: 'draft',
									completedSteps: [],
									modelId: null,
									features: ['sepal width'],
									modelOptions: {},
									hyperparameters: { mode: 'manual', values: {} },
									multiclass: null,
									trainingSetup: null,
									progress: null,
									resultRevision: null,
									error: null,
									timings: null,
									durationMs: null,
									metrics: null,
									ui: {}
								}
							]
						});
					});
					await page
						.locator('app-target-view .notification.notification-alert')
						.first()
						.waitFor({ state: 'visible', timeout: 5000 });
				}
			}
			if (entry.id.startsWith('models-')) {
				if (entry.id.startsWith('models-disabled-')) {
					await page.goto('/models');
					await page
						.locator('app-models-view .notification.notification-alert')
						.waitFor({ state: 'attached', timeout: 5000 });
				} else if (entry.mockupPage === '03-2_train-models-1-choose-model.html') {
					await page.goto('/data');
					const getStartedBtn = page.locator('app-welcome-modal button.btn-primary');
					try {
						await getStartedBtn.waitFor({ state: 'visible', timeout: 2000 });
						await getStartedBtn.click();
					} catch {}
					const irisCard = page.locator('app-dataset-card[dataset-id="iris"]');
					await irisCard.waitFor({ state: 'visible', timeout: 5000 });
					await irisCard.locator('button.btn-primary').click();
					await waitForPublishedPreview(page);
					await page.goto('/target');
					await page
						.locator('app-target-view [data-testid="target-ready"]')
						.waitFor({ state: 'visible', timeout: 5000 });
					await page.locator('tbody tr:has(th:has-text("class")) button').click();
					await page.locator('app-target-view header a[href="/models"]').click();
					await page
						.locator('app-models-view')
						.getByRole('link', { name: 'Train New Model' })
						.click();
					await expect(page).toHaveURL(/\/models\/new$/);
					await page
						.locator(
							'app-model-builder-view app-model-card[model-id="logistic-regression"]'
						)
						.waitFor({ state: 'attached', timeout: 5000 });
				} else if (entry.mockupPage === '03-3_train-models-2-select-features.html') {
					await openSelectFeatures(page);
				}
			}
			const appEl = page.locator(entry.appSelector).first();
			await appEl.waitFor({ state: 'attached', timeout: 5000 });
			if (entry.id === 'modal-dialog') {
				const body = appEl.locator('.body');
				await expect(mockupEl.locator(':scope > .body')).toHaveText(await body.innerText());
				await expect(appEl).toHaveCSS('padding-block-start', '0px');
			}

			// Capture and attach full-page screenshots for both
			const mockupScreenshot = await mockupPage.screenshot({ fullPage: true });
			await testInfo.attach(`mockup-${entry.id}.png`, {
				body: mockupScreenshot,
				contentType: 'image/png'
			});

			const appScreenshot = await page.screenshot({ fullPage: true });
			await testInfo.attach(`app-${entry.id}.png`, {
				body: appScreenshot,
				contentType: 'image/png'
			});

			// Read computed styles for both
			const mockupStyles = await mockupEl.evaluate((el, properties) => {
				const computed = window.getComputedStyle(el);
				const result: Record<string, string> = {};
				for (const prop of properties) {
					result[prop] = computed.getPropertyValue(prop);
				}
				return result;
			}, entry.properties);

			const appStyles = await appEl.evaluate((el, properties) => {
				const computed = window.getComputedStyle(el);
				const result: Record<string, string> = {};
				for (const prop of properties) {
					result[prop] = computed.getPropertyValue(prop);
				}
				return result;
			}, entry.properties);

			if (entry.geometry) {
				const appBox = await appEl.boundingBox();
				const referenceBox = await mockupEl.boundingBox();
				const appOrigin = await page.locator(entry.geometry.appOrigin).boundingBox();
				const referenceOrigin = await mockupPage
					.locator(entry.geometry.mockupOrigin)
					.boundingBox();
				expect(appBox).not.toBeNull();
				expect(referenceBox).not.toBeNull();
				expect(appOrigin).not.toBeNull();
				expect(referenceOrigin).not.toBeNull();
				for (const axis of entry.geometry.axes) {
					const actual =
						appBox![axis] - (axis === 'x' || axis === 'y' ? appOrigin![axis] : 0);
					const expected =
						referenceBox![axis] -
						(axis === 'x' || axis === 'y' ? referenceOrigin![axis] : 0);
					expect(
						Math.abs(actual - expected),
						`${entry.id} relative ${axis}`
					).toBeLessThanOrEqual(1);
				}
			}
			await mockupPage.close();

			// Compare properties
			for (const prop of entry.properties) {
				const actual = appStyles[prop];
				let expected = mockupStyles[prop];

				if (entry.deviations && entry.deviations[prop]) {
					expected = entry.deviations[prop].value;
				}

				expect(
					actual,
					`Property '${prop}' mismatch on ${entry.id}:\n  mockup value: '${expected}'\n  app value:    '${actual}'`
				).toBe(expected);
			}
		});
	}

	test('SIDE-AC-10: paired empty and populated sidebar reference review', async ({
		context
	}, testInfo) => {
		for (const fixture of ['empty', 'models'] as const) {
			const page = await context.newPage();
			await prepareSidebarFixture(page, fixture);
			if (fixture === 'models')
				await expect(page.locator('app-sidebar a[href="/target"] .step-value')).toHaveText(
					'Penguin Species species'
				);
			const reference = await context.newPage();
			await prepareSidebarReference(reference, fixture, MOCKUPS_URL);
			const measureRows = (rows: Locator) =>
				rows.evaluateAll((elements) => {
					const box = (element: Element) => {
						const { x, y, width, height } = element.getBoundingClientRect();
						return { x, y, width, height };
					};
					return elements.map((row) => ({
						row: box(row),
						link: box(row.querySelector(':scope > .step-link')!)
					}));
				});
			const [appRows, referenceRows] = await Promise.all([
				measureRows(page.locator('app-sidebar .steps > .step')),
				measureRows(reference.locator('.sidebar .steps > .step'))
			]);
			await testInfo.attach(`sidebar-${fixture}-boxes.json`, {
				body: JSON.stringify({ app: appRows, reference: referenceRows }, null, 2),
				contentType: 'application/json'
			});
			for (const rows of [appRows, referenceRows]) {
				const plainRows = fixture === 'empty' ? rows : rows.slice(-1);
				expect(plainRows.map(({ link }) => link.height)).toEqual(
					fixture === 'empty' ? [48, 48, 48, 48] : [48]
				);
				expect(plainRows.map(({ row }) => row.height)).toEqual(
					fixture === 'empty' ? [50, 50, 50, 50] : [50]
				);
			}
			await reference.screenshot({
				path: testInfo.outputPath(`sidebar-${fixture}-reference.png`)
			});
			await page.screenshot({ path: testInfo.outputPath(`sidebar-${fixture}-app.png`) });
			await expect
				.soft(page.locator('app-sidebar'))
				.toHaveScreenshot(`sidebar-${fixture}.png`, {
					animations: 'disabled',
					caret: 'hide',
					maxDiffPixels: 0
				});
			await reference.close();
			await page.close();
		}
	});

	test('DOT-AC-7: a separately cued reduced-motion fixture matches the model-row dot slot', async ({
		page,
		context
	}, testInfo) => {
		await prepareSidebarFixture(page, 'dataset');
		await page.evaluate(
			(state) => window.__appState!.set(state),
			createSidebarFixture('target')
		);
		const link = page.locator('app-sidebar a.step-train-new[href="/models/new"]');
		const dot = link.locator('.dot');
		await expect(dot).toBeVisible();
		await expect(page.locator('body > .workflow-dot-burst')).toHaveCount(0);
		const reference = await context.newPage();
		await reference.emulateMedia({ reducedMotion: 'reduce' });
		await reference.goto(`${MOCKUPS_URL}/02-2_target-set.html?clean=1`);
		const referenceLink = reference.locator('.sidebar .step-model-link');
		const linkStyles = (anchor: Element) => {
			const {
				border,
				backgroundColor,
				paddingBlockStart,
				paddingBlockEnd,
				paddingInlineStart
			} = getComputedStyle(anchor);
			return {
				border,
				backgroundColor,
				paddingBlockStart,
				paddingBlockEnd,
				paddingInlineStart
			};
		};
		expect(await link.evaluate(linkStyles)).toEqual(await referenceLink.evaluate(linkStyles));
		await expect(referenceLink).toHaveCSS('padding-inline-end', '8px');
		await expect(link).toHaveCSS('padding-inline-end', '32px');
		const referenceDot = reference.locator('.sidebar .step-model-link .dot');
		const { width, height, right, radius } = await referenceDot.evaluate((element) => {
			const style = getComputedStyle(element);
			return {
				width: style.width,
				height: style.height,
				right: style.right,
				radius: style.borderRadius
			};
		});
		await expect(dot).toHaveCSS('width', width);
		await expect(dot).toHaveCSS('height', height);
		await expect(dot).toHaveCSS('inset-inline-end', right);
		await expect(dot).toHaveCSS('border-radius', radius);
		const linkBox = (await link.boundingBox())!;
		const dotBox = (await dot.boundingBox())!;
		expect(dotBox.y + dotBox.height / 2).toBeCloseTo(linkBox.y + linkBox.height / 2);
		await page.locator('app-sidebar').screenshot({
			path: testInfo.outputPath('sidebar-cued-app.png'),
			animations: 'disabled',
			caret: 'hide'
		});
		await reference.locator('.sidebar').screenshot({
			path: testInfo.outputPath('sidebar-cued-reference.png'),
			animations: 'disabled',
			caret: 'hide'
		});
		await reference.close();
	});

	test('SIDE-AC-11: a temporary workflow gap fails the blocking geometry assertion and restoration passes', async ({
		page,
		context
	}) => {
		await prepareSidebarFixture(page, 'empty');
		const reference = await context.newPage();
		await prepareSidebarReference(reference, 'empty', MOCKUPS_URL);
		const referenceBox = await reference.locator('.sidebar .steps').boundingBox();
		const assertHeight = async () => {
			const actual = await page.locator('app-sidebar .steps').boundingBox();
			expect(
				Math.abs(actual!.height - referenceBox!.height),
				'joined workflow height'
			).toBeLessThanOrEqual(1);
		};
		await assertHeight();
		await page.locator('app-sidebar').evaluate((host) => {
			const sheet = new CSSStyleSheet();
			sheet.replaceSync('.steps { display: flex; flex-direction: column; gap: 4px; }');
			host.shadowRoot!.adoptedStyleSheets = [...host.shadowRoot!.adoptedStyleSheets, sheet];
		});
		try {
			await expect(assertHeight()).rejects.toThrow('joined workflow height');
		} finally {
			await page.locator('app-sidebar').evaluate((host) => {
				host.shadowRoot!.adoptedStyleSheets = host.shadowRoot!.adoptedStyleSheets.slice(
					0,
					-1
				);
			});
		}
		await assertHeight();
		await reference.close();
	});

	test('SIDE-AC-10: hover matches the reference and focus remains inset in both directions', async ({
		page,
		context
	}) => {
		await prepareSidebarFixture(page, 'empty');
		const reference = await context.newPage();
		await prepareSidebarReference(reference, 'empty', MOCKUPS_URL);
		const actual = page.locator('app-sidebar .step:nth-child(2) .step-link');
		const expected = reference.locator('.sidebar .step:nth-child(2) .step-link');
		await actual.hover();
		await expected.hover();
		for (const property of ['color', 'background-color', 'border-top-color']) {
			await expect(actual).toHaveCSS(
				property,
				await expected.evaluate(
					(el, prop) => getComputedStyle(el).getPropertyValue(prop),
					property
				)
			);
		}
		for (const direction of ['ltr', 'rtl']) {
			await page.evaluate((dir) => (document.documentElement.dir = dir), direction);
			await actual.focus();
			await page.keyboard.press('Tab');
			await page.keyboard.press('Shift+Tab');
			await expect(actual).toHaveCSS('outline-width', '2px');
			await expect(actual).toHaveCSS('outline-offset', '-2px');
		}
		await reference.close();
	});
});
