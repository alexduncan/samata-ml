/// <reference lib="webworker" />

import type { PrecacheManifest } from './common/pwa/manifest';
import { readReleaseRequest, type ActivationReply, type ReleaseReply } from './common/pwa/protocol';
import { createReleaseCache } from './common/pwa/release-cache';

declare const SAMATA_PWA_MANIFEST: PrecacheManifest;

const worker = globalThis as unknown as ServiceWorkerGlobalScope;
const { origin } = worker.location;
const release = SAMATA_PWA_MANIFEST.token;
const cache = createReleaseCache(SAMATA_PWA_MANIFEST, {
	origin,
	caches: worker.caches,
	fetch: (input, init) => worker.fetch(input, init),
	locks: worker.navigator.locks
});

worker.addEventListener('install', (event) => {
	event.waitUntil(cache.install());
});

worker.addEventListener('activate', (event) => {
	event.waitUntil(cache.activate());
});

worker.addEventListener('fetch', (event) => {
	const result = cache.handleFetch(event.request);
	if (!result) return;
	event.respondWith(result.then(({ response }) => response));
	event.waitUntil(
		result.then(async ({ checkForUpdate }) => {
			if (checkForUpdate) await worker.registration.update().catch(() => undefined);
		})
	);
});

worker.addEventListener('message', (event) => {
	const { source } = event;
	const port = event.ports[0];
	const message = readReleaseRequest(event.data);
	if (!message || !port || !source || !('type' in source) || source.type !== 'window') return;
	if (new URL(source.url).origin !== origin) return;

	if (message.type === 'GET_RELEASE') {
		port.postMessage({ release } satisfies ReleaseReply);
		port.close();
	} else if (message.release === release) {
		event.waitUntil(
			(async () => {
				const result = await requestActivation(source.id);
				port.postMessage({ result } satisfies ActivationReply);
				port.close();
			})()
		);
	}
});

async function requestActivation(sourceId: string): Promise<ActivationReply['result']> {
	try {
		const windows = await worker.clients.matchAll({
			type: 'window',
			includeUncontrolled: true
		});
		if (
			windows.some(
				(client) => client.id !== sourceId && new URL(client.url).origin === origin
			)
		) {
			return 'deferred';
		}
		await worker.skipWaiting();
		return 'accepted';
	} catch {
		return 'deferred';
	}
}
