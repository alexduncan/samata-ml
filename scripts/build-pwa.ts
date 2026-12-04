import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
	RELEASE_META_NAME,
	type PrecacheEntry,
	type PrecacheManifest
} from '../src/common/pwa/manifest';
import { SRC_DIR } from './config';
import { parseHeadersFile, resolveHeaders } from './headers-file';

const EXCLUDED_PATHS = new Set([
	'/release.json',
	'/robots.txt',
	'/runtime.worker.js',
	'/sw.js',
	'/_headers',
	'/_redirects',
	'/_routes.json',
	'/_worker.js',
	'/__checkout',
	'/__hmr'
]);

function isPrecachePath(url: string): boolean {
	return (
		!EXCLUDED_PATHS.has(url) &&
		!url.endsWith('.map') &&
		!url.split('/').some((part) => part.startsWith('.'))
	);
}

function deployedUrl(file: string): string {
	return `/${file.split(path.sep).map(encodeURIComponent).join('/')}`;
}

function versionFor(
	url: string,
	digest: Buffer,
	contentIndexVersion: string,
	datasetsIndexVersion: string
): string | undefined {
	if (/^\/content\/[^/]+\/[^/]+\/index\.json$/.test(url)) return contentIndexVersion;
	if (url === '/datasets/index.json') return datasetsIndexVersion;
	if (
		/^\/content\/.*\.(?:html|svg)$/.test(url) ||
		/^\/datasets\/[^/]+\/(?:descriptor\.json|datasheet\.html|data\.csv)$/.test(url)
	) {
		return digest.toString('hex').slice(0, 12);
	}
}

function integrity(digest: Buffer): string {
	return `sha256-${digest.toString('base64')}`;
}

/** Produces the release token and classic worker once all other output bytes are final. */
export async function buildPwa(options: {
	outDir: string;
	renderedHeaders: string;
	contentIndexVersion: string;
	datasetsIndexVersion: string;
	jsUrl: string;
	cssUrl: string;
}): Promise<void> {
	const { outDir, contentIndexVersion, datasetsIndexVersion } = options;
	const result = await Bun.build({
		entrypoints: [path.join(SRC_DIR, 'sw.ts')],
		target: 'browser',
		format: 'iife',
		minify: true
	});
	const artifact = result.outputs[0];
	if (!result.success || !artifact || result.outputs.length !== 1) {
		throw new Error('Expected one classic Service Worker build output');
	}
	const worker = await artifact.text();

	const glob = new Bun.Glob('**/*');
	const files = [...glob.scanSync({ cwd: outDir, onlyFiles: true, dot: true })];
	const entries: PrecacheEntry[] = [];
	for (const file of files) {
		const url = deployedUrl(file);
		if (!isPrecachePath(url)) continue;
		const digest = createHash('sha256')
			.update(await readFile(path.join(outDir, file)))
			.digest();
		const version = versionFor(url, digest, contentIndexVersion, datasetsIndexVersion);
		entries.push({
			path: url,
			integrity: integrity(digest),
			aliases: version ? [`${url}?v=${version}`] : []
		});
	}
	entries.sort((first, second) => {
		if (first.path === second.path) return 0;
		return first.path < second.path ? -1 : 1;
	});

	const csp = resolveHeaders(parseHeadersFile(options.renderedHeaders), '/index.html').get(
		'content-security-policy'
	);
	if (!csp) throw new Error('The production app shell must have a Content Security Policy');
	const token = createHash('sha256')
		.update(JSON.stringify(entries))
		.update('\0')
		.update(options.renderedHeaders)
		.update('\0')
		.update(worker)
		.digest('hex');
	const shellPath = path.join(outDir, 'index.html');
	const shell = await readFile(shellPath, 'utf8');
	const taggedShell = shell.replace(
		'</head>',
		`\t\t<meta name="${RELEASE_META_NAME}" content="${token}" />\n\t</head>`
	);
	if (taggedShell === shell) throw new Error('The production app shell must have a head element');
	const shellIntegrity = integrity(createHash('sha256').update(taggedShell).digest());
	const manifest: PrecacheManifest = {
		token,
		entries: entries.map((entry) =>
			entry.path === '/index.html' ? { ...entry, integrity: shellIntegrity } : entry
		),
		shellScript: options.jsUrl,
		shellStyle: options.cssUrl,
		csp
	};
	await writeFile(shellPath, taggedShell, 'utf8');
	await writeFile(
		path.join(outDir, 'sw.js'),
		`const SAMATA_PWA_MANIFEST = ${JSON.stringify(manifest)};\n${worker}`,
		'utf8'
	);
}
