import { RELEASE_TOKEN_PATTERN, type PrecacheEntry, type PrecacheManifest } from './manifest';

const CACHE_PREFIX = 'samata-ml-pwa-release-';
const METADATA_CACHE = 'samata-ml-pwa-metadata';
const CACHE_LOCK = 'samata-ml-pwa-cache';
const SHELL_PATH = '/index.html';
const MAX_DOWNLOADS = 4;
const REPAIR_TIMEOUT_MS = 8_000;
const CONTROL_PATHS = new Set(['/release.json', '/__checkout', '/__hmr', '/sw.js']);
const HASHED_BUNDLE =
	/^\/bundles\/(?:[^/]+\.[a-f0-9]{10}\.(?:js|css)|chunks\/[^/]+-[a-zA-Z0-9]{8,}\.js)$/;
const ISOLATION_HEADERS = {
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Embedder-Policy': 'require-corp',
	'Cross-Origin-Resource-Policy': 'same-origin'
};

type GenerationPhase = 'candidate' | 'activated';
type ActivationRecord = { current: string; previous: string | null };
type FetchResult = { response: Response; checkForUpdate?: true };

/** Worker-side browser capabilities used to install and serve a release. */
export interface ReleaseCacheEnvironment {
	/** Origin of this root-scoped worker. */
	origin: string;
	/** Cache Storage belonging to that origin. */
	caches: CacheStorage;
	/** Fetch implementation in the worker's global scope. */
	fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
	/** Web Locks manager when the browser exposes worker-side coordination. */
	locks?: LockManager;
}

function isExtensionless(pathname: string): boolean {
	// Match the static server's path.extname rule for the last non-empty segment.
	const last = pathname.replace(/\/+$/, '').split('/').at(-1) ?? '';
	return last.lastIndexOf('.') <= 0;
}

function unavailable(): Response {
	return new Response('Reconnect to the internet, then close and reopen samatā.ml.', {
		status: 503,
		headers: {
			...ISOLATION_HEADERS,
			'Content-Type': 'text/plain; charset=utf-8',
			'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
			'Cache-Control': 'no-store'
		}
	});
}

function isReleaseToken(value: unknown): value is string {
	return typeof value === 'string' && RELEASE_TOKEN_PATTERN.test(value);
}

async function withGenerationLock<T>(
	locks: LockManager | undefined,
	action: (locked: boolean) => Promise<T>
): Promise<T> {
	if (!locks) return action(false);
	let entered = false;
	try {
		return await locks.request(CACHE_LOCK, () => {
			entered = true;
			return action(true);
		});
	} catch (error) {
		if (entered) throw error;
		return action(false);
	}
}

/** Installs immutable release files, retains safe predecessors and routes exact pinned requests. */
export function createReleaseCache(manifest: PrecacheManifest, env: ReleaseCacheEnvironment) {
	const cacheName = CACHE_PREFIX + manifest.token;
	const absolute = (url: string) => new URL(url, env.origin).href;
	const completionKey = absolute('/.samata-pwa/complete');
	const activationKey = absolute('/.samata-pwa/active');
	const byKey = new Map<string, PrecacheEntry>();
	for (const entry of manifest.entries) {
		byKey.set(entry.path, entry);
		for (const alias of entry.aliases) byKey.set(alias, entry);
	}
	const shellEntries = [SHELL_PATH, manifest.shellScript, manifest.shellStyle].map((path) => {
		const entry = byKey.get(path);
		if (!entry) throw new Error(`The offline shell is missing ${path}`);
		return entry;
	});

	async function generationPhase(name: string): Promise<GenerationPhase | null> {
		const response = await env.caches.match(completionKey, { cacheName: name });
		const phase = await response?.text();
		return phase === 'candidate' || phase === 'activated' ? phase : null;
	}

	async function activationRecord(): Promise<ActivationRecord | null> {
		const response = await env.caches.match(activationKey, { cacheName: METADATA_CACHE });
		if (!response) return null;
		const value: unknown = await response.json();
		if (
			!value ||
			typeof value !== 'object' ||
			!('current' in value) ||
			!isReleaseToken(value.current) ||
			!('previous' in value) ||
			(value.previous !== null && !isReleaseToken(value.previous))
		) {
			return null;
		}
		return { current: value.current, previous: value.previous };
	}

	function validResponse(entry: PrecacheEntry, response: Response): boolean {
		if (response.status !== 200 || response.redirected) return false;
		if (!/\.(?:html|js)$/.test(entry.path)) return true;
		return (
			response.headers.get('content-security-policy') === manifest.csp &&
			Object.entries(ISOLATION_HEADERS).every(
				([name, value]) => response.headers.get(name) === value
			)
		);
	}

	async function matchesIntegrity(entry: PrecacheEntry, response: Response): Promise<boolean> {
		const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
		return entry.integrity === `sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}`;
	}

	async function download(entry: PrecacheEntry, signal: AbortSignal): Promise<Response> {
		const response = await env.fetch(absolute(entry.path), {
			cache: 'reload',
			mode: 'same-origin',
			credentials: 'omit',
			redirect: 'error',
			integrity: entry.integrity,
			priority: 'low',
			signal
		});
		if (!validResponse(entry, response)) {
			throw new Error(`Invalid offline response for ${entry.path}`);
		}
		return response;
	}

	async function installGeneration(): Promise<void> {
		const previousPhase = await generationPhase(cacheName);
		const cache = await env.caches.open(cacheName);
		const cancellation = new AbortController();
		let next = 0;

		async function downloadFiles() {
			try {
				while (!cancellation.signal.aborted) {
					const entry = manifest.entries[next++];
					if (!entry) return;
					const key = absolute(entry.path);
					const existing = previousPhase ? await cache.match(key) : undefined;
					if (
						existing &&
						validResponse(entry, existing) &&
						(await matchesIntegrity(entry, existing))
					) {
						continue;
					}
					await cache.put(key, await download(entry, cancellation.signal));
				}
			} catch (error) {
				cancellation.abort();
				throw error;
			}
		}

		try {
			const results = await Promise.allSettled(
				Array.from({ length: MAX_DOWNLOADS }, () => downloadFiles())
			);
			const failed = results.find((result) => result.status === 'rejected');
			if (failed) throw failed.reason;
			await cache.put(completionKey, new Response('candidate'));
		} catch (error) {
			// A repeated install must preserve any previously usable bytes for the same token.
			if (!previousPhase) await env.caches.delete(cacheName);
			throw error;
		}
	}

	function generationNames(names: readonly string[]): string[] {
		return names.filter(
			(name) =>
				name.startsWith(CACHE_PREFIX) && isReleaseToken(name.slice(CACHE_PREFIX.length))
		);
	}

	async function activateGeneration(locked: boolean): Promise<void> {
		try {
			if (!(await generationPhase(cacheName))) return;
			const cache = await env.caches.open(cacheName);
			await cache.put(completionKey, new Response('activated'));
			const record = await activationRecord();
			const current = manifest.token;
			const previous =
				record?.current === current ? record.previous : (record?.current ?? null);
			const metadata = await env.caches.open(METADATA_CACHE);
			await metadata.put(activationKey, Response.json({ current, previous }));

			if (!locked || !previous) return;
			for (const name of generationNames(await env.caches.keys())) {
				if (name !== cacheName && name !== CACHE_PREFIX + previous) {
					if ((await generationPhase(name)) === 'activated')
						await env.caches.delete(name);
				}
			}
		} catch {
			// Retain generations when Cache Storage cannot establish a dependable activation record.
		}
	}

	async function activeResponse(entry: PrecacheEntry): Promise<Response> {
		const key = absolute(entry.path);
		const cached = await env.caches.match(key, { cacheName });
		if (cached && validResponse(entry, cached)) return cached;

		const cancellation = new AbortController();
		const timeout = setTimeout(() => cancellation.abort(), REPAIR_TIMEOUT_MS);
		try {
			const response = await download(entry, cancellation.signal);
			const cache = await env.caches.open(cacheName);
			await cache.put(key, response.clone());
			return response;
		} finally {
			clearTimeout(timeout);
		}
	}

	async function predecessorBundle(pathname: string): Promise<Response | undefined> {
		const record = await activationRecord().catch(() => null);
		const predecessor = record?.current === manifest.token ? record.previous : undefined;
		if (predecessor === null) return;
		const names =
			predecessor === undefined
				? generationNames(await env.caches.keys())
				: [CACHE_PREFIX + predecessor];
		for (const name of names) {
			if (name === cacheName || !(await generationPhase(name))) continue;
			const response = await env.caches.match(absolute(pathname), { cacheName: name });
			if (response) return response;
		}
	}

	async function shellResponse(): Promise<FetchResult> {
		try {
			const [response] = await Promise.all(shellEntries.map(activeResponse));
			return { response: response! };
		} catch {
			return { response: unavailable(), checkForUpdate: true };
		}
	}

	async function resourceResponse(request: Request, key: string): Promise<FetchResult> {
		try {
			const entry = byKey.get(key);
			if (entry) return { response: await activeResponse(entry) };
			if (HASHED_BUNDLE.test(key)) {
				const response = await predecessorBundle(key).catch(() => undefined);
				if (response) return { response };
			}
			return { response: await env.fetch(request) };
		} catch {
			return { response: unavailable() };
		}
	}

	return {
		install: () => withGenerationLock(env.locks, installGeneration),
		activate: () => withGenerationLock(env.locks, activateGeneration),
		handleFetch(request: Request): Promise<FetchResult> | undefined {
			const url = new URL(request.url);
			if (
				request.method !== 'GET' ||
				url.origin !== env.origin ||
				request.headers.has('range') ||
				CONTROL_PATHS.has(url.pathname)
			) {
				return;
			}
			const key = url.href.slice(url.origin.length).split('#', 1)[0]!;
			if (
				request.mode === 'navigate' &&
				(isExtensionless(url.pathname) || key === SHELL_PATH)
			) {
				return shellResponse();
			}
			return resourceResponse(request, key);
		}
	};
}
