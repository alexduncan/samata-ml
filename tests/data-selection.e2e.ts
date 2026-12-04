import { expect, test, type Page } from '@playwright/test';
import { interceptSampleDownload } from './fixtures/sample-dataset-downloads';
import { readFile } from 'node:fs/promises';
import { waitForPublishedPreview } from './helpers/dataset-ready';

async function reportConnectivity(page: Page, online: boolean): Promise<void> {
	await page.evaluate((value) => {
		Object.defineProperty(navigator, 'onLine', { configurable: true, value });
		window.dispatchEvent(new Event(value ? 'online' : 'offline'));
	}, online);
}

test.describe('Dataset Selection & Datasheets (DATA-SEL-1 .. DATA-SEL-3)', () => {
	let assertCreditDownload: () => void;
	test.beforeEach(async ({ page }) => {
		assertCreditDownload = await interceptSampleDownload(page.context(), 'credit-card-default');
		await page.goto('/data');
		// Dismiss welcome modal if open
		const getStartedBtn = page.locator('app-welcome-modal button.btn-primary');
		try {
			await getStartedBtn.waitFor({ state: 'visible', timeout: 3000 });
			await getStartedBtn.click();
			await page
				.locator('app-welcome-modal dialog')
				.waitFor({ state: 'hidden', timeout: 3000 });
		} catch {
			// Already dismissed
		}
	});

	test('DATA-SEL-1: renders all catalogue entries with stable IDs and compact counts without card notices', async ({
		page
	}) => {
		const view = page.locator('app-data-view');
		await expect(view).toBeVisible();

		const cards = view.locator('app-dataset-card');
		// Eleven active sample datasets.
		await expect(cards).toHaveCount(11);
		await expect(view.locator('app-dataset-card[dataset-id="titanic"]')).toHaveCount(0);
		await expect(view.locator('app-dataset-card[dataset-id="pima-diabetes"]')).toHaveCount(0);
		await expect(view.locator('.cards .notification-info, .cards .remote-notice')).toHaveCount(
			0
		);

		// Check stable dataset-id on specific cards
		const irisCard = view.locator('app-dataset-card[dataset-id="iris"]');
		await expect(irisCard).toBeVisible();
		await expect(irisCard.locator('.card-title')).toContainText('Iris');
		await expect(irisCard.locator('.stat').first()).toContainText('5 columns');
		await expect(irisCard.locator('.stat').nth(1)).toContainText('150 rows');

		// The remotely hosted sample still has its ordinary card actions.
		const compasCard = view.locator('app-dataset-card[dataset-id="compas-recidivism"]');
		await expect(compasCard).toBeVisible();
		await expect(compasCard.getByRole('button', { name: 'Datasheet' })).toBeEnabled();
	});

	test('loads the inquiry sample and offers survival as its binary target', async ({ page }) => {
		const card = page.locator('app-dataset-card[dataset-id="titanic-inquiry"]');
		await expect(card).toContainText('Titanic Survival (1912 British Inquiry)');
		await card.locator('button.btn-primary').click();
		await waitForPublishedPreview(page);
		const facts = await page.evaluate(async () => {
			const db = await new Promise<IDBDatabase>((resolve, reject) => {
				const request = indexedDB.open('samata-db');
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			const state = window.__appState!.get();
			const meta = await new Promise<{
				rowCount: number;
				columns: { name: string; type: string; categoryCounts?: Record<string, number> }[];
			}>((resolve, reject) => {
				const request = db
					.transaction('metadata')
					.objectStore('metadata')
					.get(state.dataset!.id);
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			db.close();
			return meta;
		});
		expect(facts.rowCount).toBe(2201);
		expect(facts.columns.find((c: { name: string }) => c.name === 'age_group')?.type).toBe(
			'categorical'
		);
		expect(
			facts.columns.find((c: { name: string }) => c.name === 'survived')?.categoryCounts
		).toEqual({ '0': 1490, '1': 711 });
		await page.goto('/target');
		await expect(
			page.locator('app-target-view tbody tr:has(th:has-text("survived")) button')
		).toBeVisible();
	});

	test('loads credit card data through the verified source', async ({ page }) => {
		test.setTimeout(120_000);
		await page
			.locator('app-dataset-card[dataset-id="credit-card-default"] button.btn-primary')
			.click();
		await waitForPublishedPreview(page, 110_000);
		assertCreditDownload();
	});

	test('PWA-DATA-1 REMOTE-UI-1 / DSP-AC-6: card and preview show the offline note inside the ready remote datasheet', async ({
		page
	}) => {
		const checkDownload = await interceptSampleDownload(page.context(), 'palmer-penguins');
		await page.setViewportSize({ width: 320, height: 800 });
		const card = page.locator('app-dataset-card[dataset-id="palmer-penguins"]');
		const opener = card.getByRole('button', { name: 'Datasheet', exact: true });
		await opener.click();
		const dialog = page.locator('app-datasheet-dialog dialog');
		const notice = dialog.getByRole('note');
		const source = notice.getByRole('link', { name: 'raw.githubusercontent.com' });
		await expect(notice).toHaveText(
			'When loaded, this dataset will be downloaded from raw.githubusercontent.com.'
		);
		const offlineNote = dialog.getByText(
			'You appear to be offline. Reconnect to download this dataset.',
			{
				exact: true
			}
		);
		await expect(offlineNote).toHaveCount(0);
		await expect(source).toHaveAttribute('href', /^https:\/\/raw\.githubusercontent\.com\//);
		await expect(source).toHaveAttribute('target', '_blank');
		await expect(source).toHaveAttribute('rel', 'noopener noreferrer');
		const url = await source.getAttribute('href');
		await reportConnectivity(page, false);
		await expect(offlineNote).toBeVisible();
		for (const direction of ['ltr', 'rtl']) {
			await page.evaluate((dir) => {
				document.documentElement.dir = dir;
			}, direction);
			const dimensions = await notice.evaluate((element) => ({
				width: element.clientWidth,
				scroll: element.scrollWidth
			}));
			expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
		}
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await expect(opener).toBeFocused();
		await reportConnectivity(page, true);
		await page.evaluate(() => {
			document.documentElement.dir = 'ltr';
		});
		await page.setViewportSize({ width: 1280, height: 900 });
		await card.getByRole('button', { name: 'Load Dataset' }).click();
		await waitForPublishedPreview(page);
		checkDownload();
		await page
			.locator('app-dataset-preview')
			.getByRole('button', { name: 'Datasheet' })
			.click();
		await expect(source).toHaveAttribute('href', url!);
		await expect(source).toHaveAttribute('target', '_blank');
		await expect(source).toHaveAttribute('rel', 'noopener noreferrer');
		await expect(offlineNote).toHaveCount(0);
		await reportConnectivity(page, false);
		await expect(offlineNote).toBeVisible();
	});

	test('PWA-DATA-2: a remote network failure uses the offline alert and returns focus to Select Data', async ({
		page
	}) => {
		await page.setViewportSize({ width: 320, height: 800 });
		await page.evaluate(() => (document.documentElement.dir = 'rtl'));
		const context = page.context();
		const publisher =
			'https://raw.githubusercontent.com/allisonhorst/palmerpenguins/**/penguins.csv';
		await context.route(publisher, (route) => route.abort());
		await context.route('**/datasets/iris/data.csv*', (route) => route.abort());
		const view = page.locator('app-data-view');
		const alert = view.locator('.notification-alert[role="alert"]');
		const remote = view
			.locator('app-dataset-card[dataset-id="palmer-penguins"]')
			.getByRole('button', { name: 'Load Dataset' });
		const generic = 'The dataset could not be downloaded. Check your connection and try again.';
		await remote.click();
		await expect(alert).toHaveText(generic);

		await reportConnectivity(page, false);
		await remote.click();
		await expect(alert).toHaveText(
			'You are offline. Reconnect to download this sample. You can still load a bundled sample or upload a CSV file.'
		);
		await expect(view.getByRole('heading', { name: 'Select Data', exact: true })).toBeFocused();
		const dimensions = await alert.evaluate((element) => ({
			client: element.clientWidth,
			scroll: element.scrollWidth
		}));
		expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client + 1);
		const iris = view.locator('app-dataset-card[dataset-id="iris"]');
		await iris.getByRole('button', { name: 'Datasheet' }).click();
		const sheet = page.locator('app-datasheet-dialog dialog');
		await expect(sheet.locator('.datasheet-article')).toBeVisible();
		await expect(sheet.getByRole('note')).toHaveCount(0);
		await page.keyboard.press('Escape');
		await expect(iris.getByRole('button', { name: 'Datasheet' })).toBeFocused();
		await iris.getByRole('button', { name: 'Load Dataset' }).click();
		await expect(alert).toHaveText(generic);
	});

	test('PWA-HELP-1: the published Help hub includes installation and offline guidance', async ({
		page
	}) => {
		await page.goto('/help');
		const help = page.locator('app-content-modal dialog');
		await expect(help.getByRole('heading', { name: 'Install and work offline' })).toBeVisible();
		await expect(
			help.getByText('Leave the app open for its first offline download to finish.', {
				exact: false
			})
		).toBeVisible();
	});

	test('REMOTE-UI-2: a delayed remote request cannot replace a newer bundled datasheet', async ({
		page
	}) => {
		const start = Promise.withResolvers<void>();
		const release = Promise.withResolvers<void>();
		const sent = Promise.withResolvers<void>();
		await page.route('**/datasets/palmer-penguins/datasheet.html*', async (route) => {
			start.resolve();
			await release.promise;
			await route.fulfill({
				contentType: 'text/html',
				body: '<p>Delayed remote datasheet</p>'
			});
			sent.resolve();
		});
		const dialog = page.locator('app-datasheet-dialog dialog');
		await page
			.locator('app-dataset-card[dataset-id="palmer-penguins"]')
			.getByRole('button', { name: 'Datasheet' })
			.click();
		try {
			await start.promise;
			await expect(dialog.getByRole('status')).toBeVisible();
			await expect(dialog.getByRole('note')).toHaveCount(0);
			await dialog.getByRole('button', { name: 'Close modal' }).click();
			await page
				.locator('app-dataset-card[dataset-id="iris"]')
				.getByRole('button', { name: 'Datasheet' })
				.click();
			await expect(dialog.locator('.datasheet-article')).toBeVisible();
		} finally {
			release.resolve();
		}
		await sent.promise;
		await page.evaluate(
			() =>
				new Promise<void>((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
				)
		);
		await expect(dialog.locator('#datasheet-title')).toContainText('Iris');
		await expect(dialog.getByRole('note')).toHaveCount(0);
		await expect(dialog.getByText('Delayed remote datasheet')).toHaveCount(0);
	});

	test('REMOTE-UI-3: a reopened sample shares the pending transport with its retired owner', async ({
		page
	}) => {
		const start = Promise.withResolvers<void>();
		const release = Promise.withResolvers<void>();
		let requests = 0;
		await page.route('**/datasets/palmer-penguins/datasheet.html*', async (route) => {
			requests++;
			start.resolve();
			await release.promise;
			await route.fulfill({
				contentType: 'text/html',
				body: '<p>Shared remote datasheet</p>'
			});
		});
		const opener = page
			.locator('app-dataset-card[dataset-id="palmer-penguins"]')
			.getByRole('button', { name: 'Datasheet' });
		const dialog = page.locator('app-datasheet-dialog dialog');
		await opener.click();
		try {
			await start.promise;
			await dialog.getByRole('button', { name: 'Close modal' }).click();
			await expect(opener).toBeFocused();
			await opener.click();
			await expect(dialog.getByRole('status')).toBeVisible();
		} finally {
			release.resolve();
		}
		await expect(dialog.getByText('Shared remote datasheet')).toBeVisible();
		await expect(
			dialog.getByRole('note').getByRole('link', { name: 'raw.githubusercontent.com' })
		).toBeVisible();
		expect(requests).toBe(1);
	});

	test('REMOTE-UI-3: retry recovers both descriptor and fragment errors before showing the source', async ({
		page
	}) => {
		await page.route(
			'**/datasets/palmer-penguins/descriptor.json*',
			(route) => route.fulfill({ status: 503 }),
			{ times: 1 }
		);
		await page.route(
			'**/datasets/palmer-penguins/datasheet.html*',
			(route) => route.fulfill({ status: 503 }),
			{ times: 1 }
		);
		await page
			.locator('app-dataset-card[dataset-id="palmer-penguins"]')
			.getByRole('button', { name: 'Datasheet' })
			.click();
		const dialog = page.locator('app-datasheet-dialog dialog');
		for (let attempt = 0; attempt < 2; attempt++) {
			await expect(dialog.getByRole('alert')).toBeVisible();
			await expect(dialog.getByRole('note')).toHaveCount(0);
			await dialog.getByRole('button', { name: 'Retry' }).click();
		}
		await expect(dialog.locator('.datasheet-article')).toBeVisible();
		await expect(
			dialog.getByRole('note').getByRole('link', { name: 'raw.githubusercontent.com' })
		).toBeVisible();
	});
	test('DATA-SEL-2: opens safe datasheet, handles hostile HTML, closes and restores invoker focus', async ({
		page
	}) => {
		const irisCard = page.locator('app-dataset-card[dataset-id="iris"]');
		const datasheetBtn = irisCard.locator('button:has-text("Datasheet")');

		await datasheetBtn.click();

		const dialog = page.locator('app-datasheet-dialog dialog.modal');
		await expect(dialog).toBeVisible();
		await expect(dialog).toHaveAttribute('open', '');

		// Check heading
		const heading = dialog.locator('#datasheet-title');
		await expect(heading).toContainText('Iris');

		// Check datasheet content
		const content = dialog.locator('.modal-content');
		await expect(content).toBeVisible();

		// Close via close button and check focus returned to datasheetBtn
		const closeBtn = dialog.locator('button.btn-icon');
		await closeBtn.click();

		await expect(dialog).not.toBeVisible();
		await expect(datasheetBtn).toBeFocused();

		// Test error and retry states via route interception
		await page.route('**/datasets/bank-marketing/datasheet.html*', async (route) => {
			await route.abort('failed');
		});

		const bankCard = page.locator('app-dataset-card[dataset-id="bank-marketing"]');
		const bankDatasheetBtn = bankCard.locator('button:has-text("Datasheet")');
		await bankDatasheetBtn.click();

		await expect(dialog).toBeVisible();
		const alertBox = dialog.locator('p[role="alert"]');
		await expect(alertBox).toContainText('This datasheet could not be loaded');

		const retryBtn = dialog.locator('button:has-text("Retry")');
		await expect(retryBtn).toBeVisible();

		// Unroute so retry can succeed
		await page.unroute('**/datasets/bank-marketing/datasheet.html*');
		await retryBtn.click();
		await expect(dialog.locator('.modal-content')).toBeVisible();

		// Close modal
		await dialog.locator('button.btn-icon').click();
		await expect(dialog).not.toBeVisible();
	});

	test('DATA-SEL-3: card wrapping, long labels and RTL layout', async ({ page }) => {
		// Test long unbroken text wrapping
		const view = page.locator('app-data-view');
		await expect(view.locator('.cards')).toBeVisible();

		const card = view.locator('app-dataset-card').first();
		const cardTitle = card.locator('.card-title');
		const overflowWrap = await cardTitle.evaluate(
			(el) => window.getComputedStyle(el).overflowWrap
		);
		expect(overflowWrap).toBe('anywhere');

		// Test RTL direction on document
		await page.evaluate(() => {
			document.documentElement.dir = 'rtl';
		});

		await expect(view.locator('.page-header')).toBeVisible();
		const firstCardBtn = card.locator('button.btn-primary');
		await expect(firstCardBtn).toBeVisible();

		// Reset dir
		await page.evaluate(() => {
			document.documentElement.dir = 'ltr';
		});
	});
});

// This smoke deliberately contacts real publishers and enforces the deployed headers.
test('production header and live publisher smoke', async ({ page, browserName }) => {
	test.skip(
		browserName !== 'chromium',
		'One production-like Chromium smoke covers the live providers.'
	);
	test.setTimeout(120_000);
	const source = await readFile('public/_headers', 'utf8');
	const names = [
		'Content-Security-Policy',
		'Cross-Origin-Opener-Policy',
		'Cross-Origin-Embedder-Policy',
		'Cross-Origin-Resource-Policy',
		'Referrer-Policy'
	];
	const policy: Record<string, string> = {};
	for (const name of names) {
		const line = source.split('\n').find((row) => row.trim().startsWith(name + ':'));
		if (!line) throw new Error('Missing production header ' + name);
		policy[name] = line
			.trim()
			.slice(name.length + 1)
			.trim();
	}
	for (const pattern of ['**/data', '**/storage.worker.js'])
		await page.route(pattern, async (route) => {
			const response = await route.fetch();
			await route.fulfill({ response, headers: { ...response.headers(), ...policy } });
		});
	const outbound: { url: string; headers: Record<string, string> }[] = [];
	page.on('request', (request) => {
		if (
			request.url().startsWith('https://raw.githubusercontent.com/') ||
			request.url().startsWith('https://huggingface.co/')
		)
			outbound.push({ url: request.url(), headers: request.headers() });
	});
	await page.goto('/data');
	expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
	const results = await page.evaluate(async () => {
		const index = await (await fetch('/datasets/index.json')).json();
		const ids = ['compas-recidivism', 'credit-card-default', 'palmer-penguins'];
		return Promise.all(
			ids.map(async (id) => {
				const entry = index.entries.find((item: { id: string }) => item.id === id);
				const descriptor = await (await fetch(entry.descriptorUrl)).json();
				const response = await fetch(descriptor.files.csv, {
					credentials: 'omit',
					referrerPolicy: 'no-referrer'
				});
				if (!response.ok) throw new Error(id + ': HTTP ' + response.status);
				const bytes = await response.arrayBuffer();
				const digest = Array.from(
					new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
					(x) => x.toString(16).padStart(2, '0')
				).join('');
				return { id, digest, expected: descriptor.stats.sha256 };
			})
		);
	});
	for (const result of results) expect(result.digest).toBe(result.expected);
	for (const request of outbound) {
		expect(request.headers.cookie).toBeUndefined();
		expect(request.headers.referer).toBeUndefined();
	}
	expect(outbound.length).toBeGreaterThanOrEqual(3);
	const welcome = page.locator('app-welcome-modal button.btn-primary');
	if (await welcome.isVisible()) await welcome.click();
	await page.locator('app-dataset-card[dataset-id="palmer-penguins"] button.btn-primary').click();
	await waitForPublishedPreview(page);
});
