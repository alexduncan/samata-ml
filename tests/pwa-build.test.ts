import { afterAll, beforeAll, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
	buildDevBundle,
	buildProductionBundle,
	computeContentIndexVersion
} from '../scripts/build-assets';
import { buildPwa } from '../scripts/build-pwa';
import { ROOT_DIR } from '../scripts/config';
import { parseHeadersFile, resolveHeaders } from '../scripts/headers-file';
import { TEST_BUILD_CONSTANTS } from '../scripts/build-constants';
import type { PrecacheManifest } from '../src/common/pwa/manifest';

let fixtureRoot: string;
let output: string;
let worker: string;
let manifest: PrecacheManifest;

async function readManifest(directory: string): Promise<PrecacheManifest> {
	const script = await readFile(path.join(directory, 'sw.js'), 'utf8');
	const header = /^const SAMATA_PWA_MANIFEST = (.*);\n/.exec(script)?.[1];
	if (!header) throw new Error('Production Service Worker is missing its release data');
	return JSON.parse(header) as PrecacheManifest;
}

beforeAll(async () => {
	fixtureRoot = await mkdtemp(path.join(tmpdir(), 'samata-pwa-build-'));
	output = path.join(fixtureRoot, 'build');
	await buildProductionBundle({ outDir: output });
	worker = await readFile(path.join(output, 'sw.js'), 'utf8');
	manifest = await readManifest(output);
}, 60_000);

afterAll(async () => {
	if (fixtureRoot) await rm(fixtureRoot, { recursive: true, force: true });
});

test('PWA-CACHE-1: the classic worker pins the sorted published bytes and linked shell', async () => {
	expect(manifest.token).toMatch(/^[a-f0-9]{64}$/);
	const paths = manifest.entries.map((entry) => entry.path);
	expect(paths).toEqual([...new Set(paths)].sort());
	expect(paths).toEqual(
		expect.arrayContaining([
			'/index.html',
			manifest.shellScript,
			manifest.shellStyle,
			'/manifest.webmanifest',
			'/icons/icon-maskable-512.png',
			'/assets/logistic-regression.svg',
			'/content/en/help/index.html',
			'/datasets/index.json'
		])
	);
	expect(paths.filter((file) => file.endsWith('/data.csv'))).toHaveLength(8);
	expect(paths.filter((file) => /\/bundles\/.*\.worker\./.test(file))).toHaveLength(3);
	expect(paths.some((file) => file.startsWith('/web-ml/') && file.endsWith('.wasm'))).toBe(true);
	for (const exclude of [
		'/release.json',
		'/robots.txt',
		'/_headers',
		'/sw.js',
		'/runtime.worker.js'
	]) {
		expect(paths).not.toContain(exclude);
	}
	expect(paths.some((file) => file.endsWith('.map'))).toBe(false);
	for (const entry of manifest.entries) {
		const bytes = await readFile(path.join(output, decodeURIComponent(entry.path.slice(1))));
		expect(entry.integrity, entry.path).toBe(
			`sha256-${createHash('sha256').update(bytes).digest('base64')}`
		);
	}
	const html = await readFile(path.join(output, 'index.html'), 'utf8');
	expect(html).toContain(`<meta name="samata-pwa-release" content="${manifest.token}" />`);
	expect(html).toContain(`href="${manifest.shellStyle}"`);
	expect(html).toContain(`src="${manifest.shellScript}"`);
	expect(worker).not.toMatch(/^\s*(?:import|export)\s/m);

	const headers = parseHeadersFile(await readFile(path.join(output, '_headers'), 'utf8'));
	for (const request of ['/index.html', '/sw.js', '/release.json']) {
		expect(resolveHeaders(headers, request).get('cache-control')).toBe(
			'public, max-age=0, must-revalidate'
		);
	}
	expect(resolveHeaders(headers, '/index.html').get('content-security-policy')).toBe(
		manifest.csp
	);
});

test('PWA-CACHE-1: exact versioned aliases match the published content and dataset URLs', async () => {
	const byPath = new Map(manifest.entries.map((entry) => [entry.path, entry]));
	const localesContentVersion = await computeContentIndexVersion(output);
	for (const request of ['/content/en/help/index.json', '/content/en/pages/index.json']) {
		expect(byPath.get(request)?.aliases).toEqual([`${request}?v=${localesContentVersion}`]);
	}
	const content = JSON.parse(
		await readFile(path.join(output, 'content/en/help/index.json'), 'utf8')
	) as {
		entries: { url: string }[];
	};
	const datasetIndexBytes = await readFile(path.join(output, 'datasets/index.json'));
	const datasetsVersion = createHash('sha256')
		.update(datasetIndexBytes)
		.digest('hex')
		.slice(0, 12);
	expect(byPath.get('/datasets/index.json')?.aliases).toEqual([
		`/datasets/index.json?v=${datasetsVersion}`
	]);
	const datasets = JSON.parse(datasetIndexBytes.toString()) as {
		entries: { descriptorUrl: string }[];
	};
	const check = (url: string) => {
		const physical = new URL(url, 'https://samata.test').pathname;
		expect(byPath.get(physical)?.aliases, physical).toEqual([url]);
	};
	for (const { url } of content.entries) check(url);
	for (const { descriptorUrl } of datasets.entries) {
		check(descriptorUrl);
		const descriptor = JSON.parse(
			await readFile(path.join(output, descriptorUrl.split('?')[0]!.slice(1)), 'utf8')
		) as { files: { csv: string; datasheet: string; csvOrigin: 'remote' | 'bundled' } };
		check(descriptor.files.datasheet);
		if (descriptor.files.csvOrigin === 'bundled') check(descriptor.files.csv);
		else
			expect(
				manifest.entries.some(({ path, aliases }) =>
					[path, ...aliases].includes(descriptor.files.csv)
				)
			).toBe(false);
	}
	const figureHtml = await readFile(
		path.join(output, 'content/en/help/concepts/sigmoid.html'),
		'utf8'
	);
	const figureUrl = /src="([^"]+\.svg\?v=[0-9a-f]{12})"/.exec(figureHtml)?.[1];
	if (!figureUrl) throw new Error('Expected the compiled Help figure URL');
	check(figureUrl);
	expect(byPath.get('/icons/favicon.svg')?.aliases).toEqual([]);
});

test('PWA-CACHE-1: rebuilding in a different directory is deterministic and development removes the worker', async () => {
	const second = path.join(fixtureRoot, 'deterministic');
	await buildProductionBundle({ outDir: second });
	expect(await readFile(path.join(second, 'sw.js'), 'utf8')).toBe(worker);
	await buildDevBundle({ outDir: second });
	expect(await Bun.file(path.join(second, 'sw.js')).exists()).toBe(false);
	expect(await readFile(path.join(second, 'index.html'), 'utf8')).not.toContain(
		'samata-pwa-release'
	);
	expect(TEST_BUILD_CONSTANTS.PWA_ENABLED).toBe(false);
});

test('PWA-CACHE-2: a production worker-only change rotates the release token', async () => {
	const customEntry = path.join(fixtureRoot, 'training.worker.ts');
	const originalEntry = path.join(ROOT_DIR, 'src/features/models/training/training.worker.ts');
	await writeFile(
		customEntry,
		`import ${JSON.stringify(originalEntry)};\nconsole.info('worker-only-change');\n`
	);
	const variant = path.join(fixtureRoot, 'variant');
	await buildProductionBundle({ outDir: variant, workerEntrypoints: { training: customEntry } });
	const changed = await readManifest(variant);
	expect(changed.token).not.toBe(manifest.token);
	const storageWorker = (data: PrecacheManifest) =>
		data.entries.find((entry) => entry.path.startsWith('/bundles/storage.worker.'));
	expect(storageWorker(changed)).toEqual(storageWorker(manifest));
});

test('PWA-CACHE-2: the effective serving policy contributes to release identity', async () => {
	const shell = await readFile(path.join(output, 'index.html'), 'utf8');
	const directory = path.join(fixtureRoot, 'headers-variant');
	await cp(output, directory, { recursive: true });
	const baselineHeaders = await readFile(path.join(output, '_headers'), 'utf8');
	const opts = {
		outDir: directory,
		contentIndexVersion: '',
		datasetsIndexVersion: '',
		jsUrl: manifest.shellScript,
		cssUrl: manifest.shellStyle
	};
	await writeFile(
		path.join(directory, 'index.html'),
		shell.replace(/^\s*<meta name="samata-pwa-release"[^>]+>\n/m, '\n')
	);
	const cleanShell = await readFile(path.join(directory, 'index.html'), 'utf8');
	await buildPwa({ ...opts, renderedHeaders: baselineHeaders });
	const original = await readManifest(directory);
	await writeFile(path.join(directory, 'index.html'), cleanShell);
	await buildPwa({
		...opts,
		renderedHeaders: baselineHeaders.replace('no-referrer', 'same-origin')
	});
	const changed = await readManifest(directory);
	expect(changed.token).not.toBe(original.token);
	expect(changed.entries.filter((entry) => entry.path !== '/index.html')).toEqual(
		original.entries.filter((entry) => entry.path !== '/index.html')
	);
});
