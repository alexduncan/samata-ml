import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import type { PrecacheManifest } from '../src/common/pwa/manifest';
import { readReleaseRequest } from '../src/common/pwa/protocol';
import { createReleaseCache } from '../src/common/pwa/release-cache';

const origin = 'https://samata.test';
const csp = "default-src 'none'; script-src 'self'";
const requiredHeaders = {
	'Content-Security-Policy': csp,
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Embedder-Policy': 'require-corp',
	'Cross-Origin-Resource-Policy': 'same-origin'
};
const shell = '/index.html';
const help = '/content/en/help/index.html';
const iris = '/datasets/iris/data.csv';
const asset = '/assets/logo.svg';
const generation = (release: string) => `samata-ml-pwa-release-${release.repeat(64)}`;
const phaseKey = origin + '/.samata-pwa/complete';
const metadataName = 'samata-ml-pwa-metadata';

class MemoryCache {
	readonly entries = new Map<string, Response>();

	async match(key: string) {
		return this.entries.get(key)?.clone();
	}

	async put(key: string, response: Response) {
		this.entries.set(key, response.clone());
	}
}

class MemoryCaches {
	readonly named = new Map<string, MemoryCache>();

	async open(name: string) {
		let cache = this.named.get(name);
		if (!cache) {
			cache = new MemoryCache();
			this.named.set(name, cache);
		}
		return cache;
	}

	async match(key: string, options: { cacheName: string }) {
		return this.named.get(options.cacheName)?.match(key);
	}

	async keys() {
		return [...this.named.keys()];
	}

	async delete(name: string) {
		return this.named.delete(name);
	}
}

type Files = Map<string, string>;
type Fault = (requestPath: string, response: Response) => Response;
type Download = { path: string; integrity: string };

function fakeOrigin() {
	const memory = new MemoryCaches();
	const downloads: Download[] = [];
	const forwarded: Request[] = [];
	let served: Files | null = null;
	let pendingLock: Promise<unknown> = Promise.resolve();
	let networkFault: Fault | undefined;
	let holdDownloads: Promise<void> | undefined;
	let inFlight = 0;
	let peak = 0;

	function createWorker(manifest: PrecacheManifest, coordinated = true) {
		const locks = {
			request(name: string, action: () => Promise<unknown>) {
				expect(name).toBe('samata-ml-pwa-cache');
				const result = pendingLock.then(action);
				pendingLock = result.catch(() => undefined);
				return result;
			}
		};
		return createReleaseCache(manifest, {
			origin,
			caches: memory as unknown as CacheStorage,
			locks: coordinated ? (locks as unknown as LockManager) : undefined,
			async fetch(input, init) {
				if (input instanceof Request) {
					forwarded.push(input);
					if (!served) throw new TypeError('offline');
					return new Response('unchanged network request', { status: 404 });
				}
				const requestPath = new URL(input).pathname;
				const sri = init?.integrity ?? '';
				downloads.push({ path: requestPath, integrity: sri });
				expect(init).toMatchObject({
					cache: 'reload',
					redirect: 'error',
					mode: 'same-origin',
					credentials: 'omit',
					priority: 'low'
				});
				inFlight++;
				peak = Math.max(peak, inFlight);
				try {
					await holdDownloads;
					if (!served) throw new TypeError('offline');
					const body = served.get(requestPath);
					if (!body || integrity(body) !== sri) throw new TypeError('integrity failure');
					const response = new Response(body, {
						headers: { ...requiredHeaders, 'X-Original-Header': 'preserved' }
					});
					return networkFault?.(requestPath, response) ?? response;
				} finally {
					inFlight--;
				}
			}
		});
	}

	return {
		memory,
		createWorker,
		downloads,
		forwarded,
		publish(files: Files | null, fault?: Fault) {
			served = files;
			networkFault = fault;
		},
		hold(promise: Promise<void>) {
			holdDownloads = promise;
		},
		peak: () => peak
	};
}

function integrity(body: string) {
	return `sha256-${createHash('sha256').update(body).digest('base64')}`;
}

function buildRelease(version: 'a' | 'b' | 'c' | 'd') {
	const shellScript = `/bundles/app.${version.repeat(10)}.js`;
	const shellStyle = `/bundles/style.${version.repeat(10)}.css`;
	const contents = new Map([
		[shell, `shell ${version}`],
		[shellScript, `entry ${version}`],
		[shellStyle, `style ${version}`],
		[asset, `image ${version}`],
		[help, `Help ${version}`],
		[iris, `csv ${version}`]
	]);
	const manifest: PrecacheManifest = {
		token: version.repeat(64),
		shellScript,
		shellStyle,
		csp,
		entries: [...contents].map(([path, body]) => ({
			path,
			aliases: path === iris || path === help ? [`${path}?v=${version.repeat(12)}`] : [],
			integrity: integrity(body)
		}))
	};
	return { manifest, contents };
}

function request(path: string, options?: { navigate?: boolean; init?: RequestInit }) {
	const request = new Request(new URL(path, origin), options?.init);
	if (options?.navigate) Object.defineProperty(request, 'mode', { value: 'navigate' });
	return request;
}

test('PWA-CACHE-1: downloads at most four physical keys concurrently and serves canonical and exact aliases offline', async () => {
	const scope = fakeOrigin();
	const release = buildRelease('a');
	scope.publish(release.contents);
	const worker = scope.createWorker(release.manifest);
	const held = Promise.withResolvers<void>();
	scope.hold(held.promise);
	const installation = worker.install();
	while (scope.downloads.length < 4) await Bun.sleep(0);
	expect(await scope.memory.named.get(generation('a'))?.match(phaseKey)).toBeUndefined();
	expect(scope.downloads).toHaveLength(4);
	held.resolve();
	await installation;
	await worker.activate();
	expect(scope.peak()).toBe(4);
	expect(scope.downloads).toHaveLength(release.manifest.entries.length);
	expect(await (await scope.memory.named.get(generation('a'))?.match(phaseKey))?.text()).toBe(
		'activated'
	);
	scope.publish(null);
	const navigation = await worker.handleFetch(request('/models/3/?open=1', { navigate: true }));
	expect(await navigation?.response.text()).toBe('shell a');
	for (const [name, value] of Object.entries(requiredHeaders)) {
		expect(navigation?.response.headers.get(name)).toBe(value);
	}
	expect(navigation?.response.headers.get('x-original-header')).toBe('preserved');
	for (const path of [iris, `${iris}?v=aaaaaaaaaaaa`]) {
		expect(await (await worker.handleFetch(request(path)))?.response.text()).toBe('csv a');
	}
	expect(
		await (await worker.handleFetch(request(`${help}?v=aaaaaaaaaaaa`)))?.response.text()
	).toBe('Help a');
	expect(scope.downloads).toHaveLength(release.manifest.entries.length);
});

test.each([
	'rejected download',
	'successor bytes',
	'redirect',
	'missing CSP',
	'missing isolation'
] as const)(
	'PWA-CACHE-2: a %s rejects installation without disturbing the active release',
	async (failure) => {
		const scope = fakeOrigin();
		const a = buildRelease('a');
		const b = buildRelease('b');
		scope.publish(a.contents);
		const workerA = scope.createWorker(a.manifest);
		await workerA.install();
		await workerA.activate();

		if (failure === 'rejected download') {
			scope.publish(null);
		} else if (failure === 'successor bytes') {
			scope.publish(new Map(b.contents).set(shell, 'shell c'));
		} else {
			scope.publish(b.contents, (path, response) => {
				if (path !== shell) return response;
				if (failure === 'redirect')
					Object.defineProperty(response, 'redirected', { value: true });
				if (failure === 'missing CSP') response.headers.delete('content-security-policy');
				if (failure === 'missing isolation')
					response.headers.delete('cross-origin-embedder-policy');
				return response;
			});
		}
		await expect(scope.createWorker(b.manifest).install()).rejects.toThrow();
		expect(await scope.memory.keys()).not.toContain(generation('b'));
		expect(
			await (await workerA.handleFetch(request('/data', { navigate: true })))?.response.text()
		).toBe('shell a');
	}
);

test('PWA-CACHE-2: installing a queued successor and a rollback races safely with pruning', async () => {
	const scope = fakeOrigin();
	const a = buildRelease('a');
	const b = buildRelease('b');
	const c = buildRelease('c');
	const workerA = scope.createWorker(a.manifest);
	scope.publish(a.contents);
	await workerA.install();
	await workerA.activate();
	scope.publish(b.contents);
	const workerB = scope.createWorker(b.manifest);
	await workerB.install();

	scope.publish(c.contents);
	const workerC = scope.createWorker(c.manifest);
	await Promise.all([workerC.install(), workerB.activate()]);
	expect(await scope.memory.keys()).toEqual(
		expect.arrayContaining([generation('a'), generation('b'), generation('c')])
	);
	expect(await (await scope.memory.named.get(generation('c'))?.match(phaseKey))?.text()).toBe(
		'candidate'
	);
	const priorDownloads = scope.downloads.length;
	await Promise.all([workerA.install(), workerC.activate()]);
	expect(scope.downloads).toHaveLength(priorDownloads);
	expect(await (await scope.memory.named.get(generation('a'))?.match(phaseKey))?.text()).toBe(
		'candidate'
	);
	expect(await scope.memory.keys()).toContain(generation('a'));
	await workerA.activate();
	expect(await scope.memory.keys()).not.toContain(generation('b'));
	expect(await scope.memory.keys()).toContain(generation('c'));
});

test('PWA-CACHE-2: reused generations check all expected keys and failed repairs retain prior complete bytes', async () => {
	const scope = fakeOrigin();
	const a = buildRelease('a');
	scope.publish(a.contents);
	const worker = scope.createWorker(a.manifest);
	await worker.install();
	await worker.activate();
	const cache = scope.memory.named.get(generation('a'))!;
	cache.entries.delete(origin + asset);
	await cache.put(origin + iris, new Response('different bytes'));
	scope.publish(null);
	await expect(worker.install()).rejects.toThrow();
	expect(await cache.match(origin + shell)).toBeDefined();
	expect(await (await cache.match(phaseKey))?.text()).toBe('activated');
	expect(await scope.memory.keys()).toContain(generation('a'));

	scope.publish(a.contents);
	await worker.install();
	expect(await (await cache.match(origin + asset))?.text()).toBe('image a');
	expect(await (await cache.match(origin + iris))?.text()).toBe('csv a');
	expect(await (await cache.match(phaseKey))?.text()).toBe('candidate');
});

test('PWA-CACHE-3: request method, origin, ranges, control URLs and unapproved query strings retain their network path', async () => {
	const scope = fakeOrigin();
	const a = buildRelease('a');
	scope.publish(a.contents);
	const worker = scope.createWorker(a.manifest);
	await worker.install();
	for (const excluded of [
		request(iris, { init: { method: 'HEAD' } }),
		request(iris, { init: { method: 'POST' } }),
		request(iris, { init: { headers: { Range: 'bytes=0-8' } } }),
		request('https://raw.githubusercontent.com/test/example/data.csv'),
		request('/sw.js?v=anything'),
		request('/release.json'),
		request('/__checkout', { navigate: true }),
		request('/__hmr')
	]) {
		expect(worker.handleFetch(excluded)).toBeUndefined();
	}
	const untouched = [
		request(`${iris}?`),
		request(`${iris}?v=wrong`),
		request(`${iris}?v=aaaaaaaaaaaa&extra=1`),
		request(`${a.manifest.shellScript}?v=1`),
		request('/example/old.html', { navigate: true }),
		request('/example/ends-in-dot.', { navigate: true }),
		request('/data', { init: { headers: { 'X-Example': 'passed to network' } } })
	];
	for (const fallback of untouched)
		expect((await worker.handleFetch(fallback))?.response.status).toBe(404);
	expect(scope.forwarded).toEqual(untouched);
	expect(scope.downloads).toHaveLength(a.contents.size);
});

test('PWA-CACHE-3: verified repairs use the pinned physical key and irreparable navigation permits an update', async () => {
	const scope = fakeOrigin();
	const a = buildRelease('a');
	const b = buildRelease('b');
	scope.publish(a.contents);
	const workerA = scope.createWorker(a.manifest);
	await workerA.install();
	await workerA.activate();
	const cacheA = scope.memory.named.get(generation('a'))!;
	cacheA.entries.delete(origin + iris);
	expect(
		await (await workerA.handleFetch(request(`${iris}?v=aaaaaaaaaaaa`)))?.response.text()
	).toBe('csv a');
	expect(scope.downloads.at(-1)).toEqual({ path: iris, integrity: integrity('csv a') });
	expect(await cacheA.match(origin + iris)).toBeDefined();
	expect(await cacheA.match(origin + `${iris}?v=aaaaaaaaaaaa`)).toBeUndefined();

	cacheA.entries.delete(origin + a.manifest.shellStyle);
	scope.publish(b.contents);
	const incompleteShell = await workerA.handleFetch(request('/data', { navigate: true }));
	expect(await cacheA.match(origin + shell)).toBeDefined();
	expect(incompleteShell?.response.status).toBe(503);
	expect(incompleteShell?.checkForUpdate).toBe(true);

	await scope.memory.delete(generation('a'));
	for (const source of [null, b.contents]) {
		scope.publish(source);
		const outcome = await workerA.handleFetch(request('/data', { navigate: true }));
		expect(outcome?.checkForUpdate).toBe(true);
		expect(outcome?.response.status).toBe(503);
		expect(outcome?.response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
		expect(outcome?.response.headers.get('content-security-policy')).toContain(
			"default-src 'none'"
		);
		expect(outcome?.response.headers.get('cross-origin-opener-policy')).toBe('same-origin');
		expect(await outcome?.response.text()).toContain('close and reopen');
		const assetOutcome = await workerA.handleFetch(request(help));
		expect(assetOutcome?.response.status).toBe(503);
		expect(assetOutcome?.checkForUpdate).toBeUndefined();
	}
	const workerB = scope.createWorker(b.manifest);
	await workerB.install();
	await workerB.activate();
	scope.publish(null);
	expect(
		await (await workerB.handleFetch(request('/data', { navigate: true })))?.response.text()
	).toBe('shell b');
});

test('PWA-CACHE-3: the first active release leaves a waiting release bundle on the network path', async () => {
	const scope = fakeOrigin();
	const a = buildRelease('a');
	const b = buildRelease('b');
	const workerA = scope.createWorker(a.manifest);
	scope.publish(a.contents);
	await workerA.install();
	await workerA.activate();

	scope.publish(b.contents);
	await scope.createWorker(b.manifest).install();
	const waitingCache = scope.memory.named.get(generation('b'));
	expect(await (await waitingCache?.match(phaseKey))?.text()).toBe('candidate');
	scope.publish(null);

	const waitingBundle = request(b.manifest.shellScript);
	const result = await workerA.handleFetch(waitingBundle);
	expect(scope.forwarded).toEqual([waitingBundle]);
	expect(result?.response.status).toBe(503);
	expect(result?.response.headers.get('cross-origin-opener-policy')).toBe('same-origin');
	expect(result?.response.headers.get('cross-origin-embedder-policy')).toBe('require-corp');
	expect(result?.response.headers.get('cross-origin-resource-policy')).toBe('same-origin');
});

test.each([true, false])(
	'PWA-CACHE-3: old documents may fetch exact predecessor bundles with metadata available: %s',
	async (metadataAvailable) => {
		const scope = fakeOrigin();
		const a = buildRelease('a');
		const b = buildRelease('b');
		const c = buildRelease('c');
		const workerA = scope.createWorker(a.manifest, metadataAvailable);
		scope.publish(a.contents);
		await workerA.install();
		await workerA.activate();
		const workerB = scope.createWorker(b.manifest, metadataAvailable);
		scope.publish(b.contents);
		await workerB.install();
		await workerB.activate();
		const workerC = scope.createWorker(c.manifest, metadataAvailable);
		scope.publish(c.contents);
		await workerC.install();
		await workerC.activate();
		if (!metadataAvailable) {
			expect(await scope.memory.keys()).toContain(generation('a'));
			await scope.memory.delete(metadataName);
		}
		scope.publish(null);
		const fallback = await workerC.handleFetch(request(b.manifest.shellScript));
		expect(await fallback?.response.text()).toBe('entry b');
		expect(fallback?.response.headers.get('cross-origin-embedder-policy')).toBe('require-corp');
		const older = await workerC.handleFetch(request(a.manifest.shellScript));
		expect(older?.response.status).toBe(metadataAvailable ? 503 : 200);
		for (const path of [`${b.manifest.shellScript}?v=old`, `${help}?v=bbbbbbbbbbbb`]) {
			expect((await workerC.handleFetch(request(path)))?.response.status).toBe(503);
		}
		expect(
			await (await workerC.handleFetch(request('/help', { navigate: true })))?.response.text()
		).toBe('shell c');
	}
);

test('PWA-UPDATE-2: the worker accepts only the defined release query and activation message shapes', () => {
	expect(readReleaseRequest({ type: 'GET_RELEASE' })).toEqual({ type: 'GET_RELEASE' });
	const exact = { type: 'SKIP_WAITING', release: 'a'.repeat(64) } as const;
	expect(readReleaseRequest(exact)).toEqual(exact);
	for (const extra of [
		null,
		{ type: 'GET_RELEASE', release: 'a' },
		{ ...exact, other: true },
		{ type: 'SKIP_WAITING' }
	]) {
		expect(readReleaseRequest(extra)).toBeNull();
	}
});
