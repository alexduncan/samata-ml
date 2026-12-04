import { afterEach, describe, expect, it } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { collectHelpArticleSources, type HelpArticleSource } from '../scripts/help/article-sources';
import { auditHelpArticles } from '../scripts/help/audit';
import type { HelpDocType } from '../src/types/content';
import type { HelpPath } from '../src/types/routes';

const FIXTURE = '/help/models';
const SIGMOID = '/help/concepts/sigmoid';
const scratch: string[] = [];

afterEach(() => {
	for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function article(
	body: string,
	docType: HelpDocType = 'section',
	route: HelpPath = FIXTURE
): HelpArticleSource {
	return {
		entry: {
			id: route,
			path: route,
			docType,
			lang: 'en',
			parentPath: '/help',
			order: 0,
			title: 'Fixture',
			description: 'Help with the fixture.'
		},
		sourcePath: `${route}.md`,
		filePath: `/test-fixture${route}.md`,
		fragmentPath: route.slice('/help/'.length),
		markdown: { data: {}, body }
	};
}

function findings(...articles: HelpArticleSource[]) {
	return auditHelpArticles(new Map(articles.map((article) => [article.entry.path, article])));
}

function familySections(settings = '::children[hyperparameter]'): string {
	return `## How these models learn

They learn from rows of data.

## Models in this family

::children[model]

## Settings these models share

${settings}

## Strengths and limitations

## When to use them
`;
}

function figureArticle(contents: string): HelpArticleSource {
	const dir = mkdtempSync(path.join(tmpdir(), 'samata-help-figure-audit-'));
	scratch.push(dir);
	writeFileSync(
		path.join(dir, 'figure.svg'),
		`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><title>Fixture</title>${contents}</svg>`
	);
	return { ...article('![Figure](./figure.svg)'), filePath: path.join(dir, 'fixture.md') };
}

const background = '<rect width="40" height="20" fill="#fff"/>';

describe('Help prose and figure audit', () => {
	it('DOC-AUD-5: the authored Help corpus has no prose or figure errors', async () => {
		const errors: string[] = [];
		const { articles } = await collectHelpArticleSources(
			path.resolve(import.meta.dir, '../content'),
			'en',
			errors
		);
		expect(errors).toEqual([]);
		expect(
			(await auditHelpArticles(articles)).filter(({ level }) => level === 'error')
		).toEqual([]);
	});

	it('HELP-TERMS-1: each published results guide needs a matching directive', async () => {
		const single = '/help/metrics/understanding-results';
		const comparison = '/help/metrics/comparing-models';
		const missing = await findings(
			article('A guide without terminology.', 'workflow', single),
			article('```md\n::terms[comparison]\n```', 'workflow', comparison)
		);
		expect(missing.filter(({ rule }) => rule === 'HELP-TERMS-1')).toEqual([
			{
				rule: 'HELP-TERMS-1',
				level: 'error',
				path: single,
				message: 'include ::terms[single] in the results guide'
			},
			{
				rule: 'HELP-TERMS-1',
				level: 'error',
				path: comparison,
				message: 'include ::terms[comparison] in the results guide'
			}
		]);
		const complete = await findings(
			article('::terms[single]', 'workflow', single),
			article('::terms[comparison]', 'workflow', comparison)
		);
		expect(complete.filter(({ rule }) => rule === 'HELP-TERMS-1')).toEqual([]);
	});

	it('HELP-LINT-1: checks authored US spellings and excludes URLs, code and generated facts', async () => {
		const rejected = await findings(article('Center the colors before you binarize the data.'));
		expect(
			rejected.filter(({ rule }) => rule === 'HELP-LINT-1').map(({ message }) => message)
		).toEqual([
			"use 'centre' instead of 'Center'",
			"use 'colours' instead of 'colors'",
			"use 'binarise' instead of 'binarize'"
		]);
		const textual = article(
			'Centre the colours. Use `binarize` as an identifier. [Example](https://example.test/visualize) or https://example.test/normalize.\n\n```text\nCenter colors.\n```'
		);
		const generated = article(
			'## What it does\n\n## Settings at a glance\n\n::option-facts\n\n## How it changes the model\n\n## When to change it',
			'hyperparameter',
			'/help/models/nearest-neighbours/n-neighbors'
		);
		const accepted = await findings(textual, {
			...generated,
			entry: { ...generated.entry, option: 'nNeighbors', models: ['k-neighbors-classifier'] }
		});
		expect(accepted.filter(({ rule }) => rule === 'HELP-LINT-1')).toEqual([]);
	});

	it('HELP-LINT-2: checks visible first use, including emphasis and nested prose', async () => {
		const accepted = await findings(
			article(
				'Use `SGD` in code.\n\n> Stochastic Gradient Descent (**SGD**) fits the model.\n\nSGD takes a step.'
			)
		);
		expect(accepted.filter(({ rule }) => rule === 'HELP-LINT-2')).toEqual([]);
		const rejected = await findings(
			article('Use SGD. Later we mention Stochastic Gradient Descent (SGD).')
		);
		expect(rejected.filter(({ rule }) => rule === 'HELP-LINT-2')).toEqual([
			{
				rule: 'HELP-LINT-2',
				level: 'error',
				path: FIXTURE,
				message: "expand 'SGD' on first use as 'Stochastic Gradient Descent (SGD)'"
			}
		]);
	});

	it('HELP-LINT-3: finds placeholders in prose and link targets but ignores code', async () => {
		expect(
			(await findings(article('The text shows `TODO`.\n\n```md\nTBD\n```'))).filter(
				({ rule }) => rule === 'HELP-LINT-3'
			)
		).toEqual([]);
		const rejected = await findings(
			article('A FIXME remains [here](https://example.test/TODO) too.')
		);
		expect(
			rejected.filter(({ rule }) => rule === 'HELP-LINT-3').map(({ message }) => message)
		).toEqual([
			"remove placeholder 'FIXME' from prose",
			"remove the placeholder from link target 'https://example.test/TODO'"
		]);
	});

	it('HELP-LINT-4: requires headings in order and directives in their sections', async () => {
		const family = (body: string) =>
			article(body, 'model-family', '/help/models/neural-networks');
		expect(
			(await findings(family(familySections()))).filter(({ rule }) => rule === 'HELP-LINT-4')
		).toEqual([]);
		const rejected = await findings(
			family(
				`## Before the required heading\n\n${familySections('```md\n::children[hyperparameter]\n```')}`
			)
		);
		expect(
			rejected.filter(({ rule }) => rule === 'HELP-LINT-4').map(({ message }) => message)
		).toEqual([
			expect.stringContaining(
				"required H2 sections must start with 'How these models learn'"
			),
			"section 'Settings these models share' must contain ::children[hyperparameter]"
		]);
		const misplaced = await findings(
			family(
				familySections()
					.replace('::children[model]', '')
					.replace(
						'## Strengths and limitations',
						'## Strengths and limitations\n\n::children[model]'
					)
			)
		);
		expect(
			misplaced.filter(({ rule }) => rule === 'HELP-LINT-4').map(({ message }) => message)
		).toEqual(["section 'Models in this family' must contain ::children[model]"]);
	});

	it('HELP-LINT-5: checks palette colours and the first painted background', async () => {
		const accepted = figureArticle(
			`<defs><rect width="2" height="2" fill="#1d4ed8"/></defs>${background}<line stroke="#1d4ed8"/>`
		);
		expect((await findings(accepted)).filter(({ rule }) => rule === 'HELP-LINT-5')).toEqual([]);
		const rejected = figureArticle(
			`<circle fill="magenta" r="3"/>${background}<line stroke="#1d4ed8" color="red"/>`
		);
		const invalid = await findings(rejected);
		expect(
			invalid.filter(({ rule }) => rule === 'HELP-LINT-5').map(({ message }) => message)
		).toEqual([
			expect.stringContaining('fill="magenta"'),
			expect.stringContaining('color="red"'),
			expect.stringContaining('the first painted element must be a full-size rect')
		]);
		const undersized = await findings(
			figureArticle('<rect width="39" height="20" fill="#fff"/>')
		);
		expect(undersized.some(({ rule }) => rule === 'HELP-LINT-5')).toBe(true);
		const invisible = await findings(
			figureArticle(
				'<rect width="40" height="20" fill="#fff" fill-opacity="0"/><circle r="3" fill="#1d4ed8"/>'
			)
		);
		expect(invisible.some(({ rule }) => rule === 'HELP-LINT-5')).toBe(true);
	});

	it('HELP-LINT-6: reports readability as a warning and excludes code and tables', async () => {
		const dense =
			'Extraordinary interdisciplinary individualisation requires incomparable determination.';
		const accepted = await findings(
			article(
				`See this chart.\n\n| Figure |\n| --- |\n| ${dense} |\n\n\`\`\`md\n${dense}\n\`\`\``
			)
		);
		expect(accepted.filter(({ rule }) => rule === 'HELP-LINT-6')).toEqual([]);
		const rejected = await findings(article(dense));
		expect(rejected.filter(({ rule }) => rule === 'HELP-LINT-6')).toEqual([
			{
				rule: 'HELP-LINT-6',
				level: 'warning',
				path: FIXTURE,
				message: expect.stringContaining('estimated Flesch–Kincaid grade')
			}
		]);
	});

	it('HELP-LINT-7: warns for more than 90 words in a paragraph', async () => {
		const words = (count: number) =>
			`${Array.from({ length: count }, () => 'word').join(' ')}.`;
		expect(
			(await findings(article(words(90)))).some(({ rule }) => rule === 'HELP-LINT-7')
		).toBe(false);
		expect(
			(await findings(article(words(91)))).filter(({ rule }) => rule === 'HELP-LINT-7')
		).toEqual([
			{
				rule: 'HELP-LINT-7',
				level: 'warning',
				path: FIXTURE,
				message: 'paragraph has 91 words (above 90)'
			}
		]);
	});

	it('HELP-LINT-8: the first concept mention uses the correct link or its own callout', async () => {
		const source = article(
			'## The idea\n\n## An example\n\n## Where it matters',
			'concept',
			SIGMOID
		);
		const concept: HelpArticleSource = {
			...source,
			entry: { ...source.entry, title: 'Sigmoid' },
			summary: 'A sigmoid makes a curve.',
			markdown: { ...source.markdown, data: { terms: ['S-shaped curve'] } }
		};
		for (const body of [
			'`sigmoid` is an identifier. A [**sigmoid** curve](/help/concepts/sigmoid) is an example. Sigmoid appears again.',
			'::concept[sigmoid]\n\nA sigmoid is an S-shaped curve.'
		]) {
			expect(
				(await findings(article(body), concept)).filter(
					({ rule }) => rule === 'HELP-LINT-8'
				)
			).toEqual([]);
		}
		const rejected = await findings(
			article('An **S-shaped** curve is a [sigmoid](/help/concepts/sigmoid).'),
			concept
		);
		expect(rejected.filter(({ rule }) => rule === 'HELP-LINT-8')).toEqual([
			{
				rule: 'HELP-LINT-8',
				level: 'warning',
				path: FIXTURE,
				message: expect.stringContaining("link the first mention of 'S-shaped curve'")
			}
		]);
	});
});
