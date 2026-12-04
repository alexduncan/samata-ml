import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildContent, ContentValidationError } from '../scripts/build-content';
import { processHelpFigure } from '../scripts/help/svg-figures';
import { contentTypeFromPath, serveStaticFile } from '../scripts/static-server';
import type { ContentIndex, HelpDocType } from '../src/types/content';

const FIXTURES_DIR = path.resolve(import.meta.dir, 'fixtures', 'content');
const tempDirs: string[] = [];

function makeTempDir(prefix = 'samata-build-content-'): string {
	const dir = mkdtempSync(path.join(tmpdir(), prefix));
	tempDirs.push(dir);
	return dir;
}

function sha256Prefix12(content: string): string {
	return new Bun.CryptoHasher('sha256').update(content).digest('hex').slice(0, 12);
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop()!;
		rmSync(dir, { recursive: true, force: true });
	}
});

describe('Content build pipeline', () => {
	it('CNT-B-1: builds fragments and deterministic versioned index.json for valid en fixture', async () => {
		const outDir1 = makeTempDir();
		const outDir2 = makeTempDir();
		const fixture = path.join(FIXTURES_DIR, 'valid-en');

		const report = await buildContent(outDir1, { contentDir: fixture, locales: ['en'] });
		expect(report.locales.en).toEqual({
			pages: { total: 2, fallbacks: 0 },
			models: { total: 2, fallbacks: 0 },
			glossary: { total: 0, fallbacks: 0 },
			help: { total: 16, fallbacks: 0 }
		});

		const pagesIndexRaw1 = readFileSync(
			path.join(outDir1, 'content', 'en', 'pages', 'index.json'),
			'utf8'
		);
		const modelsIndexRaw1 = readFileSync(
			path.join(outDir1, 'content', 'en', 'models', 'index.json'),
			'utf8'
		);
		const glossaryIndexRaw1 = readFileSync(
			path.join(outDir1, 'content', 'en', 'glossary', 'index.json'),
			'utf8'
		);

		const pagesIndex = JSON.parse(pagesIndexRaw1) as ContentIndex<'pages'>;
		const modelsIndex = JSON.parse(modelsIndexRaw1) as ContentIndex<'models'>;
		const glossaryIndex = JSON.parse(glossaryIndexRaw1) as ContentIndex<'glossary'>;

		expect(pagesIndex.version).toBe(1);
		expect(pagesIndex.locale).toBe('en');
		expect(pagesIndex.domain).toBe('pages');
		expect(pagesIndex.entries.map((e) => e.id)).toEqual(['about', 'privacy-policy']);
		const helpIndex = readHelpIndex(outDir1, 'en');
		expect(helpIndex.entries.map(({ path }) => path)).toEqual([
			'/help',
			'/help/concepts',
			'/help/concepts/prior-probability',
			'/help/configure-model',
			'/help/inspect-data',
			'/help/metrics',
			'/help/metrics/balanced-accuracy',
			'/help/metrics/comparing-models',
			'/help/metrics/expected-calibration-error',
			'/help/metrics/instance-agreement',
			'/help/metrics/macro-f1',
			'/help/metrics/understanding-results',
			'/help/select-features',
			'/help/set-target',
			'/help/training-progress',
			'/help/training-setup'
		]);

		expect(modelsIndex.locale).toBe('en');
		expect(modelsIndex.entries.map((e) => e.id)).toEqual(['zebra', 'alpha']); // sorted by order (1, 5)

		expect(glossaryIndex).toEqual({
			version: 1,
			locale: 'en',
			domain: 'glossary',
			entries: []
		});

		for (const entry of [...pagesIndex.entries, ...modelsIndex.entries, ...helpIndex.entries]) {
			expect(entry.lang).toBe('en');
			const [urlPath, query] = entry.url.split('?');
			expect(urlPath).toStartWith('/content/en/');
			expect(query).toMatch(/^v=[0-9a-f]{12}$/);
			const htmlPath = path.join(outDir1, urlPath!.slice(1));
			expect(existsSync(htmlPath)).toBe(true);
			const html = readFileSync(htmlPath, 'utf8');
			expect(query).toBe(`v=${sha256Prefix12(html)}`);
		}

		await buildContent(outDir2, { contentDir: fixture, locales: ['en'] });
		expect(
			readFileSync(path.join(outDir2, 'content', 'en', 'pages', 'index.json'), 'utf8')
		).toBe(pagesIndexRaw1);
		expect(
			readFileSync(path.join(outDir2, 'content', 'en', 'models', 'index.json'), 'utf8')
		).toBe(modelsIndexRaw1);
		expect(
			readFileSync(path.join(outDir2, 'content', 'en', 'glossary', 'index.json'), 'utf8')
		).toBe(glossaryIndexRaw1);
		expect(readHelpIndex(outDir2, 'en')).toEqual(helpIndex);
	});

	it('CNT-B-2: collects and prints all validation errors and writes no index.json', async () => {
		const outDir = makeTempDir();
		const fixture = path.join(FIXTURES_DIR, 'invalid-all');
		const loggedErrors: string[] = [];
		const errSpy = spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
			loggedErrors.push(args.map(String).join(' '));
		});

		try {
			await expect(
				buildContent(outDir, { contentDir: fixture, locales: ['en'] })
			).rejects.toThrow(/Content build failed: \d+ error\(s\)/);
		} finally {
			errSpy.mockRestore();
		}

		const combined = loggedErrors.join('\n');
		expect(combined).toContain("unknown front matter key 'foo'");
		expect(combined).toContain("front matter 'order' must be an integer");
		expect(combined).toContain("front matter 'updated' must be a valid ISO calendar date");
		expect(combined).toContain("glossary entries require front matter 'description'");
		expect(combined).toContain("glossary 'related' cannot reference itself ('bad-term')");
		expect(combined).toContain("glossary 'related' references unknown entry 'missing-id'");
		expect(combined).toContain('invalid content filename "UpperCase.md"');
		expect(combined).toContain('subdirectories are not allowed');
		expect(combined).toContain("missing base-locale (en) page 'privacy-policy'");
		for (const routePath of [
			'/help',
			'/help/select-features',
			'/help/configure-model',
			'/help/training-setup'
		]) {
			expect(combined).toContain(
				`HELP-ROUTE-1: missing base-locale (en) Help article for '${routePath}'`
			);
		}
		expect(combined).toContain('unexpected entry under content root');

		expect(existsSync(path.join(outDir, 'content', 'en', 'pages', 'index.json'))).toBe(false);
		expect(existsSync(path.join(outDir, 'content', 'en', 'models', 'index.json'))).toBe(false);
		expect(existsSync(path.join(outDir, 'content', 'en', 'glossary', 'index.json'))).toBe(
			false
		);
	});

	it('CNT-B-5: supports multi-locale fallback, rejects orphan translations and locale-neutral overrides', async () => {
		const outDir = makeTempDir();
		const fixture = path.join(FIXTURES_DIR, 'valid-multi');

		const report = await buildContent(outDir, { contentDir: fixture, locales: ['en', 'fr'] });
		expect(report.locales.en?.pages).toEqual({ total: 2, fallbacks: 0 });
		expect(report.locales.fr?.pages).toEqual({ total: 2, fallbacks: 1 });
		expect(report.locales.fr?.help).toEqual({ total: 16, fallbacks: 16 });

		const enPages = JSON.parse(
			readFileSync(path.join(outDir, 'content', 'en', 'pages', 'index.json'), 'utf8')
		) as ContentIndex<'pages'>;
		const frPages = JSON.parse(
			readFileSync(path.join(outDir, 'content', 'fr', 'pages', 'index.json'), 'utf8')
		) as ContentIndex<'pages'>;

		expect(frPages.locale as string).toBe('fr');
		expect(frPages.entries.map((e) => e.id).sort()).toEqual(
			enPages.entries.map((e) => e.id).sort()
		);

		const frAbout = frPages.entries.find((e) => e.id === 'about')!;
		expect(frAbout.lang as string).toBe('fr');
		expect(frAbout.url).toStartWith('/content/fr/pages/about.html?v=');

		const enHelp = readHelpIndex(outDir, 'en').entries.find((e) => e.path === '/help')!;
		const frHelp = readHelpIndex(outDir, 'fr').entries.find((e) => e.path === '/help')!;
		expect(frHelp.lang).toBe('en');
		expect(frHelp.url).toBe(enHelp.url);

		// Missing fr/ directory completely succeeds with all entries falling back to en
		const noFrContentDir = makeTempDir('samata-no-fr-');
		cpSync(path.join(FIXTURES_DIR, 'valid-en'), noFrContentDir, { recursive: true });
		const noFrOut = makeTempDir();
		const noFrReport = await buildContent(noFrOut, {
			contentDir: noFrContentDir,
			locales: ['en', 'fr']
		});
		expect(noFrReport.locales.fr?.pages).toEqual({ total: 2, fallbacks: 2 });
		expect(noFrReport.locales.fr?.help).toEqual({ total: 16, fallbacks: 16 });

		// fr/pages/extra.md with no en file, and order in fr/models/*.md both fail
		const invalidFrDir = makeTempDir('samata-bad-fr-');
		cpSync(fixture, invalidFrDir, { recursive: true });
		writeFileSync(path.join(invalidFrDir, 'fr', 'pages', 'extra.md'), '# Extra\n\nOrphan.');
		mkdirSync(path.join(invalidFrDir, 'fr', 'models'), { recursive: true });
		writeFileSync(
			path.join(invalidFrDir, 'fr', 'models', 'logistic-regression.md'),
			'---\ntitle: Régression logistique\norder: 1\n---\n\nTexte.\n'
		);

		const frErrors: string[] = [];
		const errSpy = spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
			frErrors.push(args.map(String).join(' '));
		});
		try {
			await expect(
				buildContent(makeTempDir(), { contentDir: invalidFrDir, locales: ['en', 'fr'] })
			).rejects.toThrow(/Content build failed:/);
		} finally {
			errSpy.mockRestore();
		}
		const frMsg = frErrors.join('\n');
		expect(frMsg).toContain("translation 'extra' has no matching base-locale (en) entry");
		expect(frMsg).toContain("front matter 'order' is locale-neutral");
	});

	for (const [id, file, routePath] of [
		['WML-P1-ROUTE-1', 'configure-model.md', '/help/configure-model'],
		['WML-P2-ROUTE-1', 'training-setup.md', '/help/training-setup'],
		['MW-HELP-1', 'select-features.md', '/help/select-features'],
		['RF-HELP-1a', 'metrics/balanced-accuracy.md', '/help/metrics/balanced-accuracy'],
		['RF-HELP-1b', 'metrics/macro-f1.md', '/help/metrics/macro-f1'],
		[
			'RF-HELP-1c',
			'metrics/expected-calibration-error.md',
			'/help/metrics/expected-calibration-error'
		],
		['RF-HELP-1d', 'metrics/instance-agreement.md', '/help/metrics/instance-agreement'],
		['DOC-NAV-4', 'index.md', '/help']
	]) {
		it(`${id}: fails when the ${routePath} Help article is missing`, async () => {
			const contentDir = makeTempDir();
			cpSync(path.join(FIXTURES_DIR, 'valid-en'), contentDir, { recursive: true });
			rmSync(path.join(contentDir, 'en', 'help', file!));
			const errors: string[] = [];
			const errSpy = spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
				errors.push(args.map(String).join(' '));
			});
			try {
				await expect(
					buildContent(makeTempDir(), { contentDir, locales: ['en'] })
				).rejects.toThrow(/Content build failed:/);
			} finally {
				errSpy.mockRestore();
			}
			expect(errors.join('\n')).toContain(
				`HELP-ROUTE-1: missing base-locale (en) Help article for '${routePath}'`
			);
		});
	}

	it('static server serves .json and .csv with proper MIME types', async () => {
		expect(contentTypeFromPath('/content/en/pages/index.json')).toBe(
			'application/json; charset=utf-8'
		);
		expect(contentTypeFromPath('/datasets/iris/data.csv')).toBe('text/csv; charset=utf-8');

		const outDir = makeTempDir();
		await buildContent(outDir, {
			contentDir: path.join(FIXTURES_DIR, 'valid-en'),
			locales: ['en']
		});
		const response = await serveStaticFile({
			requestPath: '/content/en/pages/index.json',
			rootDir: outDir
		});
		expect(response.status).toBe(200);
		expect(response.headers.get('content-type')).toBe('application/json; charset=utf-8');
	});
});

function helpFixture(): string {
	const contentDir = makeTempDir();
	cpSync(path.join(FIXTURES_DIR, 'valid-en'), contentDir, { recursive: true });
	return contentDir;
}

function writeHelpArticle(
	contentDir: string,
	file: string,
	docType: HelpDocType,
	fields: Record<string, unknown> = {},
	body = 'Fixture prose.',
	locale = 'en'
): void {
	const filename = path.join(contentDir, locale, 'help', `${file}.md`);
	mkdirSync(path.dirname(filename), { recursive: true });
	const metadata = {
		title: 'Fixture title',
		description: 'Fixture description.',
		docType,
		...fields
	};
	const frontMatter = Object.entries(metadata)
		.map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
		.join('\n');
	writeFileSync(filename, `---\n${frontMatter}\n---\n\n${body}\n`);
}

async function helpDiagnostics(contentDir: string, locales = ['en']): Promise<readonly string[]> {
	return buildContent(makeTempDir(), { contentDir, locales, validateOnly: true }).then(
		() => {
			throw new Error('Invalid Help fixture unexpectedly compiled');
		},
		(error: unknown) => {
			if (!(error instanceof ContentValidationError)) throw error;
			return error.diagnostics;
		}
	);
}

function readHelpIndex(outDir: string, locale: string): ContentIndex<'help'> {
	return JSON.parse(
		readFileSync(path.join(outDir, 'content', locale, 'help', 'index.json'), 'utf8')
	);
}

describe('Hierarchical Help compiler', () => {
	it('HNAV-1: checks Unicode heading targets at every level in effective Help locales', async () => {
		const contentDir = helpFixture();
		const outDir = makeTempDir();
		writeHelpArticle(
			contentDir,
			'metrics/index',
			'section',
			{},
			'[Read the second result](/help/metrics/balanced-accuracy#r%C3%A9sultat-2).'
		);
		writeHelpArticle(
			contentDir,
			'metrics/balanced-accuracy',
			'metric',
			{},
			'[Jump](#résultat-2).\n\n## Résultat\n\n### Read more\n\n#### Résultat'
		);
		writeHelpArticle(contentDir, 'index', 'hub', {}, '[Overlook](/help/metrics)', 'fr');
		await buildContent(outDir, { contentDir, locales: ['en', 'fr'] });
		const inherited = readHelpIndex(outDir, 'fr').entries.find(
			(entry) => entry.path === '/help/metrics/balanced-accuracy'
		);
		expect(inherited?.lang).toBe('en');
		expect(inherited?.headings.map(({ id }) => id)).toEqual(['résultat', 'read-more']);
		const relative = inherited!.url.slice(1).split('?')[0]!;
		const html = readFileSync(path.join(outDir, relative), 'utf8');
		expect(html).toContain('href="#résultat-2"');
		expect(html).toContain('<h4 id="résultat-2">');

		writeHelpArticle(
			contentDir,
			'metrics/balanced-accuracy',
			'metric',
			{},
			'## Autre titre',
			'fr'
		);
		expect((await helpDiagnostics(contentDir, ['en', 'fr'])).join('\n')).toMatch(
			/HELP-LINK-1: .*en\/help\/metrics\/index\.md: missing heading "résultat-2".*locale fr/
		);
	});

	it('HNAV-1: reports invalid and missing heading targets before emitting files', async () => {
		const contentDir = helpFixture();
		const outDir = makeTempDir();
		const invalid = [
			'#',
			'#missing',
			'#%E9',
			'#main%0A',
			'#section%2Fchild',
			'/help/metrics?query#intro',
			'/about#intro',
			'/target#intro',
			'/help/missing#intro',
			'/help/metrics#missing'
		];
		writeHelpArticle(
			contentDir,
			'index',
			'hub',
			{},
			`## Main\n\n${invalid.map((href) => `[Broken](${href})`).join(' ')}`
		);
		const errors = await helpDiagnostics(contentDir);
		for (const href of invalid) {
			expect(
				errors.some(
					(error) => error.startsWith('HELP-LINK-1:') && error.includes(`"${href}"`)
				)
			).toBe(true);
		}
		const consoleError = spyOn(console, 'error').mockImplementation(() => {});
		try {
			await expect(buildContent(outDir, { contentDir })).rejects.toBeInstanceOf(
				ContentValidationError
			);
		} finally {
			consoleError.mockRestore();
		}
		expect(existsSync(path.join(outDir, 'content'))).toBe(false);
	});

	it('DOC-PIPE-1: compiles all eight archetypes with deterministic fragments, metadata and localised fallback', async () => {
		const contentDir = helpFixture();
		writeFileSync(path.join(contentDir, 'help-docs.lock.json'), '{}');
		writeHelpArticle(contentDir, 'index', 'hub', { title: 'Help' }, '# Help\n\n::children');
		writeHelpArticle(
			contentDir,
			'choose-data',
			'workflow',
			{
				order: 2,
				surfaces: ['src/config/locales.ts']
			},
			'[About](/about) and [Metrics](/help/metrics).'
		);
		writeHelpArticle(contentDir, 'models/index', 'section', { title: 'Models', order: 3 });
		writeHelpArticle(
			contentDir,
			'models/neural-networks/index',
			'model-family',
			{ title: 'Neural networks' },
			'::children[model]'
		);
		writeHelpArticle(contentDir, 'models/neural-networks/mlp-classifier', 'model', {
			title: 'MLP'
		});
		writeHelpArticle(
			contentDir,
			'models/neural-networks/activation',
			'hyperparameter',
			{
				option: 'activation',
				models: ['mlp-classifier']
			},
			'::concept[sigmoid]\n\n:::details[Show *formula*]\n\nTry :ui[Fit & test] first.\n\n:::'
		);
		writeHelpArticle(
			contentDir,
			'models/neural-networks/mlp-classifier/max-iter',
			'hyperparameter',
			{
				option: 'maxIter',
				models: ['mlp-classifier']
			}
		);
		writeHelpArticle(contentDir, 'concepts/index', 'section', { title: 'Concepts', order: 4 });
		writeHelpArticle(contentDir, 'concepts/sigmoid', 'concept', {
			title: 'Sigmoid <curve>',
			summary: 'A curved shape.'
		});
		writeHelpArticle(contentDir, 'metrics/index', 'section', { title: 'Metrics', order: 1 });
		writeHelpArticle(contentDir, 'metrics/accuracy', 'metric', { title: 'Accuracy' });
		writeHelpArticle(
			contentDir,
			'index',
			'hub',
			{ title: 'Aide' },
			'::children[section]',
			'fr'
		);

		const outDir = makeTempDir();
		const another = makeTempDir();
		const options = { contentDir, locales: ['en', 'fr'] };
		const report = await buildContent(outDir, options);
		await buildContent(another, options);
		const en = readHelpIndex(outDir, 'en');
		const fr = readHelpIndex(outDir, 'fr');
		expect(en.entries.map((entry) => entry.path)).toEqual([
			'/help',
			'/help/choose-data',
			'/help/concepts',
			'/help/concepts/prior-probability',
			'/help/concepts/sigmoid',
			'/help/configure-model',
			'/help/inspect-data',
			'/help/metrics',
			'/help/metrics/accuracy',
			'/help/metrics/balanced-accuracy',
			'/help/metrics/comparing-models',
			'/help/metrics/expected-calibration-error',
			'/help/metrics/instance-agreement',
			'/help/metrics/macro-f1',
			'/help/metrics/understanding-results',
			'/help/models',
			'/help/models/neural-networks',
			'/help/models/neural-networks/activation',
			'/help/models/neural-networks/mlp-classifier',
			'/help/models/neural-networks/mlp-classifier/max-iter',
			'/help/select-features',
			'/help/set-target',
			'/help/training-progress',
			'/help/training-setup'
		]);
		expect(new Set(en.entries.map((entry) => entry.docType)).size).toBe(8);
		expect(en.entries.every((entry) => entry.id === entry.path)).toBe(true);
		expect(en.entries[0]).toMatchObject({ title: 'Help', parentPath: null, order: 1000 });
		expect(en.entries[1]).toMatchObject({ parentPath: '/help', order: 2 });
		const byPath = new Map(en.entries.map((entry) => [entry.path, entry]));
		expect(byPath.get('/help/models/neural-networks/activation')).toMatchObject({
			parentPath: '/help/models/neural-networks',
			models: ['mlp-classifier'],
			option: 'activation'
		});
		expect(byPath.get('/help/models/neural-networks/mlp-classifier')).toMatchObject({
			docType: 'model',
			models: ['mlp-classifier']
		});
		expect(byPath.get('/help/models/neural-networks/mlp-classifier/max-iter')).toMatchObject({
			parentPath: '/help/models/neural-networks/mlp-classifier',
			models: ['mlp-classifier'],
			option: 'maxIter'
		});
		expect(report.locales.fr?.help).toEqual({ total: 24, fallbacks: 23 });
		expect(fr.entries[0]).toMatchObject({ lang: 'fr', title: 'Aide' });
		expect(fr.entries.slice(1)).toEqual(en.entries.slice(1));
		expect(readHelpIndex(another, 'en')).toEqual(en);
		expect(readHelpIndex(another, 'fr')).toEqual(fr);

		const htmlByPath = new Map(
			en.entries.map((entry) => {
				const [fragment, query] = entry.url.slice(1).split('?');
				const html = readFileSync(path.join(outDir, fragment!), 'utf8');
				expect(query).toBe(`v=${sha256Prefix12(html)}`);
				expect(readFileSync(path.join(another, fragment!), 'utf8')).toBe(html);
				return [entry.path, html];
			})
		);
		const hub = htmlByPath.get('/help')!;
		expect(hub).not.toContain('<h1');
		expect(hub.indexOf('href="/help/metrics"')).toBeLessThan(
			hub.indexOf('href="/help/choose-data"')
		);
		expect(hub).not.toContain('href="/help/metrics/accuracy"');
		const family = htmlByPath.get('/help/models/neural-networks')!;
		expect(family).toContain('href="/help/models/neural-networks/mlp-classifier"');
		expect(family).not.toContain('href="/help/models/neural-networks/activation"');
		const option = htmlByPath.get('/help/models/neural-networks/activation')!;
		expect(option).toContain(
			'<aside class="concept-callout" aria-label="Concept: Sigmoid &lt;curve&gt;">'
		);
		expect(option).toContain('<p>A curved shape.</p>');
		expect(option).toContain('<summary>Show *formula*</summary>');
		expect(option).toContain('<strong class="ui-label">Fit &amp; test</strong>');
	});

	it('DOC-PIPE-2: rejects invalid path, metadata, link and directive fixtures', async () => {
		const contentDir = helpFixture();
		rmSync(path.join(contentDir, 'en/help/concepts/index.md'));
		writeHelpArticle(
			contentDir,
			'index',
			'hub',
			{},
			'# Wrong title\n\n# Second title\n\n[Fragment](#frag) and [Article fragment](/help/models#x).\n\n<abbr>Raw</abbr>\n\n::unknown\n\n::children[unknown]'
		);
		writeHelpArticle(
			contentDir,
			'choose-data',
			'workflow',
			{},
			'- ::children\n\n    ```md\n    :::'
		);
		writeHelpArticle(contentDir, 'models/index', 'section', {});
		writeHelpArticle(contentDir, 'models/neural-networks/index', 'model-family', {});
		writeHelpArticle(contentDir, 'models/neural-networks/c', 'hyperparameter', {
			option: 'C',
			models: ['support-vector-classifier']
		});
		writeHelpArticle(contentDir, 'models/neural-networks/mlp-classifier', 'model', {
			updated: '2026-12-03'
		});
		writeHelpArticle(contentDir, 'x', 'workflow', { surfaces: ['src/config/locales.ts'] });
		writeHelpArticle(contentDir, 'x/index', 'workflow', {
			surfaces: ['src/config/locales.ts']
		});
		writeHelpArticle(contentDir, 'unexpected', 'metric', {});
		writeHelpArticle(
			contentDir,
			'concepts/sigmoid',
			'concept',
			{ summary: 'A curved shape.' },
			'::children\n\n::concept[sigmoid]'
		);
		const diagnostics = (await helpDiagnostics(contentDir)).join('\n');
		expect(diagnostics).toMatch(/HELP-PATH-1: .*duplicate article path '\/help\/x'/);
		expect(diagnostics).toMatch(/HELP-PATH-2: .*missing parent article '\/help\/concepts'/);
		expect(diagnostics).toMatch(/HELP-PATH-3: .*declared models must belong/);
		expect(diagnostics).toMatch(/HELP-PATH-3: .*'metric' does not match article path/);
		expect(diagnostics).toMatch(/HELP-META-1: .*'surfaces' must be a non-empty list/);
		expect(diagnostics).toMatch(/HELP-META-1: .*unknown front matter key 'updated'/);
		expect(diagnostics).toMatch(/HELP-LINK-1: .*"#frag"/);
		expect(diagnostics).toMatch(/HELP-LINK-1: .*"\/help\/models#x"/);
		expect(diagnostics).toMatch(/HELP-MD-1: .*leading '# H1' must equal/);
		expect(diagnostics).toMatch(/HELP-MD-1: .*body depth-1 heading/);
		expect(diagnostics).toMatch(/HELP-MD-1: .*raw HTML/);
		expect(diagnostics).toMatch(
			/HELP-MD-1: .*unknown or malformed block directive '::unknown'/
		);
		expect(diagnostics).toMatch(/HELP-MD-1: .*unknown docType 'unknown'/);
		expect(diagnostics).toMatch(/HELP-MD-1: .*block directives must start at column 1/);
		expect(diagnostics).toMatch(/HELP-MD-1: .*unclosed code fence/);
		expect(diagnostics).toMatch(
			/HELP-MD-1: .*::children is not allowed in a 'concept' article/
		);
		expect(diagnostics).toMatch(/HELP-MD-1: .*::concept cannot reference its own article/);
	});

	it.each([
		[
			'nested details',
			':::details[Outer]\n\n:::details[Inner]\n\nA paragraph.\n\n:::\n\n:::',
			/nested :::details/
		],
		['unclosed details', ':::details[Open]\n\nSome text.', /unclosed :::details/],
		[
			'heading in details',
			':::details[Open]\n\n## Heading\n\n:::',
			/details cannot contain headings/
		],
		['unknown inline directive', 'Try :option[Name].', /unknown or malformed inline directive/],
		['unclosed inline directive', 'Try :ui[Name.', /unclosed inline directive/],
		['skipped heading', '### Heading\n\nParagraph.', /heading levels cannot be skipped/],
		[
			'fence close followed by text',
			'```md\nSome code.\n``` trailing text\n',
			/unclosed code fence/
		],
		['indented block directive', '    ::children', /block directives must start/],
		['list-marker directive', '- ::children', /block directives must start/],
		['list then children', '- Item\n::children', /block directives must start/],
		['quote then children', '> Quoted\n::children', /block directives must start/],
		[
			'table then children',
			'| Column |\n| --- |\n| Value |\n::children',
			/block directives must start/
		],
		[
			'list then closing fence',
			':::details[Label]\n\n- Item\n:::',
			/block directives must start/
		],
		[
			'quote then closing fence',
			':::details[Label]\n\n> Quoted\n:::',
			/block directives must start/
		],
		[
			'table then closing fence',
			':::details[Label]\n\n| Column |\n| --- |\n| Value |\n:::',
			/block directives must start/
		]
	] as const)('DOC-PIPE-2: rejects %s', async (_label, markdown, diagnostic) => {
		const contentDir = helpFixture();
		writeHelpArticle(contentDir, 'index', 'hub', {}, markdown);
		expect(
			(await helpDiagnostics(contentDir)).some(
				(message) => message.startsWith('HELP-MD-1:') && diagnostic.test(message)
			)
		).toBe(true);
	});

	it('CORE-TERMS-1: compiles separate glossaries for single and comparison results', async () => {
		const contentDir = helpFixture();
		const outDir = makeTempDir();
		const fields = { surfaces: ['src/features/results/result-term-copy.ts'] };
		writeHelpArticle(
			contentDir,
			'metrics/understanding-results',
			'workflow',
			fields,
			'::terms[single]'
		);
		writeHelpArticle(
			contentDir,
			'metrics/comparing-models',
			'workflow',
			fields,
			'::terms[comparison]'
		);
		await buildContent(outDir, { contentDir });
		const single = readFileSync(
			path.join(outDir, 'content/en/help/metrics/understanding-results.html'),
			'utf8'
		);
		const comparison = readFileSync(
			path.join(outDir, 'content/en/help/metrics/comparing-models.html'),
			'utf8'
		);
		for (const html of [single, comparison]) {
			expect(html).toStartWith('<ul><li><strong>Held-out rows</strong>');
			expect(html).toContain(
				'<strong>Matthews correlation coefficient (MCC)</strong> — A score for'
			);
			expect(html.indexOf('<strong>Balanced accuracy</strong>')).toBeLessThan(
				html.indexOf('<strong>Accuracy</strong>')
			);
		}
		expect(single).toContain('<strong>Mean across folds</strong>');
		expect(single).toContain('<strong>Probability threshold</strong>');
		expect(single).not.toContain('<strong>Practical equivalence</strong>');
		expect(comparison).toContain('<strong>Pooled held-out score</strong>');
		expect(comparison).toContain('<strong>Practical equivalence</strong>');
		expect(comparison).not.toContain('<strong>Mean across folds</strong>');
		expect(comparison).not.toContain('<strong>Probability threshold</strong>');
	});

	it.each([
		['metrics/understanding-results', '::terms[bad]', /unknown or malformed block directive/],
		['metrics/understanding-results', '::terms[comparison]', /is not allowed/],
		['metrics/comparing-models', '::terms[single]', /is not allowed/],
		[
			'metrics/comparing-models',
			'::terms[comparison]\n\n::terms[comparison]',
			/allowed only once/
		],
		['example', '::terms[single]', /is not allowed/]
	] as const)(
		'CORE-TERMS-1: rejects invalid terms blocks at %s',
		async (file, markdown, diagnostic) => {
			const contentDir = helpFixture();
			writeHelpArticle(
				contentDir,
				file,
				'workflow',
				{ surfaces: ['src/features/results/result-term-copy.ts'] },
				markdown
			);
			expect(
				(await helpDiagnostics(contentDir)).some(
					(message) => message.startsWith('HELP-MD-1:') && diagnostic.test(message)
				)
			).toBe(true);
		}
	);

	it('DOC-PIPE-2: ignores directive-like lines inside a fence opened on a list-marker line', async () => {
		const contentDir = helpFixture();
		writeHelpArticle(contentDir, 'index', 'hub', {}, '- ```md\n  ::children\n  ```\n');
		const outDir = makeTempDir();
		await buildContent(outDir, { contentDir });
		const html = readFileSync(path.join(outDir, 'content/en/help/index.html'), 'utf8');
		expect(html).toContain('<code class="language-md">::children');
	});
});

const VALID_HELP_SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="50" viewBox="0 0 80 50"><title>Fixture diagram</title><rect width="80" height="50" fill="#fff"/><circle cx="40" cy="25" r="10" fill="#1d4ed8"/></svg>';

describe('Help SVG figures', () => {
	it('DOC-FIG-1: emits one co-located SVG with versioned bytes, original dimensions and a caption', async () => {
		const contentDir = helpFixture();
		writeHelpArticle(contentDir, 'index', 'hub');
		writeHelpArticle(
			contentDir,
			'models/index',
			'section',
			{},
			'![A circle & its centre](./diagram.svg "Figure caption")'
		);
		writeFileSync(path.join(contentDir, 'en/help/models/diagram.svg'), VALID_HELP_SVG);
		const outDir = makeTempDir();
		await buildContent(outDir, { contentDir });
		const svg = readFileSync(path.join(outDir, 'content/en/help/models/diagram.svg'), 'utf8');
		const html = readFileSync(path.join(outDir, 'content/en/help/models/index.html'), 'utf8');
		expect(svg).toContain('<title>Fixture diagram</title>');
		expect(svg).toContain('viewBox="0 0 80 50"');
		const image = `<img class="help-figure-image" src="/content/en/help/models/diagram.svg?v=${sha256Prefix12(svg)}" width="80" height="50" alt="A circle &amp; its centre">`;
		expect(html).toBe(
			`<figure class="help-figure">${image}<figcaption>Figure caption</figcaption></figure>\n`
		);
		const validateDir = makeTempDir();
		await buildContent(validateDir, { contentDir, validateOnly: true });
		expect(existsSync(path.join(validateDir, 'content'))).toBe(false);
	});

	it.each([
		[
			'inline style attribute',
			VALID_HELP_SVG.replace('<rect ', '<rect style="fill:red" '),
			/'style' is not allowed/
		],
		[
			'style element',
			VALID_HELP_SVG.replace('<title>', '<style>rect{fill:red}</style><title>'),
			/<style> is not allowed/
		],
		[
			'script element',
			VALID_HELP_SVG.replace('<title>', '<script>void 0</script><title>'),
			/<script> is not allowed/
		],
		[
			'event attribute',
			VALID_HELP_SVG.replace('<svg ', '<svg onload="void 0" '),
			/'onload' is not allowed/
		],
		[
			'external href',
			VALID_HELP_SVG.replace(
				'<title>',
				'<use href="https://example.invalid/fixture.svg#shape"/><title>'
			),
			/must reference a local SVG fragment/
		],
		[
			'external CSS URL',
			VALID_HELP_SVG.replace(
				'fill="#fff"',
				'fill="url(https://example.invalid/figure.svg#paint)"'
			),
			/External SVG URL/
		],
		[
			'image element',
			VALID_HELP_SVG.replace('<title>', '<image href="#shape"/><title>'),
			/<image> is not allowed/
		],
		[
			'foreign object',
			VALID_HELP_SVG.replace('<title>', '<foreignObject/><title>'),
			/<foreignObject> is not allowed/
		],
		['missing viewBox', VALID_HELP_SVG.replace(' viewBox="0 0 80 50"', ''), /valid viewBox/],
		[
			'percentage width',
			VALID_HELP_SVG.replace('width="80"', 'width="100%"'),
			/positive integer 'width'/
		]
	] as const)('DOC-FIG-2: rejects %s before optimisation', async (_label, svg, error) => {
		const contentDir = helpFixture();
		writeHelpArticle(contentDir, 'index', 'hub', {}, '![Alt](./diagram.svg)');
		writeFileSync(path.join(contentDir, 'en/help/diagram.svg'), svg);
		const diagnostics = await helpDiagnostics(contentDir);
		expect(
			diagnostics.some(
				(message) =>
					message.startsWith('HELP-FIG-2: en/help/diagram.svg:') && error.test(message)
			)
		).toBe(true);
	});

	it.each([
		['a missing file', '![Alt](./diagram.svg)', false, 'HELP-FIG-1'],
		['an inline image', 'Describe ![Alt](./diagram.svg) in this sentence.', true, 'HELP-FIG-1'],
		['an image with empty alt', '![](./diagram.svg)', true, 'HELP-FIG-1'],
		['a root-absolute image', '![Alt](/diagram.svg)', true, 'HELP-FIG-1'],
		['an orphan SVG', 'No figure is referenced.', true, 'HELP-FIG-3']
	] as const)('DOC-FIG-2: rejects %s', async (_label, body, exists, rule) => {
		const contentDir = helpFixture();
		writeHelpArticle(contentDir, 'index', 'hub', {}, body);
		if (exists) writeFileSync(path.join(contentDir, 'en/help/diagram.svg'), VALID_HELP_SVG);
		const diagnostics = await helpDiagnostics(contentDir);
		expect(diagnostics.some((message) => message.startsWith(`${rule}:`))).toBe(true);
	});

	it('DOC-FIG-2: validates the optimiser output independently of the source', () => {
		const stripTitle = (source: string) => ({
			data: source.replace(/<title>.*?<\/title>/, '')
		});
		expect(() => processHelpFigure(VALID_HELP_SVG, 'diagram.svg', stripTitle)).toThrow(
			/Post-optimisation validation: .*<title>/
		);
	});
});
