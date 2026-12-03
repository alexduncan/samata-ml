import { ROOT_DIR } from './config';
import {
	auditHelpCorpus,
	collectAuthoredHelp,
	explainHelpFacts,
	helpImpact
} from './help/audit-report';

function changedFiles(ref: string): string[] {
	const result = Bun.spawnSync(['git', 'diff', '--name-only', '-z', ref, '--'], {
		cwd: ROOT_DIR
	});
	if (result.exitCode !== 0)
		throw new Error(result.stderr.toString().trim() || 'Unable to compare Help sources.');
	return result.stdout.toString().split('\0').filter(Boolean);
}

async function main(args: string[]): Promise<number> {
	const [first, second] = args;
	if (first === '--facts' && second && args.length === 2) {
		console.log(
			JSON.stringify(
				explainHelpFacts(second),
				(_, value) => (typeof value === 'function' ? { fn: String(value) } : value),
				2
			)
		);
		return 0;
	}
	let json = false;
	let requireReviewed = false;
	let since: string | undefined;
	for (let index = 0; index < args.length; index++) {
		const arg = args[index];
		const next = args[index + 1];
		if (arg === '--json') json = true;
		else if (arg === '--require-reviewed') requireReviewed = true;
		else if (arg === '--since' && next && !next.startsWith('-')) {
			since = next;
			index++;
		} else
			throw new Error(
				'Usage: bun run audit:docs [--json] [--since <git-ref>] [--require-reviewed] or --facts <model-id>[.<option>]'
			);
	}
	const articles = await collectAuthoredHelp();
	const report = await auditHelpCorpus(articles, requireReviewed);
	const impact = since ? helpImpact(articles.values(), changedFiles(since)) : undefined;
	if (json) {
		console.log(JSON.stringify(report, null, 2));
	} else {
		for (const { rule, level, path, line, message } of report.findings) {
			console.log(`${level} ${rule} ${path}${line ? `:${line}` : ''}: ${message}`);
		}
		console.log('Help coverage');
		for (const [family, counts] of Object.entries(report.coverage.families)) {
			console.log(`  ${family}: ${counts.documented} documented, ${counts.pending} pending`);
		}
		console.log(
			`Review locks: ${report.lock.stale.length} stale, ${report.lock.unreviewed.length} unreviewed`
		);
	}
	if (impact) {
		const summary = ['Impact', ...impact.map((article) => `  ${article}`)].join('\n');
		if (json) console.error(summary);
		else console.log(summary);
	}
	return report.findings.some(({ level }) => level === 'error') ? 1 : 0;
}

try {
	process.exitCode = await main(process.argv.slice(2));
} catch (error) {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
}
