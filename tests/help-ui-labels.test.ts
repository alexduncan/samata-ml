import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { HelpArticleSource } from '../scripts/help/article-sources';
import { checkHelpUiLabels } from '../scripts/help/ui-labels';
import { parseMarkdownSource } from '../scripts/markdown';

let root: string;

function audit(body: string, surfaces?: string): ReturnType<typeof checkHelpUiLabels> {
	const filePath = path.join(root, 'content/en/help/index.md');
	const markdown = parseMarkdownSource(
		surfaces ? `---\nsurfaces: [${surfaces}]\n---\n\n${body}` : body
	);
	const source: HelpArticleSource = {
		entry: {
			id: '/help',
			path: '/help',
			title: 'Help',
			description: 'Help with the app.',
			docType: 'hub',
			order: 0,
			parentPath: null,
			lang: 'en'
		},
		sourcePath: 'en/help/index.md',
		fragmentPath: 'index',
		filePath,
		markdown
	};
	return checkHelpUiLabels(new Map([['/help', source]]), root);
}

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'samata-help-label-test-'));
	await mkdir(path.join(root, 'src'));
	await writeFile(path.join(root, 'src/view.ts'), 'export const start = "Train Model";');
});

afterEach(async () => {
	if (root) await rm(root, { recursive: true, force: true });
});

test('DOC-AUD-3: checks parsed labels in their source surfaces and skips fenced and inline code', async () => {
	const article =
		'Choose :ui[Train Model]. `:ui[Ignored example]`\n\n```md\n:ui[Ignored example]\n```\n';
	expect(await audit(article, 'src/view.ts')).toEqual([]);
	const invalid = await audit(article.replace('Train Model', 'Run model'), 'src/view.ts');
	expect(invalid).toEqual([
		{
			rule: 'HELP-UI-1',
			level: 'error',
			path: '/help',
			message: "UI label 'Run model' does not appear verbatim in a declared source surface."
		}
	]);
});

test('DOC-AUD-3: requires declared surfaces for UI labels and checks that declared files exist', async () => {
	expect(await audit('Choose :ui[Train Model].')).toMatchObject([
		{ rule: 'HELP-UI-1', message: 'Articles using :ui must declare a source surface.' }
	]);
	expect(await audit('A description.', 'src/missing.ts')).toMatchObject([
		{ rule: 'HELP-UI-1', message: "Source surface 'src/missing.ts' does not exist under src/." }
	]);
});
