import type { HelpPath } from '../../src/types/routes';
import { isClassifierId } from '../../src/features/models/classifier-ids';
import { CONTENT_DIR } from '../config';
import { escapeHtml } from '../markdown';
import { collectHelpArticleSources, type HelpArticleSource } from './article-sources';
import { auditHelpArticles, type HelpAuditFinding } from './audit';
import { checkHelpCoverage, getDocumentedHelpKeys, getExposedHelpKeys } from './coverage';
import { checkHelpFacts, readHelpDocsLock } from './lock';
import { getHelpModelFamily, HELP_FAMILY_SLUGS } from './model-families';
import {
	articleFactsBundle,
	buildOptionFacts,
	HELP_FACT_SOURCES,
	renderOptionFactRows
} from './option-facts';
import { HELP_RESULT_TERM_SOURCE, helpResultTermsSurface } from './result-terms';
import { checkHelpUiLabels } from './ui-labels';

/** Versioned report for the Help maintenance command. */
export interface HelpAuditReport {
	readonly version: 1;
	readonly findings: readonly HelpAuditFinding[];
	readonly coverage: {
		readonly families: Record<string, { documented: number; pending: number }>;
	};
	readonly lock: {
		readonly stale: readonly HelpPath[];
		readonly unreviewed: readonly HelpPath[];
	};
}

/** Reads base-locale Help sources and reports any invalid source metadata. */
export async function collectAuthoredHelp(
	contentDir = CONTENT_DIR
): Promise<ReadonlyMap<HelpPath, HelpArticleSource>> {
	const errors: string[] = [];
	const { articles } = await collectHelpArticleSources(contentDir, 'en', errors);
	if (errors.length) throw new Error(errors.join('\n'));
	return articles;
}

function fromDiagnostic(diagnostic: string): HelpAuditFinding {
	const separator = diagnostic.indexOf(': ');
	const message = diagnostic.slice(separator + 2);
	const topic = /\/help(?:\/[a-z\d-]+)*/.exec(message)?.[0] as HelpPath | undefined;
	return {
		rule: diagnostic.slice(0, separator),
		level: 'error',
		path: topic ?? '/help',
		message
	};
}

/** Runs the editorial, source label, coverage and review checks for the current corpus. */
export async function auditHelpCorpus(
	articles: ReadonlyMap<HelpPath, HelpArticleSource>,
	requireReviewed = false
): Promise<HelpAuditReport> {
	const lock = await readHelpDocsLock();
	const [editorial, labels, facts] = await Promise.all([
		auditHelpArticles(articles),
		checkHelpUiLabels(articles),
		checkHelpFacts(articles, lock)
	]);
	const staleLocks = facts.map(fromDiagnostic);
	const unreviewed = [...articles.keys()]
		.filter((topic) => lock.articles[topic]?.status === 'unreviewed')
		.sort();
	const findings: HelpAuditFinding[] = [
		...editorial,
		...labels,
		...staleLocks,
		...checkHelpCoverage(articles.values(), lock.pending).map(fromDiagnostic)
	];
	for (const topic of unreviewed) {
		findings.push({
			rule: 'HELP-FACT-2',
			level: requireReviewed ? 'error' : 'warning',
			path: topic,
			message: 'Help article is awaiting independent review.'
		});
	}
	findings.sort(
		(a, b) =>
			a.path.localeCompare(b.path, 'en') ||
			(a.line ?? 0) - (b.line ?? 0) ||
			a.rule.localeCompare(b.rule, 'en')
	);

	const families: HelpAuditReport['coverage']['families'] = Object.fromEntries(
		Object.values(HELP_FAMILY_SLUGS).map((slug) => [slug, { documented: 0, pending: 0 }])
	);
	const documented = getDocumentedHelpKeys(articles.values());
	const documentedKeys = new Set([...documented.models, ...documented.options]);
	const pendingKeys = new Set([...lock.pending.models, ...lock.pending.options]);
	const exposed = getExposedHelpKeys();
	for (const key of [...exposed.models, ...exposed.options]) {
		const model = key.split('.', 1)[0]!;
		if (!isClassifierId(model)) continue;
		const slug = getHelpModelFamily(model);
		const family = slug ? families[slug] : undefined;
		if (!family) continue;
		if (documentedKeys.has(key)) family.documented++;
		if (pendingKeys.has(key)) family.pending++;
	}
	return {
		version: 1,
		findings,
		coverage: { families },
		lock: { stale: [...new Set(staleLocks.map(({ path }) => path))].sort(), unreviewed }
	};
}

const FACT_SOURCES = new Set([
	'src/features/models/model-presentation-policy.ts',
	'src/features/models/model-option-copy.ts',
	'src/features/models/model-catalogue.ts',
	'src/features/models/model-options.ts',
	'package.json',
	'.bun-version',
	'dprint.json'
]);

/** Lists articles affected by changes to their declared UI sources or their facts inputs. */
export function helpImpact(
	articles: Iterable<HelpArticleSource>,
	files: readonly string[]
): HelpPath[] {
	const changed = new Set(files);
	const termsChanged = changed.has(HELP_RESULT_TERM_SOURCE);
	const factsChanged = files.some(
		(file) => FACT_SOURCES.has(file) || file.startsWith('vendor/web-ml/')
	);
	return [...articles]
		.filter(({ entry, markdown }) => {
			const { surfaces } = markdown.data;
			const usesFacts =
				entry.docType === 'model' ||
				entry.docType === 'model-family' ||
				entry.docType === 'hyperparameter';
			return (
				(factsChanged && usesFacts) ||
				(termsChanged && helpResultTermsSurface(entry.path) !== undefined) ||
				(Array.isArray(surfaces) && surfaces.some((surface) => changed.has(surface)))
			);
		})
		.map(({ entry }) => entry.path)
		.sort();
}

/** Supplies the same public catalogue facts and rendered setting rows used by the Help compiler. */
export function explainHelpFacts(key: string) {
	const [model, option, ...extra] = key.split('.');
	if (!model || !isClassifierId(model) || option === '' || extra.length) {
		throw new Error(`Unknown model or option '${key}'`);
	}
	const factsFor = buildOptionFacts(HELP_FACT_SOURCES);
	if (option) {
		const facts = factsFor(model, option);
		return { facts, rows: renderOptionFactRows(facts, option, 'en', escapeHtml) };
	}
	const slug = getHelpModelFamily(model);
	if (!slug) throw new Error(`No Help family for '${model}'`);
	const relevant = getExposedHelpKeys().options.filter((key) => key.startsWith(`${model}.`));
	return {
		facts: articleFactsBundle({
			entry: { docType: 'model', path: `/help/models/${slug}/${model}`, models: [model] }
		}),
		rows: Object.fromEntries(
			relevant.map((key) => {
				const option = key.slice(model.length + 1);
				return [
					option,
					renderOptionFactRows(factsFor(model, option), option, 'en', escapeHtml)
				];
			})
		)
	};
}
