import { expect, test } from 'bun:test';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT_DIR } from '../scripts/config';
import {
	collectAuthoredHelp,
	helpImpact,
	type HelpAuditReport
} from '../scripts/help/audit-report';
import { DPRINT_VERSION, runHelpDocsCommand, type HelpFormatter } from '../scripts/help/lock';

test('DOC-AUD-4: the JSON audit contract lists coverage, review status and findings', () => {
	const result = Bun.spawnSync([process.execPath, 'run', 'audit:docs', '--json'], {
		cwd: ROOT_DIR
	});
	expect(result.exitCode).toBe(0);
	const report = JSON.parse(result.stdout.toString()) as HelpAuditReport;
	expect(Object.keys(report)).toEqual(['version', 'findings', 'coverage', 'lock']);
	expect(report.version).toBe(1);
	expect(report.coverage.families['neural-networks']).toMatchObject({
		documented: expect.any(Number),
		pending: expect.any(Number)
	});
	expect(report.lock.stale).toEqual([]);
	expect(
		report.findings
			.filter(({ rule }) => rule === 'HELP-FACT-2')
			.map(({ path }) => path)
			.sort()
	).toEqual([...report.lock.unreviewed].sort());

	const strict = Bun.spawnSync(
		[process.execPath, 'run', 'audit:docs', '--json', '--require-reviewed'],
		{ cwd: ROOT_DIR }
	);
	expect(strict.exitCode).toBe(report.lock.unreviewed.length ? 1 : 0);
	const reviewed = JSON.parse(strict.stdout.toString()) as HelpAuditReport;
	for (const finding of reviewed.findings.filter(({ rule }) => rule === 'HELP-FACT-2')) {
		expect(finding.level).toBe('error');
	}
});

test('DOC-AUD-4: facts output reuses the rendered catalogue, policy and wording', () => {
	const result = Bun.spawnSync(
		[process.execPath, 'run', 'audit:docs', '--facts', 'mlp-classifier.activation'],
		{ cwd: ROOT_DIR }
	);
	expect(result.exitCode).toBe(0);
	const value = JSON.parse(result.stdout.toString());
	expect(value.facts).toMatchObject({
		catalogue: { name: 'activation' },
		policy: { kind: 'select' },
		messages: { 'opt.activation.name': expect.any(String) }
	});
	expect(value.rows.defaultValue).toContain('<code>relu</code>');
	expect(value.rows.choices).toContain('<code>logistic</code>');
});

test('DOC-AUD-4: impact includes changed UI surfaces and catalogue fact sources', async () => {
	const articles = await collectAuthoredHelp();
	const configuration = articles.get('/help/configure-model')!;
	const model = {
		...configuration,
		entry: { ...configuration.entry, docType: 'model', path: '/help/models/example' }
	} as const;
	expect(
		helpImpact([configuration, model], ['src/features/models/app-model-configuration.ts'])
	).toContain(configuration.entry.path);
	expect(
		helpImpact([configuration, model], ['src/features/models/model-presentation-policy.ts'])
	).toEqual([model.entry.path]);
	expect(
		helpImpact([configuration, model], ['src/features/models/model-option-copy.ts'])
	).toEqual([configuration.entry.path, model.entry.path]);
});

test('CORE-TERMS-2: the results inventory change affects only the two glossary guides', async () => {
	const articles = await collectAuthoredHelp();
	const workflow = articles.get('/help/configure-model')!;
	const routes = [
		'/help/metrics/comparing-models',
		'/help/metrics/understanding-results'
	] as const;
	const guides = routes.map((path) => ({ ...workflow, entry: { ...workflow.entry, path } }));
	expect(
		helpImpact(
			[...guides, workflow, articles.get('/help/metrics')!],
			['src/features/results/result-term-copy.ts']
		)
	).toEqual([...routes]);
});

test('DOC-AUD-6: locking and acceptance reject writing errors and permit warnings', async () => {
	const scratch = await mkdtemp(path.join(tmpdir(), 'samata-help-audit-lock-'));
	const contentDir = path.join(scratch, 'content');
	const lockFile = path.join(contentDir, 'help-docs.lock.json');
	const topic = '/help';
	const article = path.join(contentDir, 'en/help/index.md');
	const formatter: HelpFormatter = {
		version: () => `dprint ${DPRINT_VERSION}`,
		format() {},
		check() {}
	};
	const lock = () =>
		runHelpDocsCommand('lock', ['--agent', 'Fixture Writer', topic], { contentDir, formatter });
	const accept = () =>
		runHelpDocsCommand('accept', ['--reviewer', 'Fixture Reviewer', topic], {
			contentDir,
			formatter
		});
	try {
		await cp(path.join(ROOT_DIR, 'tests/fixtures/content/valid-en'), contentDir, {
			recursive: true
		});
		await writeFile(
			lockFile,
			JSON.stringify({ version: 1, pending: { models: [], options: [] }, articles: {} })
		);
		await lock();
		const before = await readFile(lockFile, 'utf8');
		const source = await readFile(article, 'utf8');
		await writeFile(article, `${source}\nCheck the color of the example.\n`);
		await expect(lock()).rejects.toThrow('HELP-LINT-1');
		await expect(accept()).rejects.toThrow('HELP-LINT-1');
		expect(await readFile(lockFile, 'utf8')).toBe(before);

		await writeFile(
			article,
			`${source}\nCheck the colour of the example.\n\n${'Look '.repeat(91).trim()}.\n`
		);
		await lock();
		await accept();
		const reviewed = JSON.parse(await readFile(lockFile, 'utf8'));
		expect(reviewed.articles[topic].status).toBe('reviewed');
	} finally {
		await rm(scratch, { recursive: true, force: true });
	}
});
