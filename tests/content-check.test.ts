import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	symlinkSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT_DIR } from '../scripts/config';

const PAGE = 'content/en/pages/about.md';
const ASSET = 'public/assets/diagram.svg';
const DATASHEET = 'content/datasets/sample/datasheet.md';
const HELP_HUB = 'content/en/help/index.md';
const HELP_FIGURE = 'content/en/help/fixture-diagram.svg';
const HELP_WORKFLOW = 'content/en/help/example.md';
const FRENCH_HELP_WORKFLOW = 'content/fr/help/example.md';
const LOCALES_SOURCE = 'src/config/locales.ts';
const VALID_PAGE = '# About\n\nUpdated copy.\n\n![Diagram](/assets/diagram.svg)\n';
const INVALID_PAGE = '# About\n\n[Missing section](#missing)\n';
const VALID_DATASHEET = '# Sample\n\nAn authored datasheet.\n';
const INVALID_DATASHEET = '# Sample\n\n![Missing image](/missing.svg)\n';
const HUB_HEADER =
	'---\ndocType: hub\ntitle: Help fixture\ndescription: Help for this fixture.\n---\n\n';
const WORKFLOW_ARTICLE = `---
docType: workflow
title: Example
description: Help with this workflow.
surfaces: [${LOCALES_SOURCE}]
---

A test article.
`;

let root: string;
let scratch: string;

function write(file: string, content: string): void {
	const target = path.join(root, file);
	mkdirSync(path.dirname(target), { recursive: true });
	writeFileSync(target, content);
}

function run(...args: string[]) {
	const result = Bun.spawnSync(args, {
		cwd: root,
		env: { ...process.env, TMPDIR: scratch }
	});
	return {
		code: result.exitCode,
		out: result.stdout.toString(),
		err: result.stderr.toString()
	};
}

function git(...args: string[]): string {
	const result = run('git', ...args);
	if (result.code !== 0) throw new Error(result.err);
	return result.out;
}

function check(...options: string[]) {
	return run(process.execPath, 'run', 'content:check', ...options);
}

function enableFrench(): void {
	const configured = readFileSync(path.join(root, LOCALES_SOURCE), 'utf8');
	const english = "en: { dir: 'ltr' }";
	write(LOCALES_SOURCE, configured.replace(english, `${english}, fr: { dir: 'ltr' }`));
}

function commit() {
	return run('git', 'commit', '-m', 'Check staged content');
}

function expectSnapshotRemoved(): void {
	const prefix = 'samata-content-index-';
	const snapshots = readdirSync(scratch).filter((file) => file.startsWith(prefix));
	expect(snapshots).toEqual([]);
}

beforeEach(() => {
	root = mkdtempSync(path.join(tmpdir(), 'samata-content-check-test-'));
	scratch = path.join(root, 'tmp');
	mkdirSync(scratch);
	write('.gitignore', 'node_modules\ntmp\n');
	write(
		'package.json',
		JSON.stringify({
			type: 'module',
			scripts: { 'content:check': 'bun run scripts/check-content.ts' }
		})
	);
	for (const file of [
		'.githooks/pre-commit',
		'scripts/build-content.ts',
		'scripts/check-content.ts',
		'scripts/config.ts',
		'scripts/dataset-datasheets.ts',
		'scripts/markdown.ts',
		'src/router/help-routes.ts',
		'src/common/content/fragment-policy.ts',
		'src/common/content/help-model-families.ts',
		LOCALES_SOURCE,
		'src/features/models/classifier-ids.ts',
		'src/features/models/model-catalogue.ts',
		'src/features/models/model-option-copy.ts',
		'src/features/models/model-presentation-policy.ts',
		'src/features/results/result-term-copy.ts',
		'src/router/reserved-content.ts'
	]) {
		const target = path.join(root, file);
		mkdirSync(path.dirname(target), { recursive: true });
		cpSync(path.join(ROOT_DIR, file), target);
	}
	cpSync(path.join(ROOT_DIR, 'scripts/help'), path.join(root, 'scripts/help'), {
		recursive: true
	});
	cpSync(path.join(ROOT_DIR, 'tests/fixtures/content/valid-en'), path.join(root, 'content'), {
		recursive: true
	});
	symlinkSync(path.join(ROOT_DIR, 'node_modules'), path.join(root, 'node_modules'), 'junction');
	write(ASSET, '<svg xmlns="http://www.w3.org/2000/svg"/>\n');
	write(PAGE, VALID_PAGE);
	write(DATASHEET, VALID_DATASHEET);

	git('init', '-q');
	git('config', 'user.name', 'Content Fixture');
	git('config', 'user.email', 'fixture@example.invalid');
	git('config', 'commit.gpgsign', 'false');
	git('config', 'core.hooksPath', '.githooks');
	const files = [
		'.githooks',
		'.gitignore',
		'content',
		'package.json',
		'public',
		'scripts',
		'src'
	];
	git('add', '--', ...files);
	const initial = commit();
	if (initial.code !== 0) throw new Error(initial.err);
});

afterEach(() => {
	if (root) rmSync(root, { recursive: true, force: true });
});

describe('content:check', () => {
	test('accepts a copy-only edit and uses public assets without emitting output', () => {
		write(PAGE, VALID_PAGE.replace('Updated copy.', 'Revised wording.'));
		const result = check();
		expect(result.code).toBe(0);
		expect(result.out).toContain('Authored Markdown passed validation.');
		expect(existsSync(path.join(root, 'content/en/pages/index.json'))).toBe(false);
		expect(existsSync(path.join(root, 'dev'))).toBe(false);
		expect(existsSync(path.join(root, 'dist'))).toBe(false);
	});

	test('reports all article and datasheet errors in path order', () => {
		write(PAGE, `---\ntitle: [malformed\n---\n\n${INVALID_PAGE}`);
		write(DATASHEET, INVALID_DATASHEET);
		rmSync(path.join(root, 'content/en/pages/privacy-policy.md'));
		const result = check();
		expect(result.code).toBe(1);
		const datasheet = result.err.indexOf('datasets/sample/datasheet.md: image');
		const anchor = result.err.indexOf('en/pages/about.md: broken same-fragment anchor');
		const yaml = result.err.indexOf('en/pages/about.md: invalid front matter');
		const required = result.err.indexOf('en/pages/privacy-policy.md: missing base-locale');
		expect(datasheet).toBeGreaterThanOrEqual(0);
		expect(anchor).toBeGreaterThan(datasheet);
		expect(yaml).toBeGreaterThan(anchor);
		expect(required).toBeGreaterThan(yaml);
	});

	test('checks for orphan translations with the configured locales', () => {
		enableFrench();
		write('content/fr/pages/orphan.md', '# Orphan\n\nTranslation.\n');
		const result = check();
		expect(result.code).toBe(1);
		expect(result.err).toContain("fr/pages/orphan.md: translation 'orphan' has no matching");
	});

	test('DOC-PIPE-2: checks Help links and translated metadata in both source snapshots', () => {
		enableFrench();
		const validHub = `${HUB_HEADER}[Open the fixture article](/help/example)\n`;
		write(HELP_HUB, validHub);
		write(HELP_WORKFLOW, WORKFLOW_ARTICLE);
		write(FRENCH_HELP_WORKFLOW, WORKFLOW_ARTICLE.replace('title: Example', 'title: Exemple'));
		git('add', '--', LOCALES_SOURCE, HELP_HUB, HELP_WORKFLOW, FRENCH_HELP_WORKFLOW);

		expect(check().code).toBe(0);
		expect(check('--staged').code).toBe(0);
		expect(existsSync(path.join(root, 'content/en/help/index.json'))).toBe(false);

		write(HELP_HUB, validHub.replace('/help/example', '/help/missing'));
		write(
			FRENCH_HELP_WORKFLOW,
			WORKFLOW_ARTICLE.replace('title: Example', 'unknown: example\ntitle: Exemple')
		);
		const working = check();
		expect(working.code).toBe(1);
		expect(working.err).toContain('HELP-LINK-1');
		expect(working.err).toContain('HELP-META-1');
		expect(check('--staged').code).toBe(0);

		git('add', '--', HELP_HUB, FRENCH_HELP_WORKFLOW);
		const staged = check('--staged');
		expect(staged.code).toBe(1);
		expect(staged.err).toContain('HELP-LINK-1');
		expect(staged.err).toContain('HELP-META-1');
		expectSnapshotRemoved();
	});
});

describe('pre-commit content validation', () => {
	test('DOC-FIG-2: rejects a staged Help figure deletion even when its working-tree copy is valid', () => {
		const figure =
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 5" width="10" height="5"><title>Fixture diagram</title><rect width="10" height="5" fill="#fff"/></svg>';
		write(HELP_HUB, `${HUB_HEADER}![Fixture figures](./fixture-diagram.svg)\n`);
		write(HELP_FIGURE, figure);
		git('add', '--', HELP_HUB, HELP_FIGURE);
		expect(commit().code).toBe(0);

		git('rm', '--', HELP_FIGURE);
		write(HELP_FIGURE, figure);
		const removal = check('--staged');
		expect(removal.code).toBe(1);
		expect(removal.err).toContain(
			"HELP-FIG-1: en/help/index.md: referenced figure './fixture-diagram.svg'"
		);
		expect(check().code).toBe(0);
		expectSnapshotRemoved();
	});

	test('rejects invalid staged content even after a fix in the working tree', () => {
		write(PAGE, INVALID_PAGE);
		git('add', '--', PAGE);
		write(PAGE, VALID_PAGE);

		const result = commit();
		expect(result.code).toBe(1);
		expect(result.err).toContain('en/pages/about.md: broken same-fragment anchor');
		expect(git('show', `:${PAGE}`)).toBe(INVALID_PAGE);
		expect(readFileSync(path.join(root, PAGE), 'utf8')).toBe(VALID_PAGE);
		expectSnapshotRemoved();
	});

	test('commits valid staged content even if the unstaged version is invalid', () => {
		const revised = VALID_PAGE.replace('Updated copy.', 'Revised wording.');
		write(PAGE, revised);
		git('add', '--', PAGE);
		write(PAGE, INVALID_PAGE);

		expect(commit().code).toBe(0);
		expect(git('show', `HEAD:${PAGE}`)).toBe(revised);
		expect(readFileSync(path.join(root, PAGE), 'utf8')).toBe(INVALID_PAGE);
		expectSnapshotRemoved();
	});

	test('rejects staged deletions and renames even without formatted files', () => {
		git('rm', '--', ASSET);
		write(ASSET, '<svg/>\n');
		const removal = commit();
		expect(removal.code).toBe(1);
		expect(removal.err).toContain('image "/assets/diagram.svg" does not exist');
		expectSnapshotRemoved();

		git('add', '--', ASSET);
		const required = 'content/en/pages/privacy-policy.md';
		git('mv', '--', required, 'content/en/pages/replacement.md');
		const rename = commit();
		expect(rename.code).toBe(1);
		expect(rename.err).toContain('en/pages/privacy-policy.md: missing base-locale');
		expectSnapshotRemoved();
	});

	test('skips compilation when only unrelated paths are staged', () => {
		write(PAGE, INVALID_PAGE);
		write('notes.txt', 'Unrelated notes.\n');
		git('add', '--', 'notes.txt');
		const result = commit();
		expect(result.code).toBe(0);
		expect(result.out).not.toContain('Authored Markdown passed validation.');
		expect(git('show', `HEAD:${PAGE}`)).toBe(VALID_PAGE);
		expectSnapshotRemoved();
	});
});
