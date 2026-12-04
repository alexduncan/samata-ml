import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAdvisoryAxe } from './helpers/advisory-a11y';
import { expectFixturePage, mockContent, mockReservedPages } from './helpers/content-fixtures';
import { expectReservedModalClosed, waitForPersistedAppState } from './helpers/e2e-settlement';
import { dismissWelcomeModal, loadSampleDataset } from './journeys/helpers';
import AxeBuilder from '@axe-core/playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
	AppContentDialog,
	ContentDialogBackDetail,
	ContentDialogCloseDetail
} from '../src/features/shell/app-content-dialog';
import { MOCKUPS_URL } from '../scripts/ports';
import type { PersistedAppState } from '../src/types/state';
import type { HelpEntry } from '../src/types/content';

interface ContentTestWindow extends Window {
	__contentSource: DocumentFragment;
	__contentEvents: { detail: ContentDialogCloseDetail; bubbles: boolean; composed: boolean }[];
}

test.describe('Presentational content dialog', () => {
	let directory: string;
	let bundle: string;
	test.beforeAll(() => {
		directory = mkdtempSync(join(tmpdir(), 'content-dialog-'));
		const output = join(directory, 'dialog.js');
		execFileSync('bun', [
			'build',
			'src/features/shell/app-content-dialog.ts',
			'--target=browser',
			'--outfile',
			output
		]);
		bundle = readFileSync(output, 'utf8');
	});
	test.afterAll(() => {
		if (directory) rmSync(directory, { recursive: true, force: true });
	});
	test.beforeEach(async ({ page }) => {
		await page.setContent(
			`<html lang="en"><head><title>Content dialog acceptance</title><style>${readFileSync('css/root.css', 'utf8')}</style></head><body><main><h1>Content dialog acceptance</h1><button type="button" id="invoker">Open content</button><app-content-dialog></app-content-dialog></main></body></html>`
		);
		await page.addScriptTag({ type: 'module', content: bundle });
		await page.evaluate(async () => {
			await customElements.whenDefined('app-content-dialog');
			const target = window as unknown as ContentTestWindow;
			const element = document.querySelector('app-content-dialog')!;
			const fragment = document.createDocumentFragment();
			const p = document.createElement('p');
			p.textContent = 'Safe content retained.';
			const link = document.createElement('a');
			link.href = '/data';
			link.textContent = 'Load Data';
			fragment.append(p, link);
			target.__contentSource = fragment;
			target.__contentEvents = [];
			element.heading = 'Privacy information';
			element.status = 'ready';
			element.content = fragment;
			element.contentLang = 'en';
			element.contentDir = 'ltr';
			element.addEventListener('app-content-dialog-close', (event) => {
				const intent = event as CustomEvent<ContentDialogCloseDetail>;
				target.__contentEvents.push({
					detail: intent.detail,
					bubbles: intent.bubbles,
					composed: intent.composed
				});
			});
			document.getElementById('invoker')!.addEventListener('click', () => {
				element.open = true;
			});
			await element.updateComplete;
		});
		await page.getByRole('button', { name: 'Open content', exact: true }).focus();
	});

	test('CDLG-AC-1: the native icon closes once with a typed, non-bubbling intent and no loading-update reopening', async ({
		page
	}) => {
		await page.getByRole('button', { name: 'Open content', exact: true }).press('Enter');
		await page.getByRole('button', { name: 'Close', exact: true }).click();
		await expect(page.getByRole('dialog')).not.toBeVisible();
		await expect
			.poll(() =>
				page.evaluate(() => (window as unknown as ContentTestWindow).__contentEvents)
			)
			.toEqual([{ detail: {}, bubbles: false, composed: false }]);
		await page.locator('app-content-dialog').evaluate(async (element: AppContentDialog) => {
			element.heading = 'Updated heading';
			element.status = 'loading';
			await element.updateComplete;
		});
		await expect(page.getByRole('dialog')).not.toBeVisible();
		await expect(page.getByRole('button', { name: 'Open content', exact: true })).toBeFocused();
	});

	test('CDLG-AC-2: native Esc emits one user intent and returns focus', async ({ page }) => {
		await page.getByRole('button', { name: 'Open content', exact: true }).press('Enter');
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog')).not.toBeVisible();
		await expect
			.poll(() =>
				page.evaluate(() => (window as unknown as ContentTestWindow).__contentEvents.length)
			)
			.toBe(1);
		await expect(page.getByRole('button', { name: 'Open content', exact: true })).toBeFocused();
	});

	for (const fallback of [false, true]) {
		test(`DLG-BACKDROP-1/2: ${fallback ? 'legacy fallback' : 'native backdrop'} distinguishes clicks, padding and drags, then emits one close intent`, async ({
			page
		}) => {
			const invoker = page.getByRole('button', { name: 'Open content', exact: true });
			const dialog = page.locator('app-content-dialog dialog.modal');
			if (fallback) {
				expect(
					await dialog.evaluate((element) => {
						element.removeAttribute('closedby');
						return Reflect.deleteProperty(HTMLDialogElement.prototype, 'closedBy');
					})
				).toBe(true);
			}
			await invoker.press('Enter');
			await expect(dialog).toBeVisible();
			const bounds = (await dialog.boundingBox())!;
			const paragraph = (await dialog.locator('.modal-content p').boundingBox())!;
			await page.mouse.click(bounds.x + 5, bounds.y + bounds.height / 2);
			await expect(dialog).toBeVisible();
			await page.mouse.move(paragraph.x + 8, paragraph.y + paragraph.height / 2);
			await page.mouse.down();
			await page.mouse.move(2, 2, { steps: 12 });
			await page.mouse.up();
			await expect(dialog).toBeVisible();

			await page.mouse.move(2, 2);
			await page.mouse.down();
			await page.mouse.move(bounds.x + 5, bounds.y + bounds.height / 2, { steps: 8 });
			await page.mouse.up();
			await expect(dialog).toBeVisible();
			await page.mouse.click(2, 2);
			await expect(dialog).toBeHidden();
			await expect(invoker).toBeFocused();
			await expect
				.poll(() =>
					page.evaluate(
						() => (window as unknown as ContentTestWindow).__contentEvents.length
					)
				)
				.toBe(1);
		});
	}

	test('CDLG-AC-3: h2 names the native dialog and the named icon has decorative SVG, without public-attribute reflection', async ({
		page
	}, testInfo) => {
		await page.getByRole('button', { name: 'Open content', exact: true }).click();
		const dialog = page.getByRole('dialog', { name: 'Privacy information', exact: true });
		await expect(dialog).toHaveClass('modal');
		await expect(dialog.locator(':scope > .modal-content')).toBeVisible();
		await expect(dialog.getByRole('heading', { level: 2 })).toHaveText('Privacy information');
		await expect(dialog.locator('h1')).toHaveCount(0);
		await expect(dialog).not.toHaveAttribute('role');
		await expect(dialog).not.toHaveAttribute('aria-modal');
		await expect(
			dialog.getByRole('button', { name: 'Close', exact: true }).locator('svg')
		).toHaveAttribute('aria-hidden', 'true');
		await expect(page.locator('app-content-dialog')).not.toHaveAttribute('open');
		await runAdvisoryAxe(
			testInfo,
			async () => {
				const { violations } = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
					.analyze();
				return violations;
			},
			{ label: 'CDLG-AC-3' }
		);
	});

	test('UI-PRIM-1 / DLG-STICKY-1: a wrapped RTL title stays pinned without covering forward or reverse keyboard focus', async ({
		page,
		browserName
	}) => {
		const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
		await page.setViewportSize({ width: 320, height: 540 });
		const content = page.locator('app-content-dialog');
		await content.evaluate(async (element: AppContentDialog) => {
			document.documentElement.dir = 'rtl';
			element.heading = 'معلومات مهمة جداً عن مجموعة البيانات ونتائج التحليل';
			element.contentLang = 'ar';
			element.contentDir = 'rtl';
			const fragment = document.createDocumentFragment();
			for (const label of ['الأول', 'الثاني', 'الثالث']) {
				const paragraph = document.createElement('p');
				paragraph.textContent = 'مراجعة النتائج ومعلومات مجموعة البيانات. '.repeat(14);
				const button = document.createElement('button');
				button.type = 'button';
				button.textContent = label;
				fragment.append(paragraph, button);
			}
			element.content = fragment;
			await element.updateComplete;
		});
		await page.getByRole('button', { name: 'Open content', exact: true }).click();
		const dialog = page.locator('app-content-dialog dialog.modal');
		const header = dialog.locator('.modal-header');
		const second = dialog.getByRole('button', { name: 'الثاني', exact: true });
		await expect(dialog).toHaveCSS('padding-block-start', '0px');
		await expect(dialog).toHaveCSS('padding-block-end', '24px');
		await expect(dialog).toHaveCSS('padding-inline-start', '24px');
		await expect(dialog).toHaveCSS('padding-inline-end', '24px');
		await expect(header).toHaveCSS('padding-block-start', '24px');
		await expect(header).toHaveCSS('inset-block-start', '0px');
		await expect(header).toHaveCSS('position', 'sticky');
		await expect(header).toHaveCSS(
			'background-color',
			await dialog.evaluate((element) => getComputedStyle(element).backgroundColor)
		);
		await expect(dialog).not.toHaveAttribute('data-header-unpinned');
		await expect(dialog.getByRole('heading', { level: 2 })).toHaveAttribute('dir', 'rtl');
		const pinnedOffsets = await dialog.evaluate((element) => {
			const title = element.querySelector('.modal-header')!;
			return [150, 300].map((offset) => {
				element.scrollTop = offset;
				return title.getBoundingClientRect().top - element.getBoundingClientRect().top;
			});
		});
		expect(pinnedOffsets[0]).toBeCloseTo(pinnedOffsets[1]!, 0);
		const border = await dialog.evaluate((element) =>
			Number.parseFloat(getComputedStyle(element).borderBlockStartWidth)
		);
		expect(pinnedOffsets[0]).toBeCloseTo(border, 0);

		const expectVisibleFocus = async () => {
			await expect(second).toBeFocused();
			await expect
				.poll(() =>
					dialog.evaluate((element) => {
						const bounds = element.getBoundingClientRect();
						const title = element
							.querySelector('.modal-header')!
							.getBoundingClientRect();
						const active = element.getRootNode() as ShadowRoot;
						const button = active.activeElement!.getBoundingClientRect();
						return {
							scrolled: element.scrollTop > 0,
							clearOfHeader: button.top >= title.bottom,
							withinScrollport: button.bottom <= bounds.bottom
						};
					})
				)
				.toEqual({
					scrolled: true,
					clearOfHeader: true,
					withinScrollport: true
				});
		};
		await dialog.getByRole('button', { name: 'الأول', exact: true }).focus();
		await page.keyboard.press(tab);
		await expectVisibleFocus();
		await dialog.getByRole('button', { name: 'الثالث', exact: true }).focus();
		await page.keyboard.press(`Shift+${tab}`);
		await expectVisibleFocus();

		await page.setViewportSize({ width: 320, height: 240 });
		await content.evaluate(async (element: AppContentDialog) => {
			element.heading = element.heading.repeat(5);
			await element.updateComplete;
		});
		await expect(dialog).toHaveAttribute('data-header-unpinned', '');
		await expect(header).toHaveCSS('position', 'static');
		await expect(header).toHaveCSS('padding-block-start', '24px');
		await expect(dialog).toHaveCSS('scroll-padding-block-start', '0px');
		await dialog.getByRole('button', { name: 'الثالث', exact: true }).focus();
		await expect(dialog.getByRole('button', { name: 'الثالث', exact: true })).toBeInViewport();
		await dialog.getByRole('button', { name: 'Close', exact: true }).focus();
		await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeInViewport();
		await page.keyboard.press('Escape');
		await expect(dialog).not.toHaveAttribute('data-header-unpinned');
		await expect(dialog).toHaveCSS('scroll-padding-block-start', '0px');
	});

	test('CDLG-AC-4: language and direction apply to heading and body only while ready', async ({
		page
	}) => {
		await page.getByRole('button', { name: 'Open content', exact: true }).click();
		const content = page.locator('app-content-dialog');
		await content.evaluate(async (element: AppContentDialog) => {
			element.status = 'loading';
			element.contentLang = 'ar';
			element.contentDir = 'rtl';
			await element.updateComplete;
		});
		for (const selector of ['h2', '.modal-content']) {
			await expect(content.locator(selector)).not.toHaveAttribute('lang');
			await expect(content.locator(selector)).not.toHaveAttribute('dir');
		}
		await expect(content.locator('.modal-content')).toHaveAttribute('aria-busy', 'true');
		await content.evaluate(async (element: AppContentDialog) => {
			element.status = 'ready';
			await element.updateComplete;
		});
		for (const selector of ['h2', '.modal-content']) {
			await expect(content.locator(selector)).toHaveAttribute('lang', 'ar');
			await expect(content.locator(selector)).toHaveAttribute('dir', 'rtl');
		}
		await expect(content.locator('.modal-content')).toHaveAttribute('aria-busy', 'false');
		await content.evaluate(async (element: AppContentDialog) => {
			element.status = 'error';
			await element.updateComplete;
		});
		for (const selector of ['h2', '.modal-content']) {
			await expect(content.locator(selector)).not.toHaveAttribute('lang');
			await expect(content.locator(selector)).not.toHaveAttribute('dir');
		}
	});

	test('CDLG-AC-5: the same source fragment survives unrelated renders and repeated loading-ready transitions', async ({
		page
	}) => {
		await page.getByRole('button', { name: 'Open content', exact: true }).click();
		const content = page.locator('app-content-dialog');
		for (const status of ['ready', 'loading', 'ready', 'loading', 'ready'] as const) {
			await content.evaluate(async (element: AppContentDialog, next) => {
				element.status = next;
				element.heading = 'Privacy information';
				await element.updateComplete;
			}, status);
			expect(
				await page.evaluate(
					() => (window as unknown as ContentTestWindow).__contentSource.childNodes.length
				)
			).toBe(2);
			if (status === 'ready') {
				await expect(content.locator('.modal-content p')).toHaveText(
					'Safe content retained.'
				);
				await expect(content.locator('.modal-content a')).toHaveAttribute('href', '/data');
				expect(
					await content.evaluate(
						(element) =>
							element.shadowRoot!.querySelector('.modal-content p') !==
							(window as unknown as ContentTestWindow).__contentSource.firstChild
					)
				).toBe(true);
			} else await expect(content.locator('.modal-content p')).toHaveCount(0);
		}
	});

	test('CDLG-AC-6: error renders one consumer-labelled alert and preserves supplied control text', async ({
		page
	}) => {
		await page.locator('app-content-dialog').evaluate(async (element: AppContentDialog) => {
			element.labels = {
				...element.labels,
				close: 'Dismiss content',
				loadError: 'The requested page is unavailable.'
			};
			element.status = 'error';
			element.open = true;
			await element.updateComplete;
		});
		await expect(page.getByRole('alert')).toHaveCount(1);
		await expect(page.getByRole('alert')).toHaveText('The requested page is unavailable.');
		await expect(
			page.getByRole('button', { name: 'Dismiss content', exact: true })
		).toBeVisible();
	});

	test('CDLG-AC-7: property-driven close and immediate reopening suppress the queued native close intent', async ({
		page
	}) => {
		await page.getByRole('button', { name: 'Open content', exact: true }).click();
		await page.locator('app-content-dialog').evaluate(async (element: AppContentDialog) => {
			element.open = false;
			await element.updateComplete;
			element.open = true;
			await element.updateComplete;
			await new Promise<void>((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
			);
		});
		await expect(page.getByRole('dialog')).toBeVisible();
		expect(
			await page.evaluate(() => (window as unknown as ContentTestWindow).__contentEvents)
		).toEqual([]);
		await page.locator('app-content-dialog').evaluate(async (element: AppContentDialog) => {
			element.open = false;
			await element.updateComplete;
		});
		await expect(page.getByRole('dialog')).not.toBeVisible();
	});
});

test('CDLG-AC-8: a new reserved route survives the queued close from a Back transition', async ({
	page
}) => {
	await mockReservedPages(page);
	await page.goto('/data');
	await dismissWelcomeModal(page);
	const modal = page.locator('app-content-modal dialog');
	await page.locator('app-sidebar a[href="/about"]').click();
	await expectFixturePage(modal, 'about');
	const original = await modal.elementHandle();
	await page.evaluate(
		() =>
			new Promise<void>((resolve) => {
				window.addEventListener(
					'popstate',
					() => {
						const sidebar = document.querySelector('app-sidebar')!;
						(
							sidebar.shadowRoot!.querySelector(
								'a[href="/privacy"]'
							) as HTMLAnchorElement
						).click();
						resolve();
					},
					{ once: true }
				);
				history.back();
			})
	);
	await expect(page).toHaveURL(/\/privacy$/);
	await expectFixturePage(modal, 'privacy-policy');
	expect(await modal.evaluate((dialog, previous) => dialog === previous, original)).toBe(false);
	await expect(modal.locator('#fixture-about')).toHaveCount(0);
	await modal.getByRole('button', { name: 'Close' }).click();
	await expectReservedModalClosed(page, modal, /\/data$/);
});

test('CDLG-AC-9: direct unlisted Help recovers to the fixture hub in the same dialog', async ({
	page
}) => {
	await mockReservedPages(page);
	const consoleErrors: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(message.text());
	});
	await page.goto('/help/unlisted-topic');
	const modal = page.locator('app-content-modal dialog');
	await expect(modal).toHaveAccessibleName('Help topic not found');
	await expect(modal.getByRole('heading', { name: 'Help topic not found' })).toBeVisible();
	await expect(modal.getByRole('alert')).toHaveCount(0);
	await expect(modal.locator('.modal-content')).not.toHaveAttribute('aria-busy');
	const recovery = modal.getByRole('link', { name: 'Browse all Help topics' });
	await expect(recovery).toHaveAttribute('href', '/help');
	const firstDialog = await modal.elementHandle();
	const overlayLength = await page.evaluate(() => history.length);
	await recovery.click();
	await expect(page).toHaveURL('/help');
	await expectFixturePage(modal, 'help');
	expect(await modal.evaluate((dialog, original) => dialog === original, firstDialog)).toBe(true);
	expect(await page.evaluate(() => history.length)).toBe(overlayLength);
	expect(consoleErrors).toEqual([]);
	await modal.getByRole('button', { name: 'Close' }).click();
	await expectReservedModalClosed(page, modal, '/data');
});

test('CDLG-AC-10: Help links retain the overlay and exact wizard underlay across topics', async ({
	page
}) => {
	await mockReservedPages(page);
	await page.goto('/data');
	await loadSampleDataset(page, 'iris');
	await waitForPersistedAppState(
		page,
		(state) => (state as Partial<PersistedAppState>).dataset?.sampleId === 'iris'
	);
	await page.goto('/target');
	const targetView = page.locator('app-target-view');
	await expect(targetView.getByTestId('target-ready')).toBeVisible();
	const target = targetView.locator('tbody tr:has(th:has-text("class")) button');
	await target.click();
	await expect(target).toHaveText('Current Target');
	await waitForPersistedAppState(page, (state) => state.target === 'class');
	await page.goto('/models');
	await page.locator('app-models-view').getByRole('link', { name: 'Train New Model' }).click();
	await expect(page).toHaveURL('/models/new');
	const builder = page.locator('app-model-builder-view');
	await builder
		.locator('app-model-card[model-id="logistic-regression"]')
		.getByRole('button', { name: 'Select Model' })
		.click();
	const feature = builder.getByRole('checkbox', { name: 'Include sepal length' });
	await feature.uncheck();
	const source = await page.evaluate(() => history.state.entryId);
	const help = page.locator('app-sidebar a[href="/help"]');
	const modal = page.locator('app-content-modal dialog');
	const readEntry = () =>
		page.evaluate(() => ({
			length: history.length,
			entryId: history.state.entryId,
			underlayEntryId: history.state.underlayEntryId,
			underlayPath: history.state.underlayPath,
			modalDocumentId: history.state.modalDocumentId
		}));

	for (const dismissal of ['Close', 'Back'] as const) {
		await help.focus();
		await help.press('Enter');
		await expectFixturePage(modal, 'help');
		const original = await modal.elementHandle();
		const overlayEntry = await readEntry();
		expect(overlayEntry.underlayEntryId).toBe(source);
		expect(overlayEntry.underlayPath).toBe('/models/new');
		const scrollTop = await modal.evaluate((dialog) => {
			const body = dialog.querySelector<HTMLElement>('.modal-content')!;
			dialog.scrollTop = dialog.scrollHeight;
			body.scrollTop = body.scrollHeight;
			return Math.max(dialog.scrollTop, body.scrollTop);
		});
		expect(scrollTop).toBeGreaterThan(0);
		await modal.getByRole('link', { name: 'Open fixture configuration' }).click();
		await expect(page).toHaveURL('/help/configure-model');
		await expectFixturePage(modal, 'configure-model');
		await expect(modal.locator('#fixture-help')).toHaveCount(0);
		await expect(modal.locator('#content-dialog-title')).toBeFocused();
		expect(await modal.evaluate((dialog, first) => dialog === first, original)).toBe(true);
		expect(await readEntry()).toEqual(overlayEntry);
		expect(
			await modal.evaluate((dialog) => [
				dialog.scrollTop,
				dialog.querySelector('.modal-content')!.scrollTop
			])
		).toEqual([0, 0]);
		if (dismissal === 'Close') await modal.getByRole('button', { name: 'Close' }).click();
		else await page.goBack();
		await expectReservedModalClosed(page, modal, '/models/new');
		await expect(feature).not.toBeChecked();
		await expect(help).toBeFocused();
		expect(await page.evaluate(() => history.state.entryId)).toBe(source);
	}
});

test('CDLG-AC-3: loaded content uses the existing draft structure', async ({
	page,
	context
}, testInfo) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await mockReservedPages(page);
	await page.goto('/privacy');
	await expectFixturePage(page.locator('app-content-modal dialog'), 'privacy-policy');
	const reference = await context.newPage();
	await reference.setViewportSize({ width: 1440, height: 900 });
	await reference.goto(`${MOCKUPS_URL}/00-2_content-modal.html?clean=1`);
	await reference.screenshot({ path: testInfo.outputPath('content-draft.png') });
	await page.screenshot({ path: testInfo.outputPath('content-app.png') });
	await reference.close();
});

const navigationTopics = {
	hub: '/help',
	family: '/help/models',
	first: '/help/models/neural-networks',
	second: '/help/models/decision-trees',
	cycle: '/help/cycle'
} as const;
const firstArticleTitle = 'Neural networks and interpreting your classification model results';
const repeatedProse = '<p>Sample text for the Help navigation article and section.</p>'.repeat(22);

function navigationFragment(id: string): string {
	return `/content/en/help/navigation-${id}.html`;
}

async function mockHelpNavigation(page: Page): Promise<void> {
	const paths = navigationTopics;
	const rows = [
		{ key: 'hub', title: 'Help guide', parentPath: null, docType: 'hub' },
		{ key: 'family', title: 'Models', parentPath: paths.hub, docType: 'section' },
		{
			key: 'first',
			title: firstArticleTitle,
			parentPath: paths.family,
			docType: 'model-family'
		},
		{
			key: 'second',
			title: 'Decision trees',
			parentPath: paths.family,
			docType: 'model-family'
		},
		{ key: 'cycle', title: 'Malformed ancestry', parentPath: paths.cycle, docType: 'section' }
	] as const;
	const entries: HelpEntry[] = rows.map(({ key, title, parentPath, docType }, order) => ({
		id: paths[key],
		path: paths[key],
		title,
		parentPath,
		docType,
		order,
		description: 'Help navigation fixture',
		lang: 'en',
		url: `${navigationFragment(key)}?v=0123456789ab`,
		headings: []
	}));
	await mockContent(
		page,
		{ version: 1, locale: 'en', domain: 'help', entries },
		{
			[navigationFragment('hub')]: `
			<p><a href="${paths.first}">Browse neural networks</a></p>
			<p><a href="${paths.first}#section">Jump to neural network section</a></p>
			<p><a href="${paths.second}#section">Jump to decision tree section</a></p>
			<p><a href="/help/no-topic">Open unlisted topic</a></p>
			<h2 id="section">Hub section</h2>`,
			[navigationFragment('family')]: '<p>Browse model families.</p>',
			[navigationFragment('first')]: `
			<p><a href="#section">Jump locally</a></p>
			<p><a href="${paths.first}#section">Jump on this route</a></p>
			<p><a href="${paths.second}">Browse decision trees</a></p>
			${repeatedProse}<h2 id="section">Neural section</h2>${repeatedProse}`,
			[navigationFragment('second')]: '<h2 id="section">Decision tree section</h2>',
			[navigationFragment('cycle')]: '<p>An index cycle cannot become breadcrumbs.</p>'
		}
	);
}

async function expectHeadingBelowHeader(dialog: Locator, heading: Locator): Promise<void> {
	await expect(heading).toBeFocused();
	await expect
		.poll(() =>
			dialog.evaluate((nativeDialog) => {
				const active = (nativeDialog.getRootNode() as ShadowRoot).activeElement!;
				const headingBounds = active.getBoundingClientRect();
				const headerBounds = nativeDialog
					.querySelector('.modal-header')!
					.getBoundingClientRect();
				const dialogBounds = nativeDialog.getBoundingClientRect();
				return (
					nativeDialog.scrollTop > 0 &&
					headingBounds.top >= Math.min(headerBounds.bottom, dialogBounds.bottom) - 1 &&
					headingBounds.bottom <= dialogBounds.bottom
				);
			})
		)
		.toBe(true);
}

test('HNAV-5: breadcrumbs show true ancestry while in-modal Back follows visits', async ({
	page
}) => {
	await mockHelpNavigation(page);
	await page.goto('/data');
	await dismissWelcomeModal(page);
	const help = page.locator('app-sidebar a[href="/help"]');
	const dialog = page.locator('app-content-modal dialog');
	const breadcrumbs = dialog.getByRole('navigation', { name: 'Help breadcrumbs' });
	await help.press('Enter');
	await expect(dialog).toHaveAccessibleName('Help guide');
	await expect(breadcrumbs).toHaveCount(0);
	const historyStart = await page.evaluate(() => [history.length, history.state.entryId]);
	const native = await dialog.elementHandle();

	await dialog.getByRole('link', { name: 'Browse neural networks' }).press('Enter');
	await expect(breadcrumbs.getByRole('listitem')).toHaveText([
		'Help guide',
		'Models',
		firstArticleTitle
	]);
	await expect(breadcrumbs.locator('[aria-current="page"]')).toHaveText(firstArticleTitle);
	await expect(breadcrumbs.getByRole('link')).toHaveCount(2);
	await dialog.getByRole('link', { name: 'Browse decision trees' }).press('Enter');
	await expect(dialog).toHaveAccessibleName('Decision trees');
	await dialog.getByRole('button', { name: `Back to ${firstArticleTitle}` }).press('Enter');
	await expect(dialog.locator('#content-dialog-title')).toBeFocused();
	await expect(dialog).toHaveAccessibleName(firstArticleTitle);
	await breadcrumbs.getByRole('link', { name: 'Models' }).click();
	await expect(dialog).toHaveAccessibleName('Models');
	await dialog.getByRole('button', { name: `Back to ${firstArticleTitle}` }).click();
	await dialog.getByRole('button', { name: 'Back to Help guide' }).click();
	await expect(dialog).toHaveAccessibleName('Help guide');
	await expect(dialog.getByRole('button', { name: /^Back to/ })).toHaveCount(0);
	expect(await dialog.evaluate((current, original) => current === original, native)).toBe(true);
	expect(await page.evaluate(() => [history.length, history.state.entryId])).toEqual(
		historyStart
	);
	await page.goBack();
	await expectReservedModalClosed(page, dialog, '/data');
	await expect(help).toBeFocused();

	await help.press('Enter');
	await dialog.getByRole('link', { name: 'Browse neural networks' }).click();
	await expect(dialog.getByRole('button', { name: 'Back to Help guide' })).toBeVisible();
	await page.reload();
	await expect(dialog).toHaveAccessibleName(firstArticleTitle);
	await expect(breadcrumbs.getByRole('listitem')).toHaveCount(3);
	await expect(dialog.getByRole('button', { name: /^Back to/ })).toHaveCount(0);
	await page.goto(navigationTopics.cycle);
	await expect(dialog).toHaveAccessibleName('Malformed ancestry');
	await expect(breadcrumbs).toHaveCount(0);
});

test('HNAV-6: local, cross-topic, repeated and direct anchor activations focus only the dialog heading', async ({
	page
}) => {
	await mockHelpNavigation(page);
	let firstRequests = 0;
	page.on('request', (request) => {
		if (new URL(request.url()).pathname === navigationFragment('first')) firstRequests++;
	});
	await page.goto('/data');
	await dismissWelcomeModal(page);
	await page.locator('app-sidebar a[href="/help"]').press('Enter');
	const dialog = page.locator('app-content-modal dialog');
	const underlayScroll = await page.evaluate(() => window.scrollY);
	const neuralHeading = dialog.getByRole('heading', { name: 'Neural section' });

	await dialog.getByRole('link', { name: 'Jump to neural network section' }).press('Enter');
	await expect(page).toHaveURL(navigationTopics.first);
	await expectHeadingBelowHeader(dialog, neuralHeading);
	const overlayLength = await page.evaluate(() => history.length);
	await dialog.getByRole('link', { name: 'Jump locally' }).press('Enter');
	await expectHeadingBelowHeader(dialog, neuralHeading);
	await dialog.getByRole('link', { name: 'Jump on this route' }).press('Enter');
	await expectHeadingBelowHeader(dialog, neuralHeading);
	const close = dialog.getByRole('button', { name: 'Close', exact: true });
	await close.focus();
	await page.locator('app-content-dialog').evaluate(async (element: AppContentDialog) => {
		element.labels = { ...element.labels };
		await element.updateComplete;
		await new Promise<void>((resolve) =>
			requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
		);
	});
	await expect(close).toBeFocused();
	expect(firstRequests).toBe(1);
	expect(await page.evaluate(() => [window.scrollY, history.length, location.hash])).toEqual([
		underlayScroll,
		overlayLength,
		''
	]);

	await page.setViewportSize({ width: 320, height: 800 });
	const gate = Promise.withResolvers<void>();
	const intercept = `**${navigationFragment('first')}?*`;
	await page.route(intercept, async (route) => {
		await gate.promise;
		await route.fallback();
	});
	await page.goto('/data');
	await page.goto(`${navigationTopics.first}#section`);
	await expect(dialog).toHaveAccessibleName('Help');
	await dialog.evaluate(() => {
		document.documentElement.dir = 'rtl';
		document.documentElement.style.fontSize = '200%';
	});
	gate.resolve();
	await expect(dialog).toHaveAccessibleName(firstArticleTitle);
	await expectHeadingBelowHeader(dialog, neuralHeading);
	const navFits = await dialog
		.getByRole('navigation', { name: 'Help breadcrumbs' })
		.evaluate((nav) => nav.scrollWidth <= nav.clientWidth);
	expect(navFits).toBe(true);
	await expect(page).toHaveURL(navigationTopics.first);
	await page.unroute(intercept);
	await page.goto('/data');
	await page.goto(`${navigationTopics.first}#missing`);
	await expect(dialog).toHaveAccessibleName(firstArticleTitle);
	await expect(dialog.locator('#content-dialog-title')).toBeFocused();
	await expect(page).toHaveURL(navigationTopics.first);
});

test('HNAV-6: Back cancels a stale heading request and recovers from delivery or missing-topic states', async ({
	page
}) => {
	await mockHelpNavigation(page);
	const gate = Promise.withResolvers<void>();
	const seen = Promise.withResolvers<void>();
	await page.route(`**${navigationFragment('first')}?*`, async (route) => {
		seen.resolve();
		await gate.promise;
		await route.fallback();
	});
	await page.route(`**${navigationFragment('second')}?*`, (route) =>
		route.fulfill({ status: 503 })
	);
	await page.goto('/help');
	const dialog = page.locator('app-content-modal dialog');
	const back = dialog.getByRole('button', { name: 'Back to Help guide' });
	await dialog.getByRole('link', { name: 'Jump to neural network section' }).click();
	await seen.promise;
	await expect(dialog.locator('.modal-content')).toHaveAttribute('aria-busy', 'true');
	await back.click();
	gate.resolve();
	await expect(dialog.getByRole('heading', { name: 'Help guide' })).toBeFocused();
	await expect(dialog.getByRole('heading', { name: 'Hub section' })).not.toBeFocused();
	await dialog.getByRole('link', { name: 'Jump to decision tree section' }).click();
	await expect(dialog.getByRole('alert')).toHaveCount(1);
	await expect(dialog.getByRole('navigation')).toHaveCount(0);
	await back.click();
	await dialog.getByRole('link', { name: 'Open unlisted topic' }).click();
	await expect(dialog).toHaveAccessibleName('Help topic not found');
	await expect(dialog.getByRole('alert')).toHaveCount(0);
	await back.click();
	await expect(dialog.getByRole('heading', { name: 'Help guide' })).toBeFocused();
});

test('HNAV-7: Help navigation uses native semantics and a separate typed Back event', async ({
	page
}) => {
	await mockHelpNavigation(page);
	await page.goto('/help');
	const dialog = page.locator('app-content-modal dialog');
	await dialog.getByRole('link', { name: 'Browse neural networks' }).click();
	await expect(dialog.getByRole('navigation', { name: 'Help breadcrumbs' })).toBeVisible();
	const element = page.locator('app-content-dialog');
	await element.evaluate((component) => {
		component.addEventListener(
			'app-content-dialog-back',
			(event) => {
				const { detail, bubbles, composed } = event as CustomEvent<ContentDialogBackDetail>;
				component.dataset.backIntent = JSON.stringify({ detail, bubbles, composed });
			},
			{ once: true }
		);
	});
	await new AxeBuilder({ page })
		.include('app-content-modal')
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
		.analyze()
		.then((result) => expect(result.violations).toEqual([]));
	await dialog.getByRole('button', { name: 'Back to Help guide' }).press('Enter');
	await expect(element).toHaveAttribute(
		'data-back-intent',
		'{"detail":{},"bubbles":false,"composed":false}'
	);
	await expect(dialog).toHaveAccessibleName('Help guide');
	await dialog.getByRole('button', { name: 'Close' }).press('Enter');
	await expectReservedModalClosed(page, dialog, '/data');
	await page.goto('/privacy');
	await expect(dialog.getByRole('navigation')).toHaveCount(0);
});
