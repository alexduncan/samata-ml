import { test } from '@playwright/test';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { isPathInside } from '../../../scripts/filesystem';
import { parseHeadersFile, resolveHeaders } from '../../../scripts/headers-file';
import { CHECKOUT_ROOT } from '../../../scripts/ports';
import { contentTypeFromPath } from '../../../scripts/static-server';

const run = promisify(execFile);
const loopback = '127.0.0.1';
const oldDocumentPath = '/pwa-stale-document.html';

async function loadRelease(directory: string) {
	const shell = await readFile(path.join(directory, 'index.html'), 'utf8');
	const token = /<meta name="samata-pwa-release" content="([a-f0-9]{64})"/.exec(shell)?.[1];
	const script = /<script type="module" src="(\/bundles\/[^"]+)"/.exec(shell)?.[1];
	if (!token || !script)
		throw new Error(`The release at ${directory} is missing its shell identity`);
	const headers = parseHeadersFile(await readFile(path.join(directory, '_headers'), 'utf8'));
	return { directory, token, script, headers };
}

type Release = Awaited<ReturnType<typeof loadRelease>>;

async function listenForRelease(
	resolve: (pathname: string) => { release: Release; asset: string }
) {
	async function serve(request: IncomingMessage, response: ServerResponse): Promise<void> {
		const pathname = new URL(request.url ?? '/', `http://${loopback}`).pathname;
		const { release, asset } = resolve(pathname);
		let filename = path.resolve(release.directory, `.${decodeURIComponent(asset)}`);
		if (!isPathInside(release.directory, filename)) {
			response.writeHead(403).end();
			return;
		}
		let bytes: Buffer;
		try {
			bytes = await readFile(filename);
		} catch (error) {
			const code = (error as NodeJS.ErrnoException).code;
			if (code !== 'ENOENT' && code !== 'EISDIR') throw error;
			if (path.extname(asset)) {
				response.writeHead(404).end('Not Found');
				return;
			}
			filename = path.join(release.directory, 'index.html');
			bytes = await readFile(filename);
		}
		const headers = resolveHeaders(release.headers, pathname);
		headers.set('Content-Type', contentTypeFromPath(filename));
		headers.set('Content-Length', String(bytes.byteLength));
		response.writeHead(200, Object.fromEntries(headers));
		response.end(request.method === 'HEAD' ? undefined : bytes);
	}

	const server = createServer((request, response) => {
		void serve(request, response).catch((error: unknown) => {
			if (!response.headersSent) response.writeHead(500);
			response.end(String(error));
		});
	});
	await new Promise<void>((ready, reject) => {
		server.once('error', reject);
		server.listen(0, loopback, () => {
			server.off('error', reject);
			ready();
		});
	});
	const address = server.address();
	if (!address || typeof address === 'string') throw new Error('Missing fixture listen address');
	return {
		url: `http://${loopback}:${address.port}`,
		close(): Promise<void> {
			return new Promise<void>((resolve, reject) => {
				server.close((error) => (error ? reject(error) : resolve()));
				server.closeAllConnections();
			});
		}
	};
}

/** Serves the current dist with a valid Service Worker context for production console audits. */
export const trustedProductionTest = test.extend({
	baseURL: async ({}, use) => {
		const release = await loadRelease(path.join(CHECKOUT_ROOT, 'dist'));
		const server = await listenForRelease((pathname) => ({
			release,
			asset: pathname === '/' ? '/index.html' : pathname
		}));
		try {
			await use(server.url);
		} finally {
			await server.close();
		}
	}
});

/** Delivers two complete production releases on an isolated, trustworthy loopback origin. */
export async function launchReleaseOrigin() {
	const output = await mkdtemp(path.join(tmpdir(), 'samata-pwa-browser-'));
	try {
		await run(
			'bun',
			[path.join(CHECKOUT_ROOT, 'tests/fixtures/pwa/build-releases.ts'), output],
			{
				cwd: CHECKOUT_ROOT,
				timeout: 80_000
			}
		);
		const releases = {
			a: await loadRelease(path.join(output, 'a')),
			b: await loadRelease(path.join(output, 'b'))
		};
		let current = releases.a;
		let workerOverride: Release | undefined;
		let serveOldDocument = false;
		const requested: string[] = [];

		const server = await listenForRelease((pathname) => {
			requested.push(pathname);
			const stale = pathname === oldDocumentPath && serveOldDocument;
			if (stale) serveOldDocument = false;
			return {
				release: stale
					? releases.a
					: pathname === '/sw.js'
						? (workerOverride ?? current)
						: current,
				asset: pathname === '/' || pathname === oldDocumentPath ? '/index.html' : pathname
			};
		});
		return {
			url: server.url,
			releases,
			requests: requested as readonly string[],
			oldDocumentPath,
			publish(name: keyof typeof releases): void {
				current = releases[name];
				workerOverride = undefined;
			},
			servePreviousDocumentOnce(): void {
				serveOldDocument = true;
			},
			offerWorkerWithoutItsFiles(name: keyof typeof releases): void {
				workerOverride = releases[name];
			},
			async close(): Promise<void> {
				try {
					await server.close();
				} finally {
					await rm(output, { recursive: true, force: true });
				}
			}
		};
	} catch (error) {
		await rm(output, { recursive: true, force: true });
		throw error;
	}
}
