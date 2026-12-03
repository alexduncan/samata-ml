import { afterEach, describe, expect, it } from 'bun:test';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildContent } from '../scripts/build-content';
import { collectHelpArticleSources, type HelpArticleSource } from '../scripts/help/article-sources';
import { computeHelpArticleHashes } from '../scripts/help/lock';
import { createHelpDirectives, validateHelpLayout } from '../scripts/help/markdown-directives';
import {
	buildOptionFacts,
	HELP_FACT_SOURCES,
	type HelpFactSources
} from '../scripts/help/option-facts';
import { compileMarkdownFragment, escapeHtml } from '../scripts/markdown';
import { getModelDocument } from '../src/features/models/model-documents';
import { flatOptionMessages } from '../src/features/models/model-option-copy';
import type { OptionPolicy } from '../src/features/models/model-presentation-policy';
import type { HelpDocType } from '../src/types/content';
import type { HelpPath } from '../src/types/routes';

const tempDirs: string[] = [];

function makeOutDir(): string {
	const dir = mkdtempSync(path.join(tmpdir(), 'samata-markdown-test-'));
	tempDirs.push(dir);
	return dir;
}

const SVC = 'support-vector-classifier';
const SVC_PATH = `models/support-vector-machines/${SVC}`;
const ACTIVATION_PATH = 'models/neural-networks/activation';

function makeSettingsContent(): string {
	const root = makeOutDir();
	cpSync(path.join(import.meta.dir, 'fixtures/content/valid-en'), root, { recursive: true });
	const writeArticle = (slug: string, docType: HelpDocType, extra = '', body = '') => {
		const filename = path.join(root, 'en/help', `${slug}.md`);
		mkdirSync(path.dirname(filename), { recursive: true });
		writeFileSync(
			filename,
			`---\ndocType: ${docType}\ntitle: Fixture\ndescription: Help for this fixture.\n${extra}---\n\n${body}`
		);
	};
	writeArticle('models/index', 'section');
	for (const family of [
		'naive-bayes',
		'nearest-neighbours',
		'linear-models',
		'neural-networks',
		'support-vector-machines'
	]) {
		writeArticle(`models/${family}/index`, 'model-family');
	}
	writeArticle(SVC_PATH, 'model', '', '## Settings\n\n::model-settings\n');
	const writeOption = (slug: string, option: string, ...models: string[]) => {
		writeArticle(
			slug,
			'hyperparameter',
			`option: ${option}\nmodels: [${models.join(', ')}]\n`,
			'## Settings at a glance\n\n::option-facts\n'
		);
	};
	writeOption('models/naive-bayes/alpha', 'alpha', 'multinomial-nb', 'bernoulli-nb');
	writeOption('models/nearest-neighbours/n-neighbors', 'nNeighbors', 'k-neighbors-classifier');
	writeOption('models/linear-models/learning-rate', 'learningRate', 'logistic-regression');
	writeOption('models/neural-networks/hidden-layer-sizes', 'hiddenLayerSizes', 'mlp-classifier');
	writeOption(`${SVC_PATH}/class-weight`, 'classWeight', SVC);
	writeOption(`${SVC_PATH}/gamma`, 'gamma', SVC);
	writeOption(ACTIVATION_PATH, 'activation', 'mlp-classifier');
	return root;
}

function tableRow(html: string, label: string): string {
	return html.split(`<th scope="row">${label}</th>`)[1]?.split('</tr>')[0] ?? '';
}

async function compileFixtureDirective(
	article: HelpArticleSource,
	articles: ReadonlyMap<HelpPath, HelpArticleSource>,
	body: string
) {
	const reports: string[] = [];
	const { sourcePath, entry } = article;
	const report = (reason: string) => reports.push(`HELP-MD-1: ${sourcePath}: ${reason}`);
	validateHelpLayout(body, report);
	const result = await compileMarkdownFragment(body, {
		sourcePath,
		locale: 'en',
		outDir: makeOutDir(),
		help: {
			title: entry.title,
			articlePaths: new Set(articles.keys()),
			directives: createHelpDirectives({ article, articles, escape: escapeHtml, report }),
			resolveFigure: async () => undefined
		}
	});
	return { ...result, errors: [...result.errors, ...reports] };
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop()!;
		rmSync(dir, { recursive: true, force: true });
	}
});

describe('Generated Help settings', () => {
	it('DOC-SYNC-1: builds real catalogue facts and model settings from a hierarchical fixture corpus', async () => {
		const contentDir = makeSettingsContent();
		const outDir = makeOutDir();
		await buildContent(outDir, { contentDir, locales: ['en'] });
		const html = (slug: string) =>
			readFileSync(path.join(outDir, 'content/en/help', `${slug}.html`), 'utf8');
		const factsFor = buildOptionFacts(HELP_FACT_SOURCES);

		const alpha = html('models/naive-bayes/alpha');
		expect(
			[...alpha.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(([, value]) => value)
		).toEqual([
			escapeHtml(getModelDocument('multinomial-nb').name),
			escapeHtml(getModelDocument('bernoulli-nb').name)
		]);
		expect(tableRow(alpha, 'Code name')).toBe(
			'<td><code>alpha</code></td><td><code>alpha</code></td>'
		);
		expect(tableRow(alpha, 'Choices')).toBe('');

		expect(tableRow(html('models/nearest-neighbours/n-neighbors'), 'Allowed values')).toBe(
			'<td>Whole numbers from 1 up to the number of rows used for training</td>'
		);
		const learningRate = html('models/linear-models/learning-rate');
		expect(tableRow(learningRate, 'Default')).toMatch(
			/When <code>solver<\/code> is <code>[^<]+<\/code>: <code>[^<]+<\/code>/
		);
		expect(tableRow(html('models/neural-networks/hidden-layer-sizes'), 'Allowed values')).toBe(
			'<td>One whole number of 1 or more for each hidden layer</td>'
		);
		expect(tableRow(html(`${SVC_PATH}/class-weight`), 'Choices')).toBe(
			'<td><ul><li><code>balanced</code></li><li><code>null</code></li></ul></td>'
		);
		expect(tableRow(html(`${SVC_PATH}/class-weight`), 'Allowed values')).toBe('');
		const gamma = html(`${SVC_PATH}/gamma`);
		const gammaDescriptions = factsFor(SVC, 'gamma').catalogue.enumDescriptions as Record<
			string,
			string
		>;
		expect(tableRow(gamma, 'Choices')).toBe(
			`<td><ul><li><code>scale</code> ${escapeHtml(gammaDescriptions.scale!)}</li><li><code>auto</code> ${escapeHtml(gammaDescriptions.auto!)}</li></ul></td>`
		);
		expect(tableRow(gamma, 'Allowed values')).toBe('<td>Or a number from 0</td>');

		const activation = html(ACTIVATION_PATH);
		const mlpOption = getModelDocument('mlp-classifier').options.find(
			({ name }) => name === 'activation'
		)!;
		const activationDescriptions = factsFor('mlp-classifier', 'activation').catalogue
			.enumDescriptions as Record<string, string>;
		const messages = flatOptionMessages();
		expect(tableRow(activation, 'Name in the app')).toBe(
			`<td>${escapeHtml(messages['opt.activation.name']!)}</td>`
		);
		expect(tableRow(activation, 'Code name')).toBe('<td><code>activation</code></td>');
		expect(tableRow(activation, 'Default')).toBe(
			`<td><code>${escapeHtml(String(mlpOption.default))}</code></td>`
		);
		const activationChoices = mlpOption.enumValues!.map(
			(value) =>
				`<li><code>${escapeHtml(String(value))}</code> ${escapeHtml(activationDescriptions[String(value)]!)}</li>`
		);
		expect(tableRow(activation, 'Choices')).toBe(
			`<td><ul>${activationChoices.join('')}</ul></td>`
		);
		expect(tableRow(activation, 'What the app says')).toBe(
			`<td>${escapeHtml(messages['opt.activation.description']!)}</td>`
		);
		const settings = html(SVC_PATH);
		const gammaLink = `<a href="/help/${SVC_PATH}/gamma">${escapeHtml(messages['opt.gamma.name']!)}</a>`;
		expect(settings).toContain(`<li>${gammaLink}</li>`);
		expect(settings).toContain(`<li>${escapeHtml(messages['opt.kernel.name']!)}</li>`);
		expect(settings.indexOf(messages['opt.kernel.name']!)).toBeLessThan(
			settings.indexOf(gammaLink)
		);
		expect(settings).not.toContain('coming soon');
	});

	it('DOC-SYNC-1: an injected default changes the table and review hash, and an unknown policy fails the build', async () => {
		const sourceErrors: string[] = [];
		const contentDir = makeSettingsContent();
		const outDir = makeOutDir();
		const { articles } = await collectHelpArticleSources(contentDir, 'en', sourceErrors);
		expect(sourceErrors).toEqual([]);
		const article = articles.get(`/help/${ACTIVATION_PATH}`)!;
		const model = 'mlp-classifier';
		const document = HELP_FACT_SOURCES.catalogue[model] as {
			hyperparameters: Record<string, unknown>[];
		};
		const sources: HelpFactSources = {
			...HELP_FACT_SOURCES,
			catalogue: {
				...HELP_FACT_SOURCES.catalogue,
				[model]: {
					...document,
					hyperparameters: document.hyperparameters.map((option) =>
						option.name === 'activation'
							? { ...option, default: 'injected <text>' }
							: option
					)
				}
			}
		};
		await buildContent(outDir, { contentDir, locales: ['en'], helpFactSources: sources });
		const changed = readFileSync(
			path.join(outDir, 'content/en/help', `${ACTIVATION_PATH}.html`),
			'utf8'
		);
		expect(tableRow(changed, 'Default')).toBe('<td><code>injected &lt;text&gt;</code></td>');
		expect(buildOptionFacts(HELP_FACT_SOURCES)(model, 'activation').catalogue.default).not.toBe(
			'injected <text>'
		);
		const currentHashes = await computeHelpArticleHashes(article);
		const changedHashes = await computeHelpArticleHashes(article, sources);
		expect(changedHashes.contentHash).toBe(currentHashes.contentHash);
		expect(changedHashes.factsHash).not.toBe(currentHashes.factsHash);
		const unsupported = buildContent(outDir, {
			contentDir,
			locales: ['en'],
			validateOnly: true,
			helpFactSources: {
				...sources,
				policy: {
					...sources.policy,
					[model]: {
						...sources.policy[model],
						activation: { kind: 'new-kind' } as unknown as OptionPolicy
					}
				}
			}
		});
		await expect(unsupported).rejects.toMatchObject({
			diagnostics: [
				`HELP-MD-1: ${article.sourcePath}: ::option-facts: Unsupported option policy kind 'new-kind'`
			]
		});
	});

	it('HELP-MD-1: generated settings directives are restricted to their article type and to one occurrence', async () => {
		const errors: string[] = [];
		const { articles } = await collectHelpArticleSources(makeSettingsContent(), 'en', errors);
		expect(errors).toEqual([]);
		const optionArticle = articles.get(`/help/${ACTIVATION_PATH}`)!;
		const modelArticle = articles.get(`/help/${SVC_PATH}`)!;
		for (const [article, valid, invalid] of [
			[optionArticle, '::option-facts', '::model-settings'],
			[modelArticle, '::model-settings', '::option-facts']
		] as const) {
			const result = await compileFixtureDirective(
				article,
				articles,
				`${valid}\n\n${valid}\n\n${invalid}`
			);
			expect(result.errors).toEqual([
				`HELP-MD-1: ${article.sourcePath}: ${valid} is allowed only once per article`,
				`HELP-MD-1: ${article.sourcePath}: ${invalid} is only allowed in a '${article.entry.docType === 'model' ? 'hyperparameter' : 'model'}' article`
			]);
		}
	});
});

describe('Markdown fragment compiler', () => {
	it('CNT-M-1: strips front matter and leading H1, rewrites external links, deduplicates heading ids', async () => {
		const outDir = makeOutDir();
		const source = [
			'---',
			'title: T',
			'---',
			'# T',
			'',
			'Hello [x](https://e.org)',
			'',
			'## A b',
			'',
			'## A b'
		].join('\n');

		const result = await compileMarkdownFragment(source, {
			sourcePath: 'content/en/pages/sample.md',
			outDir,
			locale: 'en'
		});

		expect(result.errors).toEqual([]);
		expect(result.data.title).toBe('T');
		expect(result.leadingTitle).toBe('T');
		expect(result.html).not.toContain('---');
		expect(result.html).not.toContain('<h1');
		expect(result.html).toContain(
			'<a href="https://e.org" target="_blank" rel="noopener noreferrer">'
		);
		expect(result.html).toContain('<h2 id="a-b">A b</h2>');
		expect(result.html).toContain('<h2 id="a-b-2">A b</h2>');
		expect(result.headings).toEqual([
			{ id: 'a-b', text: 'A b', level: 2 },
			{ id: 'a-b-2', text: 'A b', level: 2 }
		]);
	});

	it('CNT-M-2: reports errors naming the file and rule for every disallowed construct', async () => {
		const outDir = makeOutDir();
		mkdirSync(path.join(outDir, 'assets'), { recursive: true });
		writeFileSync(path.join(outDir, 'assets', 'linear-regression.svg'), '<svg></svg>');

		const cases: { name: string; md: string; expectedSubstring: RegExp }[] = [
			{ name: 'block raw HTML', md: '<div>x</div>', expectedSubstring: /raw HTML/i },
			{ name: 'inline raw HTML', md: 'Hello <span>x</span>', expectedSubstring: /raw HTML/i },
			{ name: 'task list', md: '- [ ] task', expectedSubstring: /task-list/i },
			{ name: 'second H1', md: '# First\n\n# Second', expectedSubstring: /depth-1 heading/i },
			{ name: 'relative link', md: '[a](./b.md)', expectedSubstring: /disallowed link/i },
			{
				name: 'workflow-route link',
				md: '[a](/models)',
				expectedSubstring: /disallowed link/i
			},
			{
				name: 'broken anchor',
				md: '[a](#missing)',
				expectedSubstring: /broken same-fragment anchor/i
			},
			{
				name: 'empty alt image',
				md: '![](/assets/linear-regression.svg)',
				expectedSubstring: /alt/i
			},
			{
				name: 'external image',
				md: '![x](https://e.org/i.png)',
				expectedSubstring: /root-absolute/i
			},
			{ name: 'missing image', md: '![x](/nope.png)', expectedSubstring: /does not exist/i }
		];

		for (const testCase of cases) {
			const sourcePath = `content/en/pages/${testCase.name}.md`;
			const result = await compileMarkdownFragment(testCase.md, {
				sourcePath,
				outDir,
				locale: 'en'
			});
			expect(result.errors.length).toBeGreaterThan(0);
			expect(
				result.errors.some(
					(e) => e.startsWith(sourcePath) && testCase.expectedSubstring.test(e)
				)
			).toBe(true);
		}

		const multi = await compileMarkdownFragment('<div>x</div>\n\n- [ ] task', {
			sourcePath: 'content/en/pages/multi.md',
			outDir,
			locale: 'en'
		});
		expect(multi.errors.length).toBeGreaterThanOrEqual(2);
		expect(multi.errors.some((e) => /raw HTML/i.test(e))).toBe(true);
		expect(multi.errors.some((e) => /task-list/i.test(e))).toBe(true);
	});

	it('CNT-M-3: validates existing images, strips table align, and keeps language class on code blocks', async () => {
		const outDir = makeOutDir();
		mkdirSync(path.join(outDir, 'assets'), { recursive: true });
		writeFileSync(path.join(outDir, 'assets', 'x.svg'), '<svg></svg>');

		const source = [
			'![Chart](/assets/x.svg)',
			'',
			'| Left | Center | Right |',
			'| :--- | :---: | ---: |',
			'| 1 | 2 | 3 |',
			'',
			'```ts',
			'const x = 1;',
			'```'
		].join('\n');

		const result = await compileMarkdownFragment(source, {
			sourcePath: 'content/en/models/example.md',
			outDir,
			locale: 'en'
		});

		expect(result.errors).toEqual([]);
		expect(result.html).toContain('<img src="/assets/x.svg" alt="Chart">');
		expect(result.html).toContain('<table>');
		expect(result.html).not.toContain('align=');
		expect(result.html).toContain('<code class="language-ts">');
	});

	it('CNT-M-4: generates Unicode-safe heading slugs and accepts matching anchors', async () => {
		const outDir = makeOutDir();
		const source = [
			'[Jump](#café-déjà-vu)',
			'',
			'## Café déjà vu',
			'',
			'## データの準備',
			'',
			'## Step 1: Load data!',
			'',
			'## ???'
		].join('\n');

		const result = await compileMarkdownFragment(source, {
			sourcePath: 'content/en/pages/unicode.md',
			outDir,
			locale: 'en'
		});

		expect(result.errors).toEqual([]);
		expect(result.headings.map((h) => h.id)).toEqual([
			'café-déjà-vu',
			'データの準備',
			'step-1-load-data',
			'section'
		]);
		expect(result.html).toContain('<h2 id="café-déjà-vu">');
		expect(result.html).toContain('<h2 id="データの準備">');
		expect(result.html).toContain('<h2 id="step-1-load-data">');
		expect(result.html).toContain('<h2 id="section">');
	});

	it('CNT-M-5: truncates firstParagraph at <= 160 code points on a word boundary for en and ja', async () => {
		const outDir = makeOutDir();

		const shortResult = await compileMarkdownFragment('Short summary paragraph.', {
			sourcePath: 'content/en/pages/short.md',
			outDir,
			locale: 'en'
		});
		expect(shortResult.firstParagraph).toBe('Short summary paragraph.');

		const longEnglish = Array.from({ length: 40 }, (_, i) => `word${i + 1}`).join(' ');
		expect(longEnglish.length).toBeGreaterThan(200);
		const longResult = await compileMarkdownFragment(longEnglish, {
			sourcePath: 'content/en/pages/long.md',
			outDir,
			locale: 'en'
		});
		expect(longResult.firstParagraph).toBeDefined();
		expect(Array.from(longResult.firstParagraph!).length).toBeLessThanOrEqual(160);
		expect(longResult.firstParagraph!.endsWith('…')).toBe(true);
		const withoutEllipsis = longResult.firstParagraph!.slice(0, -1);
		expect(longEnglish.startsWith(withoutEllipsis)).toBe(true);
		// Ensure it did not cut mid-word
		const nextChar = longEnglish[withoutEllipsis.length];
		expect(nextChar).toBe(' ');

		const jaPhrase = '機械学習モデルの学習と評価を行うためのデータ準備手順を説明します。';
		const longJapanese = jaPhrase.repeat(10); // > 300 chars, no spaces
		const jaResult = await compileMarkdownFragment(longJapanese, {
			sourcePath: 'content/ja/pages/long.md',
			outDir,
			locale: 'ja'
		});
		expect(jaResult.firstParagraph).toBeDefined();
		expect(Array.from(jaResult.firstParagraph!).length).toBeLessThanOrEqual(160);
		expect(jaResult.firstParagraph!.endsWith('…')).toBe(true);
		const jaPrefix = jaResult.firstParagraph!.slice(0, -1);
		expect(longJapanese.startsWith(jaPrefix)).toBe(true);
		// Verify word boundary alignment via Intl.Segmenter('ja')
		const jaSegmentEnds = new Set<number>();
		let acc = '';
		for (const seg of new Intl.Segmenter('ja', { granularity: 'word' }).segment(longJapanese)) {
			acc += seg.segment;
			if (seg.isWordLike) {
				jaSegmentEnds.add(acc.length);
			}
		}
		expect(jaSegmentEnds.has(jaPrefix.length)).toBe(true);
	});
});
