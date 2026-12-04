import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { APP_URL, CHECKOUT_ROOT, DIST_URL } from '../scripts/ports';
import { launchReleaseOrigin } from './fixtures/pwa/release-origin';
import { launchWranglerOrigin } from './fixtures/pwa/wrangler-origin';
import { controlTraining, openSetup } from './fixtures/training/browser';
import { waitForPublishedPreview } from './helpers/dataset-ready';
import { replyWithEvaluation, seedComparablePair } from './helpers/seed-results';
import { dismissWelcomeModal, viewNumberedTrainingResult } from './journeys/helpers';

const releaseMeta = 'meta[name="samata-pwa-release"]';
const recoveryText = 'Reconnect to the internet, then close and reopen samatā.ml.';
const isolation = {
	'cross-origin-opener-policy': 'same-origin',
	'cross-origin-embedder-policy': 'require-corp',
	'cross-origin-resource-policy': 'same-origin'
};

type ReleaseOrigin = Awaited<ReturnType<typeof launchReleaseOrigin>>;
type WorkerPosition = 'active' | 'waiting' | 'controller';

const offlineTest = test.extend<{ origin: ReleaseOrigin }>({
	origin: async ({}, use) => {
		const origin = await launchReleaseOrigin();
		try {
			await use(origin);
		} finally {
			await origin.close();
		}
	},
	context: async ({ browser, origin }, use) => {
		const context = await browser.newContext({ baseURL: origin.url });
		try {
			await use(context);
		} finally {
			await context.close();
		}
	}
});

async function workerToken(page: Page, position: WorkerPosition): Promise<string | null> {
	return page.evaluate(async (position) => {
		const workers = navigator.serviceWorker;
		const registration = await workers.getRegistration();
		const worker = position === 'controller' ? workers.controller : registration?.[position];
		if (!worker || worker.state !== (position === 'waiting' ? 'installed' : 'activated')) {
			return null;
		}
		return new Promise<string | null>((resolve) => {
			const channel = new MessageChannel();
			const timer = setTimeout(() => finish(null), 1_500);
			function finish(token: string | null): void {
				clearTimeout(timer);
				channel.port1.close();
				resolve(token);
			}
			channel.port1.onmessage = ({ data }: MessageEvent<{ release: string }>) =>
				finish(data.release);
			try {
				worker.postMessage({ type: 'GET_RELEASE' }, [channel.port2]);
			} catch {
				channel.port2.close();
				finish(null);
			}
		});
	}, position);
}

async function expectWorker(page: Page, position: WorkerPosition, token: string): Promise<void> {
	await expect.poll(() => workerToken(page, position), { timeout: 30_000 }).toBe(token);
}

async function install(page: Page, token: string): Promise<void> {
	await page.goto('/data');
	await expect(page.locator(releaseMeta)).toHaveAttribute('content', token);
	await expectWorker(page, 'active', token);
	expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
}

async function installAndGoOffline(
	page: Page,
	context: BrowserContext,
	token: string
): Promise<void> {
	await install(page, token);
	await context.setOffline(true);
	expect((await page.reload())?.status()).toBe(200);
	await expectWorker(page, 'controller', token);
	expect(
		await page.evaluate(() => ({ online: navigator.onLine, isolated: crossOriginIsolated }))
	).toEqual({
		online: false,
		isolated: true
	});
	await dismissWelcomeModal(page);
}

async function update(page: Page): Promise<void> {
	await page.evaluate(async () => {
		const registration = await navigator.serviceWorker.getRegistration();
		if (!registration) throw new Error('Expected the app registration');
		await registration.update();
	});
}

test('PWA-E2E-1: the checkout serves the native installation assets and keeps dev unregistered', async ({
	page,
	request
}) => {
	const manifest = await request.get(DIST_URL + '/manifest.webmanifest');
	expect(manifest.ok()).toBe(true);
	expect(manifest.headers()['content-type']).toContain('application/manifest+json');
	const {
		icons,
		display,
		start_url: start
	} = (await manifest.json()) as {
		icons: { src: string; type: string; sizes: string }[];
		display: string;
		start_url: string;
	};
	expect(display).toBe('standalone');
	expect(start).toBe('/');
	expect(icons).toHaveLength(3);
	for (const { src, type, sizes } of icons) {
		const icon = await request.get(DIST_URL + src);
		expect(icon.ok()).toBe(true);
		expect(icon.headers()['content-type']).toBe(type);
		const bytes = await icon.body();
		expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`).toBe(sizes);
	}
	const shell = await request.get(DIST_URL + '/index.html', { maxRedirects: 0 });
	const shellHtml = await shell.text();
	expect(shell.status()).toBe(200);
	expect(shell.headers()).toMatchObject(isolation);
	expect(shell.headers()['content-security-policy']).toContain("worker-src 'self'");
	expect(shellHtml).toContain('href="/manifest.webmanifest"');
	for (const route of ['/data', '/target', '/models/1', '/help']) {
		const response = await request.get(DIST_URL + route, { maxRedirects: 0 });
		expect(response.status()).toBe(200);
		expect(response.headers()).toMatchObject(isolation);
		expect(await response.text()).toBe(shellHtml);
	}
	for (const resource of ['/sw.js', '/release.json']) {
		const response = await request.get(DIST_URL + resource);
		expect(response.ok()).toBe(true);
		expect(response.headers()['cache-control']).toBe('public, max-age=0, must-revalidate');
	}

	await page.goto(APP_URL + '/data');
	await expect(page.locator('app-data-view')).toBeAttached();
	await expect(page.locator(releaseMeta)).toHaveCount(0);
	expect(
		await page.evaluate(async () => ({
			controlled: Boolean(navigator.serviceWorker?.controller),
			registrations: (await navigator.serviceWorker?.getRegistrations())?.length ?? 0
		}))
	).toEqual({ controlled: false, registrations: 0 });
	expect((await request.get(APP_URL + '/sw.js')).status()).toBe(404);
});

test('PWA-E2E-1: Wrangler serves exact production files and installs the worker on a native navigation', async ({
	browserName,
	page,
	request
}) => {
	test.skip(browserName !== 'chromium', 'The duplicate Wrangler serving smoke runs in Chromium');
	test.setTimeout(60_000);
	const wrangler = await launchWranglerOrigin();
	try {
		const paths = [
			'/index.html',
			'/content/en/help/index.html',
			'/manifest.webmanifest'
		] as const;
		for (const resource of paths) {
			const response = await request.get(wrangler.url + resource, { maxRedirects: 0 });
			expect(response.status(), resource).toBe(200);
			expect(response.headers()).toMatchObject(isolation);
			expect(response.headers()['content-security-policy']).toContain("worker-src 'self'");
			expect(await response.body()).toEqual(
				await readFile(path.join(CHECKOUT_ROOT, 'dist', resource.slice(1)))
			);
			if (resource.endsWith('.webmanifest')) {
				expect(response.headers()['content-type']).toContain('application/manifest+json');
			}
		}
		const navigation = await page.goto(wrangler.url + '/help');
		expect(navigation?.status()).toBe(200);
		expect(navigation?.request().redirectedFrom()).toBeNull();
		expect(navigation?.headers()).toMatchObject(isolation);
		await expect(page.locator('app-content-modal dialog')).toBeAttached();
		const token = await page.locator(releaseMeta).getAttribute('content');
		expect(token).toMatch(/^[a-f0-9]{64}$/);
		await expectWorker(page, 'active', token!);
		expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
	} finally {
		await wrangler.close();
	}
});

offlineTest(
	'PWA-E2E-2: a never-controlled first visit enables offline routes, Help and real Iris training',
	async ({ page, context, origin }) => {
		test.setTimeout(105_000);
		await installAndGoOffline(page, context, origin.releases.a.token);
		for (const [route, selector] of [
			['/data', 'app-data-view'],
			['/target', 'app-target-view'],
			['/models', 'app-models-view'],
			['/help', 'app-content-modal dialog[open]']
		] as const) {
			expect((await page.goto(route))?.status()).toBe(200);
			await expect(page.locator(selector)).toBeVisible();
		}
		await expect(
			page
				.locator('app-content-modal')
				.getByRole('heading', { name: 'Install and work offline' })
		).toBeVisible();
		const setup = await openSetup(page);
		await setup.getByRole('button', { name: 'Train Model', exact: true }).click();
		await viewNumberedTrainingResult(page, 1, 'Logistic Regression');
		await expect(page.locator('app-model-results #overview')).toBeVisible();
		await expect(page.locator('app-model-results .metric-tile').first()).toBeVisible();
		await expectWorker(page, 'controller', origin.releases.a.token);
		expect(
			await page.evaluate(() => window.__appState!.get().models[0]?.resultRevision)
		).toBeTruthy();
	}
);

offlineTest(
	'PWA-E2E-2: two fixture evaluations can be saved and compared offline',
	async ({ page, context, origin }) => {
		test.setTimeout(105_000);
		await installAndGoOffline(page, context, origin.releases.a.token);
		await seedComparablePair(page);
		expect((await page.goto('/results'))?.status()).toBe(200);
		await expect(
			page.locator('app-results-view #overview app-comparison-metric-table')
		).toBeVisible();
		await expect(page.locator('app-rope-bar figure')).toBeVisible();
		const saved = await page.evaluate(() =>
			window
				.__appState!.get()
				.models.map(({ resultRevision, status }) => ({ resultRevision, status }))
		);
		expect(saved).toEqual([
			{ resultRevision: expect.any(String), status: 'trained' },
			{ resultRevision: expect.any(String), status: 'trained' }
		]);
	}
);

offlineTest(
	'PWA-E2E-2: a fresh offline document ingests a local CSV into its usable preview',
	async ({ page, context, origin }) => {
		test.setTimeout(60_000);
		await installAndGoOffline(page, context, origin.releases.a.token);
		await page.getByRole('button', { name: 'Upload Dataset', exact: true }).click();
		await page.locator('app-upload-dataset-dialog input[type=file]').setInputFiles({
			name: 'offline-example.csv',
			mimeType: 'text/csv',
			buffer: Buffer.from('amount,group\n1,red\n2,blue\n3,red\n4,blue\n')
		});
		await waitForPublishedPreview(page);
		const preview = page.locator('app-dataset-preview');
		await expect(
			preview.getByRole('heading', { level: 1, name: /offline-example preview/i })
		).toBeVisible();
		await expect(preview.locator('ui-virtual-table .table-row').first()).toContainText('red');
	}
);

offlineTest(
	'PWA-E2E-3: an offline remote datasheet explains the genuine cross-origin download failure',
	async ({ page, context, origin }) => {
		test.setTimeout(60_000);
		await installAndGoOffline(page, context, origin.releases.a.token);
		const card = page.locator('app-dataset-card[dataset-id="palmer-penguins"]');
		const open = card.getByRole('button', { name: 'Datasheet', exact: true });
		await open.focus();
		await open.press('Enter');
		const dialog = page.locator('app-datasheet-dialog dialog');
		const notice = dialog.getByRole('note');
		await expect(notice).toContainText(
			'You appear to be offline. Reconnect to download this dataset.'
		);
		const publisher = await notice
			.getByRole('link', { name: 'raw.githubusercontent.com' })
			.getAttribute('href');
		expect(publisher).toMatch(
			/^https:\/\/raw\.githubusercontent\.com\/allisonhorst\/palmerpenguins\//
		);
		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await expect(open).toBeFocused();
		await card.getByRole('button', { name: 'Load Dataset', exact: true }).click();
		const alert = page.locator('app-data-view .notification-alert[role="alert"]');
		await expect(alert).toHaveText(
			'You are offline. Reconnect to download this sample. You can still load a bundled sample or upload a CSV file.',
			{ timeout: 20_000 }
		);
		await expect(
			page.getByRole('heading', { level: 1, name: 'Select Data', exact: true })
		).toBeFocused();
	}
);

offlineTest(
	'PWA-E2E-3: two releases respect active work, other windows, boot identity and a rejected rollback',
	async ({ page, context, origin }) => {
		test.setTimeout(115_000);
		const { a, b } = origin.releases;
		expect(a.token).not.toBe(b.token);
		expect(a.script).not.toBe(b.script);
		await install(page, a.token);
		await page.reload();
		await expectWorker(page, 'controller', a.token);
		await dismissWelcomeModal(page);
		const other = await context.newPage();
		await other.goto('/data');
		await expect(other.locator('app-data-view')).toBeVisible();
		await expectWorker(other, 'controller', a.token);

		await controlTraining(page);
		const setup = await openSetup(page);
		await setup.getByRole('combobox', { name: 'Training Strategy' }).selectOption('nested_cv');
		await setup.getByRole('spinbutton').fill('5');
		await setup.getByRole('spinbutton').blur();
		await setup.getByRole('button', { name: 'Train Model', exact: true }).click();
		await expect
			.poll(() =>
				page.evaluate(
					() =>
						window.__trainingFixture!.requests.filter(({ kind }) => kind === 'start')
							.length
				)
			)
			.toBe(1);
		origin.publish('b');
		await update(page);
		await expectWorker(page, 'waiting', b.token);
		const banner = page.locator('#content > .notification-alert');
		await expect(banner.getByRole('status')).toContainText('Finish your current work');
		const action = banner.getByRole('button', { name: 'Reload', exact: true });
		await expect(action).toHaveCount(0);
		await expectWorker(page, 'controller', a.token);

		await replyWithEvaluation(page, 'iris');
		await viewNumberedTrainingResult(page, 1, 'Logistic Regression');
		await expect(action).toBeVisible();
		await action.focus();
		await action.press('Enter');
		await expect(banner.getByRole('status')).toContainText(
			'Close other samatā.ml tabs or windows'
		);
		await expect(action).toBeFocused();
		await expectWorker(page, 'controller', a.token);
		await expectWorker(page, 'waiting', b.token);

		await other.close();
		// Count new documents, since the router can also emit a same-document navigation.
		await page.evaluate(() => sessionStorage.setItem('pwa-test-documents', '0'));
		await page.addInitScript(() => {
			const key = 'pwa-test-documents';
			const count = Number(sessionStorage.getItem(key));
			sessionStorage.setItem(key, String(count + 1));
		});
		await expect(action).toBeEnabled();
		await expect(action).toBeFocused();
		const releaseStateLock = await page.evaluateHandle(async () => {
			const held = Promise.withResolvers<void>();
			const entered = Promise.withResolvers<void>();
			void navigator.locks
				.request('samata-ml:training-state', () => {
					entered.resolve();
					return held.promise;
				})
				.catch(entered.reject);
			await entered.promise;
			window.dispatchEvent(new StorageEvent('storage', { key: 'samata-ml:state' }));
			return held.resolve;
		});
		try {
			await expect(banner.getByRole('status')).toContainText('Finish your current work');
			await expect(action).toBeFocused();
			await expect(action).toHaveAccessibleName('Reload');
			await expect(action).toBeDisabled();
			await page.keyboard.press('Enter');
			await action.dispatchEvent('click');
			await expectWorker(page, 'controller', a.token);
			await expectWorker(page, 'waiting', b.token);
			expect(await page.evaluate(() => sessionStorage.getItem('pwa-test-documents'))).toBe(
				'0'
			);
		} finally {
			await releaseStateLock.evaluate((release) => release());
			await releaseStateLock.dispose();
		}
		await expect(action).toBeEnabled();
		await expect(action).toBeFocused();
		await expect(action).toHaveAccessibleName('Reload');
		await action.press('Enter');
		await expect(page.locator(releaseMeta)).toHaveAttribute('content', b.token, {
			timeout: 30_000
		});
		await expectWorker(page, 'controller', b.token);
		await expect(page).toHaveURL('/models/1');
		await expect(page.locator('app-model-results #overview')).toBeVisible();
		expect(await page.evaluate(() => sessionStorage.getItem('pwa-test-documents'))).toBe('1');

		await page.addInitScript(() => {
			const original = IDBFactory.prototype.open;
			IDBFactory.prototype.open = function (...args: Parameters<typeof original>) {
				const token = document.querySelector<HTMLMetaElement>(
					'meta[name="samata-pwa-release"]'
				)?.content;
				if (token) sessionStorage.setItem('pwa-test-storage-open:' + token, '1');
				return Reflect.apply(original, this, args);
			};
		});
		const oldBundleRequests = origin.requests.filter(
			(pathname) => pathname === a.script
		).length;
		origin.servePreviousDocumentOnce();
		await page.goto(origin.oldDocumentPath);
		await expect(page.locator(releaseMeta)).toHaveAttribute('content', b.token);
		await expectWorker(page, 'controller', b.token);
		await expect(page.locator('main app-data-view, main app-model-builder-view')).toBeVisible();
		expect(
			origin.requests.filter((pathname) => pathname === origin.oldDocumentPath)
		).toHaveLength(2);
		expect(origin.requests.filter((pathname) => pathname === a.script)).toHaveLength(
			oldBundleRequests
		);
		expect(
			await page.evaluate(
				({ old, current }) => [
					sessionStorage.getItem('pwa-test-storage-open:' + old),
					sessionStorage.getItem('pwa-test-storage-open:' + current)
				],
				{ old: a.token, current: b.token }
			)
		).toEqual([null, '1']);

		// Force the original worker to need one uncached pinned file while serving B's files.
		await page.evaluate(async (token) => {
			const cache = await caches.open('samata-ml-pwa-release-' + token);
			if (!(await cache.delete('/index.html')))
				throw new Error('The retained release is missing its shell');
		}, a.token);
		origin.offerWorkerWithoutItsFiles('a');
		await page.evaluate(async () => {
			const registration = (await navigator.serviceWorker.getRegistration())!;
			const rejected = new Promise<void>((resolve) => {
				registration.addEventListener(
					'updatefound',
					() => {
						const installing = registration.installing;
						if (installing?.state === 'redundant') resolve();
						installing?.addEventListener('statechange', () => {
							if (installing.state === 'redundant') resolve();
						});
					},
					{ once: true }
				);
			});
			await registration.update().catch(() => undefined);
			await rejected;
		});
		origin.publish('b');
		await expectWorker(page, 'controller', b.token);
		await context.setOffline(true);
		await page.goto('/models/1');
		await expect(page.locator('app-model-results #overview')).toBeVisible();
		await expectWorker(page, 'controller', b.token);
	}
);

offlineTest(
	'PWA-E2E-3: a lost active cache permits a successor after explicitly closing and reopening',
	async ({ page, context, origin }) => {
		test.setTimeout(65_000);
		const { a, b } = origin.releases;
		await install(page, a.token);
		await page.reload();
		await expectWorker(page, 'controller', a.token);
		await dismissWelcomeModal(page);
		origin.publish('b');
		expect(
			await page.evaluate((token) => caches.delete('samata-ml-pwa-release-' + token), a.token)
		).toBe(true);
		const broken = await page.goto('/data');
		expect(broken?.status()).toBe(503);
		expect(broken?.headers()).toMatchObject(isolation);
		expect(broken?.headers()['content-security-policy']).toContain("default-src 'none'");
		await expect(page.getByText(recoveryText)).toBeVisible();
		await expectWorker(page, 'waiting', b.token);

		await page.close();
		const reopened = await context.newPage();
		expect((await reopened.goto('/data'))?.status()).toBe(200);
		await expect(reopened.locator(releaseMeta)).toHaveAttribute('content', b.token);
		await expectWorker(reopened, 'controller', b.token);
		await expect(reopened.locator('app-data-view')).toBeVisible();
	}
);
