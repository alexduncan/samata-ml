import { afterEach, beforeEach, expect, test } from 'bun:test';
import { writeFileSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { format, resolveConfig } from 'prettier';
import { CONTENT_DIR, ROOT_DIR } from '../scripts/config';
import { collectHelpArticleSources } from '../scripts/help/article-sources';
import { getExposedHelpKeys } from '../scripts/help/coverage';
import {
	checkHelpFacts,
	computeHelpArticleHashes,
	DPRINT_VERSION,
	readHelpDocsLock,
	runHelpDocsCommand,
	type HelpDocsLock,
	type HelpFormatter,
	type LockedHelpArticle
} from '../scripts/help/lock';
import type { HelpFactSources } from '../scripts/help/option-facts';
import type { HelpResultTermCopy } from '../scripts/help/result-terms';
import { MODEL_DOCUMENTS } from '../src/features/models/model-catalogue';
import { flatOptionMessages } from '../src/features/models/model-option-copy';
import { MODEL_OPTION_POLICY } from '../src/features/models/model-presentation-policy';

const writer = 'Test Writer (fixture)';
const reviewer = 'Test Reviewer (fixture)';
const hub = '/help';
const activation = '/help/models/neural-networks/activation';
const helpModel = '/help/models/neural-networks/mlp-classifier';
const formatter: HelpFormatter = {
	version: () => `dprint ${DPRINT_VERSION}`,
	format() {},
	check() {}
};

let work: string;
let contentDir: string;
let lockFile: string;

function articleFile(relative: string): string {
	return path.join(contentDir, 'en', 'help', relative);
}

async function writeArticle(relative: string, text: string): Promise<void> {
	const file = articleFile(relative);
	await mkdir(path.dirname(file), { recursive: true });
	await writeFile(file, text);
}

async function articlesAt(directory = contentDir) {
	const errors: string[] = [];
	const { articles } = await collectHelpArticleSources(directory, 'en', errors);
	expect(errors).toEqual([]);
	return articles;
}

function invoke(mode: 'lock' | 'accept', args: readonly string[], dprint = formatter) {
	return runHelpDocsCommand(mode, args, { contentDir, formatter: dprint });
}

async function addModelArticles(): Promise<void> {
	await writeArticle(
		'models/index.md',
		'---\ndocType: section\ntitle: Models\ndescription: Help with models.\n---\n\nModels.\n'
	);
	await writeArticle(
		'models/neural-networks/index.md',
		`---
docType: model-family
title: Neural networks
description: Learn about neural networks.
---

## How these models learn

They learn in layers.

## Models in this family

::children[model]

## Strengths and limitations

They can learn curved patterns.

## When to use them

Use them when simpler tools fall short.
`
	);
	await writeArticle(
		'models/neural-networks/mlp-classifier.md',
		`---
docType: model
title: Perceptron
description: Help with a model.
---

## What it does

It predicts a class.

## How it makes predictions

It uses a set of layers.

## Settings

::model-settings

## Strengths and limitations

The model may be hard to inspect.

## When to choose it

Use it to explore patterns in the data.
`
	);
	await writeArticle(
		'models/neural-networks/activation.md',
		`---
docType: hyperparameter
option: activation
models: [mlp-classifier]
title: Activation
description: Help with activation.
---

## What it does

Activation controls a layer.

## Settings at a glance

::option-facts

## How it changes the model

It changes how a layer handles each value.

## When to change it

Try the default first.
`
	);
}

beforeEach(async () => {
	work = await mkdtemp(path.join(tmpdir(), 'samata-help-lock-test-'));
	contentDir = path.join(work, 'content');
	lockFile = path.join(contentDir, 'help-docs.lock.json');
	await cp(path.join(ROOT_DIR, 'tests/fixtures/content/valid-en'), contentDir, {
		recursive: true
	});
	await writeFile(
		lockFile,
		JSON.stringify({ version: 1, pending: { models: [], options: [] }, articles: {} })
	);
});

afterEach(async () => {
	if (work) await rm(work, { recursive: true, force: true });
});

test('HELP-FACT-1: the real Help corpus matches its recorded source and facts hashes', async () => {
	const articles = await articlesAt(CONTENT_DIR);
	expect(articles.size).toBeGreaterThanOrEqual(4);
	expect(await checkHelpFacts(articles, await readHelpDocsLock())).toEqual([]);
});

test('CORE-TERMS-2: only changes to visible glossary facts stale a guide', async () => {
	const single = '/help/metrics/understanding-results';
	const comparison = '/help/metrics/comparing-models';
	const guides = [
		[single, 'single', 'Understanding results'],
		[comparison, 'comparison', 'Comparing models']
	] as const;
	for (const [route, surface, title] of guides) {
		await writeArticle(
			`${route.slice('/help/'.length)}.md`,
			`---
docType: workflow
title: ${title}
description: Help with results.
surfaces: [src/features/results/result-term-copy.ts]
---

::terms[${surface}]
`
		);
	}
	const articles = await articlesAt();
	const selected = new Map([
		[single, articles.get(single)!],
		[comparison, articles.get(comparison)!]
	] as const);
	const copy = {
		both: { term: 'Shared', definition: 'Visible in both views.', surface: 'both' },
		threshold: {
			term: 'Threshold',
			definition: 'A cutoff for a single model.',
			surface: 'binary'
		},
		pooled: { term: 'Pooled result', definition: 'A combined result.', surface: 'comparison' }
	} as const satisfies HelpResultTermCopy;
	const lockArticle = async (
		route: typeof single | typeof comparison
	): Promise<LockedHelpArticle> => ({
		...(await computeHelpArticleHashes(selected.get(route)!, undefined, copy)),
		status: 'unreviewed',
		lockedBy: writer,
		locked: '2026-11-27'
	});
	const lock: HelpDocsLock = {
		version: 1,
		pending: { models: [], options: [] },
		articles: {
			[single]: await lockArticle(single),
			[comparison]: await lockArticle(comparison)
		}
	};
	expect(await checkHelpFacts(selected, lock, undefined, copy)).toEqual([]);
	expect(
		await checkHelpFacts(selected, lock, undefined, {
			...copy,
			threshold: { ...copy.threshold, definition: 'A changed single model cutoff.' }
		})
	).toEqual([`HELP-FACT-1: '${single}' facts changed`]);
	expect(
		await checkHelpFacts(selected, lock, undefined, {
			...copy,
			pooled: { ...copy.pooled, definition: 'A changed pooled result definition.' }
		})
	).toEqual([`HELP-FACT-1: '${comparison}' facts changed`]);
	expect(
		await checkHelpFacts(selected, lock, undefined, {
			...copy,
			both: { ...copy.both, expansion: 'Shared' }
		})
	).toEqual([]);
});

test('DOC-SYNC-2: a one-byte article or figure edit changes the hash and CRLF normalises to LF', async () => {
	const file = articleFile('index.md');
	const text = `${await readFile(file, 'utf8')}\n![A figure](./figure.svg)\n`;
	const svg =
		'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><title>A</title></svg>\n';
	await writeFile(file, text);
	await writeArticle('figure.svg', svg);
	const article = (await articlesAt()).get(hub)!;
	const original = await computeHelpArticleHashes(article);
	await writeFile(file, text.replaceAll('\n', '\r\n'));
	await writeArticle('figure.svg', svg.replaceAll('\n', '\r\n'));
	expect(await computeHelpArticleHashes(article)).toEqual(original);
	await writeArticle('figure.svg', svg.replace('>A<', '>B<'));
	expect((await computeHelpArticleHashes(article)).contentHash).not.toBe(original.contentHash);
	await writeArticle('figure.svg', svg);
	await writeFile(file, text.replace('A figure', 'B figure'));
	expect((await computeHelpArticleHashes(article)).contentHash).not.toBe(original.contentHash);
});

test('DOC-SYNC-2: HELP-FACT-1 distinguishes source changes, facts changes, missing and stale locks', async () => {
	await addModelArticles();
	const all = await articlesAt();
	const selected = new Map([
		[activation, all.get(activation)!],
		[helpModel, all.get(helpModel)!]
	] as const);
	const sources: HelpFactSources = {
		catalogue: MODEL_DOCUMENTS,
		policy: MODEL_OPTION_POLICY,
		messages: flatOptionMessages()
	};
	const lockArticle = async (
		topic: typeof activation | typeof helpModel
	): Promise<LockedHelpArticle> => ({
		...(await computeHelpArticleHashes(selected.get(topic)!, sources)),
		status: 'unreviewed',
		lockedBy: writer,
		locked: '2026-11-27'
	});
	const activationLock = await lockArticle(activation);
	const modelLock = await lockArticle(helpModel);
	const lock: HelpDocsLock = {
		version: 1,
		pending: { models: [], options: [] },
		articles: { [activation]: activationLock, [helpModel]: modelLock }
	};
	expect(await checkHelpFacts(selected, lock, sources)).toEqual([]);
	const changed: HelpFactSources = {
		...sources,
		policy: {
			...MODEL_OPTION_POLICY,
			'mlp-classifier': {
				...MODEL_OPTION_POLICY['mlp-classifier'],
				activation: { kind: 'select', activeWhen: () => false }
			}
		}
	};
	expect(await checkHelpFacts(selected, lock, changed)).toEqual([
		`HELP-FACT-1: '${activation}' facts changed`
	]);
	await writeArticle('models/neural-networks/activation.md', 'Edited article.');
	expect(
		await checkHelpFacts(
			selected,
			{ ...lock, articles: { [activation]: activationLock, '/help/old': modelLock } },
			sources
		)
	).toEqual(
		[
			`HELP-FACT-1: '${activation}' content changed`,
			`HELP-FACT-1: '${helpModel}' has no lock entry`,
			"HELP-FACT-1: '/help/old' has a stale lock entry"
		].sort()
	);
});

test('DOC-SYNC-4: formatting runs before compilation and broken output leaves the lock unchanged', async () => {
	const original = await readFile(lockFile, 'utf8');
	const file = await realpath(articleFile('index.md'));
	const written = `${await readFile(file, 'utf8')}\n:::details[Fixture]\n\nA note.\n\n:::\n`;
	await writeFile(file, written);
	await expect(
		invoke('lock', ['--agent', writer, hub], {
			...formatter,
			format(files) {
				expect(files).toEqual([file]);
				writeFileSync(file, written.replace(/\n:::\n/, '\n  :::\n'));
			}
		})
	).rejects.toThrow('HELP-MD-1');
	expect(await readFile(lockFile, 'utf8')).toBe(original);
});

test('DOC-SYNC-4: accepts an independent review and preserves unchanged review bytes', async () => {
	await invoke('lock', ['--agent', writer, hub]);
	expect((await readHelpDocsLock(lockFile)).articles[hub]?.status).toBe('unreviewed');
	await expect(
		invoke('accept', ['--reviewer', reviewer, hub], {
			...formatter,
			check() {
				throw new Error('dprint check refused formatting');
			}
		})
	).rejects.toThrow('dprint check');
	await invoke('accept', ['--reviewer', reviewer, hub]);
	const reviewed = await readFile(lockFile, 'utf8');
	expect((await readHelpDocsLock(lockFile)).articles[hub]).toMatchObject({
		status: 'reviewed',
		reviewedBy: reviewer,
		lockedBy: writer
	});
	expect(reviewed).toBe(
		await format(reviewed, { ...(await resolveConfig(lockFile)), parser: 'json' })
	);
	await invoke('lock', ['--agent', 'Another Writer', hub]);
	expect(await readFile(lockFile, 'utf8')).toBe(reviewed);
	const source = await readFile(articleFile('index.md'), 'utf8');
	await writeArticle('index.md', `${source}\nChanged after review.\n`);
	await expect(invoke('accept', ['--reviewer', reviewer, hub])).rejects.toThrow(
		'Stale or missing Help lock'
	);
	await writeArticle('index.md', `${source}\n[Broken](/help/missing)\n`);
	await expect(invoke('accept', ['--reviewer', reviewer, hub])).rejects.toThrow('HELP-LINK-1');
	expect(await readFile(lockFile, 'utf8')).toBe(reviewed);
});

test('DOC-SYNC-4: rejects missing or mismatched dprint and only changes explicit pending keys', async () => {
	await expect(
		invoke('lock', ['--agent', writer, hub], {
			...formatter,
			version() {
				throw new Error('missing');
			}
		})
	).rejects.toThrow(`dprint ${DPRINT_VERSION} is required`);
	await expect(
		invoke('accept', ['--reviewer', reviewer, hub], {
			...formatter,
			version: () => '0.64.0'
		})
	).rejects.toThrow(`dprint ${DPRINT_VERSION} is required`);

	await invoke('lock', ['--add-pending', 'mlp-classifier.activation', 'mlp-classifier']);
	await expect(
		invoke('lock', ['--add-pending', 'mlp-classifier.validationFraction'])
	).rejects.toThrow('unexposed');
	await addModelArticles();
	await expect(invoke('lock', ['--add-pending', 'mlp-classifier.activation'])).rejects.toThrow(
		'already documented'
	);
	await invoke('lock', ['--agent', writer, activation, helpModel]);
	const lock = await readHelpDocsLock(lockFile);
	expect(lock.pending).toEqual({ models: [], options: [] });
	expect(lock.articles[activation]?.status).toBe('unreviewed');
	expect(getExposedHelpKeys().options.length).toBeGreaterThan(0);
});

test('DOC-SYNC-4: concurrent writers cannot lose each other’s lock entries', async () => {
	const topics = [hub, '/help/configure-model'];
	const results = await Promise.allSettled(
		topics.map((topic) => invoke('lock', ['--agent', writer, topic]))
	);
	const firstLock = await readHelpDocsLock(lockFile);
	for (const [index, result] of results.entries()) {
		const topic = topics[index]!;
		if (result.status === 'fulfilled') {
			expect(firstLock.articles[topic]?.status).toBe('unreviewed');
		} else {
			expect(String(result.reason)).toMatch(/write is in progress|lock changed/);
			await invoke('lock', ['--agent', writer, topic]);
		}
	}
	const complete = await readHelpDocsLock(lockFile);
	expect(Object.keys(complete.articles)).toEqual(topics);
});
