import { createHash } from 'node:crypto';
import {
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rename,
	rm,
	rmdir,
	stat,
	writeFile
} from 'node:fs/promises';
import path from 'node:path';
import { format, resolveConfig } from 'prettier';
import { isAllowedHref } from '../../src/common/content/fragment-policy';
import { BASE_LOCALE } from '../../src/config/locales';
import type { HelpPath } from '../../src/types/routes';
import { buildContent, ContentValidationError } from '../build-content';
import { CONTENT_DIR, PUBLIC_DIR, ROOT_DIR } from '../config';
import { helpFigureReferences } from '../markdown';
import { collectHelpArticleSources, type HelpArticleSource } from './article-sources';
import { auditHelpArticles } from './audit';
import { getDocumentedHelpKeys, getExposedHelpKeys, type HelpKeys } from './coverage';
import { parseHelpArticleTokens } from './markdown-directives';
import { articleFactsBundle, type HelpFactSources } from './option-facts';
import { helpResultTerms, helpResultTermsSurface, type HelpResultTermCopy } from './result-terms';
import { checkHelpUiLabels } from './ui-labels';

/** Formatter version shared by the Help review commands and the CI format check. */
export const DPRINT_VERSION = '0.65.0';

/** Path to the repository's Help review lock. */
export const HELP_LOCK_PATH = path.join(CONTENT_DIR, 'help-docs.lock.json');

/** Source and model facts fingerprints for an authored article. */
export interface HelpArticleHashes {
	readonly contentHash: string;
	readonly factsHash: string;
}

/** One author lock or independent review of the current article and its facts. */
export type LockedHelpArticle = HelpArticleHashes & {
	readonly lockedBy: string;
	readonly locked: string;
} & (
		| { readonly status: 'unreviewed' }
		| { readonly status: 'reviewed'; readonly reviewedBy: string; readonly reviewed: string }
	);

/** Coverage still pending and the review status of each current Help article. */
export interface HelpDocsLock {
	readonly version: 1;
	readonly pending: HelpKeys;
	readonly articles: Readonly<Record<string, LockedHelpArticle>>;
}

/** Local formatter operations, replaceable by tests for deterministic failures. */
export interface HelpFormatter {
	version(): string;
	format(files: readonly string[]): void;
	check(files: readonly string[]): void;
}

/** Sources and formatter used by the Help lock commands. */
export interface HelpLockOptions {
	readonly contentDir?: string;
	readonly formatter?: HelpFormatter;
}

const DIGEST = /^sha256:[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isStringList(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isLockedArticle(value: unknown): value is LockedHelpArticle {
	if (!isRecord(value)) return false;
	const { contentHash, factsHash, lockedBy, locked, status, reviewedBy, reviewed } = value;
	if (
		typeof contentHash !== 'string' ||
		!DIGEST.test(contentHash) ||
		typeof factsHash !== 'string' ||
		(factsHash !== 'none' && !DIGEST.test(factsHash)) ||
		typeof lockedBy !== 'string' ||
		!lockedBy.trim() ||
		typeof locked !== 'string' ||
		!DATE.test(locked)
	)
		return false;
	return status === 'unreviewed'
		? reviewedBy === undefined && reviewed === undefined
		: status === 'reviewed' &&
				typeof reviewedBy === 'string' &&
				!!reviewedBy.trim() &&
				typeof reviewed === 'string' &&
				DATE.test(reviewed);
}

/** Reads and validates the versioned Help review lock. */
export async function readHelpDocsLock(file = HELP_LOCK_PATH): Promise<HelpDocsLock> {
	const value: unknown = JSON.parse(await readFile(file, 'utf8'));
	if (
		!isRecord(value) ||
		value.version !== 1 ||
		!isRecord(value.pending) ||
		!isStringList(value.pending.models) ||
		!isStringList(value.pending.options) ||
		!isRecord(value.articles) ||
		!Object.values(value.articles).every(isLockedArticle)
	)
		throw new Error(`Invalid Help review lock in ${file}`);
	return {
		version: 1,
		pending: { models: value.pending.models, options: value.pending.options },
		articles: value.articles as Record<string, LockedHelpArticle>
	};
}

function canonicalise(value: unknown): unknown {
	if (typeof value === 'function') return { fn: String(value) };
	if (Array.isArray(value)) return value.map(canonicalise);
	if (!isRecord(value)) return value;
	return Object.fromEntries(
		Object.keys(value)
			.sort()
			.map((key) => [key, canonicalise(value[key])])
	);
}

function digest(value: string): string {
	return `sha256:${createHash('sha256').update(value).digest('hex')}`;
}

/** Hashes the article and referenced SVG source bytes and the canonical facts bundle. */
export async function computeHelpArticleHashes(
	article: HelpArticleSource,
	sources?: HelpFactSources,
	resultTermCopy?: HelpResultTermCopy
): Promise<HelpArticleHashes> {
	const source = createHash('sha256');
	const articleDirectory = path.dirname(article.filePath);
	source.update((await readFile(article.filePath, 'utf8')).replaceAll('\r\n', '\n'));
	for (const name of helpFigureReferences(article.markdown)) {
		source.update(name);
		source.update(
			(await readFile(path.join(articleDirectory, name), 'utf8')).replaceAll('\r\n', '\n')
		);
	}
	const termsSurface = helpResultTermsSurface(article.entry.path);
	const terms =
		termsSurface &&
		parseHelpArticleTokens(article, new Map()).some(
			(token) => token.type === 'helpBlock' && token.termsSurface === termsSurface
		);
	const facts = terms
		? helpResultTerms(termsSurface, resultTermCopy)
		: articleFactsBundle(article, sources);
	return {
		contentHash: `sha256:${source.digest('hex')}`,
		factsHash: facts === undefined ? 'none' : digest(JSON.stringify(canonicalise(facts)))
	};
}

/** Reports missing locks, changes to locked content or facts, and orphan lock entries. */
export async function checkHelpFacts(
	articles: ReadonlyMap<HelpPath, HelpArticleSource>,
	lock: HelpDocsLock,
	sources?: HelpFactSources,
	resultTermCopy?: HelpResultTermCopy
): Promise<string[]> {
	const errors: string[] = [];
	for (const [topic, article] of articles) {
		const locked = lock.articles[topic];
		if (!locked) {
			errors.push(`HELP-FACT-1: '${topic}' has no lock entry`);
			continue;
		}
		const hashes = await computeHelpArticleHashes(article, sources, resultTermCopy);
		if (hashes.contentHash !== locked.contentHash)
			errors.push(`HELP-FACT-1: '${topic}' content changed`);
		if (hashes.factsHash !== locked.factsHash)
			errors.push(`HELP-FACT-1: '${topic}' facts changed`);
	}
	for (const topic of Object.keys(lock.articles)) {
		if (!articles.has(topic as HelpPath))
			errors.push(`HELP-FACT-1: '${topic}' has a stale lock entry`);
	}
	return errors.sort();
}

function dprint(args: readonly string[]): string {
	const result = Bun.spawnSync(['dprint', ...args], { cwd: ROOT_DIR });
	if (result.exitCode !== 0) {
		throw new Error(
			result.stderr.toString().trim() || result.stdout.toString().trim() || 'dprint failed'
		);
	}
	return result.stdout.toString().trim();
}

const formatterOnPath: HelpFormatter = {
	version: () => dprint(['--version']),
	format: (files) => {
		dprint(['fmt', '--config', 'dprint.json', '--', ...files]);
	},
	check: (files) => {
		dprint(['check', '--config', 'dprint.json', '--', ...files]);
	}
};

function verifyFormatter(formatter: HelpFormatter): void {
	let version: string;
	try {
		version = formatter
			.version()
			.trim()
			.replace(/^dprint\s+/, '');
	} catch (cause) {
		throw new Error(`dprint ${DPRINT_VERSION} is required`, { cause });
	}
	if (version !== DPRINT_VERSION) {
		throw new Error(`dprint ${DPRINT_VERSION} is required (found ${version || 'no version'})`);
	}
}

function isHelpTopic(value: string): value is HelpPath {
	return (value === '/help' || value.startsWith('/help/')) && isAllowedHref(value);
}

async function findArticleFiles(
	contentDir: string,
	topics: readonly HelpPath[]
): Promise<string[]> {
	const root = await realpath(contentDir);
	const domain = path.join(root, BASE_LOCALE, 'help');
	return Promise.all(
		topics.map(async (topic) => {
			const relative = topic.slice('/help/'.length);
			const location = path.join(domain, relative);
			const candidates = relative
				? [`${location}.md`, path.join(location, 'index.md')]
				: [path.join(location, 'index.md')];
			const matches: string[] = [];
			for (const candidate of candidates) {
				try {
					if (
						(await realpath(candidate)) === candidate &&
						(await stat(candidate)).isFile()
					)
						matches.push(candidate);
				} catch (error) {
					if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
				}
			}
			if (matches.length !== 1)
				throw new Error(`Expected one authored article for '${topic}'`);
			return matches[0]!;
		})
	);
}

async function validatedArticles(
	contentDir: string
): Promise<ReadonlyMap<HelpPath, HelpArticleSource>> {
	try {
		await buildContent(ROOT_DIR, { contentDir, assetRoot: PUBLIC_DIR, validateOnly: true });
	} catch (error) {
		if (!(error instanceof ContentValidationError)) throw error;
		throw new Error(error.diagnostics.join('\n'), { cause: error });
	}
	const errors: string[] = [];
	const { articles } = await collectHelpArticleSources(contentDir, BASE_LOCALE, errors);
	if (errors.length) throw new Error(errors.join('\n'));
	const [editorial, labels] = await Promise.all([
		auditHelpArticles(articles),
		checkHelpUiLabels(articles)
	]);
	const blocking = [...editorial, ...labels].filter(({ level }) => level === 'error');
	if (blocking.length) {
		throw new Error(
			blocking.map(({ rule, path, message }) => `${rule}: ${path}: ${message}`).join('\n')
		);
	}
	return articles;
}

function addPending(
	keys: readonly string[],
	pending: HelpKeys,
	articles: Iterable<HelpArticleSource>
): HelpKeys {
	const exposed = getExposedHelpKeys();
	const documented = getDocumentedHelpKeys(articles);
	const models = new Set(pending.models);
	const options = new Set(pending.options);
	for (const key of keys) {
		const kind = key.includes('.') ? 'options' : 'models';
		if (!exposed[kind].includes(key)) throw new Error(`Unknown or unexposed Help key '${key}'`);
		if (documented[kind].includes(key))
			throw new Error(`Help key '${key}' is already documented`);
		(kind === 'models' ? models : options).add(key);
	}
	return { models: [...models].sort(), options: [...options].sort() };
}

async function writeHelpLock(
	file: string,
	previous: HelpDocsLock,
	lock: HelpDocsLock
): Promise<void> {
	const config = await resolveConfig(file);
	const bytes = await format(JSON.stringify(lock), { ...config, parser: 'json' });
	const parent = path.dirname(path.dirname(file));
	const writeGuard = path.join(parent, '.help-lock-write');
	try {
		await mkdir(writeGuard);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
		throw new Error('Another Help lock write is in progress.', { cause: error });
	}
	try {
		if (JSON.stringify(await readHelpDocsLock(file)) !== JSON.stringify(previous)) {
			throw new Error(
				'The Help lock changed while this command was running. Retry with the updated lock.'
			);
		}
		const scratch = await mkdtemp(path.join(parent, '.help-lock-'));
		try {
			const next = path.join(scratch, path.basename(file));
			await writeFile(next, bytes);
			await rename(next, file);
		} finally {
			await rm(scratch, { recursive: true, force: true });
		}
	} finally {
		await rmdir(writeGuard);
	}
}

/** Formats and locks authored Help, accepts an independent review, or adds explicit pending keys. */
export async function runHelpDocsCommand(
	mode: 'lock' | 'accept',
	args: readonly string[],
	options: HelpLockOptions = {}
): Promise<string[]> {
	const contentDir = options.contentDir ?? CONTENT_DIR;
	const formatter = options.formatter ?? formatterOnPath;
	const lockFile = path.join(contentDir, 'help-docs.lock.json');
	const pendingKeys = mode === 'lock' && args[0] === '--add-pending' ? args.slice(1) : undefined;
	const [flag, agent, ...rawTopics] = args;
	const topics = [...new Set(rawTopics)].filter(isHelpTopic);
	const expectedFlag = mode === 'lock' ? '--agent' : '--reviewer';
	if (
		pendingKeys
			? pendingKeys.length === 0
			: flag !== expectedFlag ||
				!agent?.trim() ||
				topics.length !== new Set(rawTopics).size ||
				topics.length === 0
	) {
		throw new Error(
			`Usage: bun run docs:${mode} ${expectedFlag} '<Agent (model)>' <help-path…>${mode === 'lock' ? ' or --add-pending <key…>' : ''}`
		);
	}
	verifyFormatter(formatter);
	if (!pendingKeys) {
		const files = await findArticleFiles(contentDir, topics);
		if (mode === 'lock') formatter.format(files);
		else formatter.check(files);
	}
	const articles = await validatedArticles(contentDir);
	const lock = await readHelpDocsLock(lockFile);
	if (pendingKeys) {
		const pending = addPending(pendingKeys, lock.pending, articles.values());
		await writeHelpLock(lockFile, lock, { ...lock, pending });
		return pendingKeys.map((key) => `Pending: ${key}`);
	}

	const selected = topics.map((topic) => {
		const article = articles.get(topic);
		if (!article) throw new Error(`Unknown Help article '${topic}'`);
		return article;
	});
	const entries = { ...lock.articles };
	const changes: string[] = [];
	const date = new Date().toISOString().slice(0, 10);
	for (const article of selected) {
		const { path: topic } = article.entry;
		const previous = entries[topic];
		const hashes = await computeHelpArticleHashes(article);
		const unchanged =
			previous?.contentHash === hashes.contentHash && previous.factsHash === hashes.factsHash;
		if (mode === 'accept') {
			if (!previous || !unchanged)
				throw new Error(`Stale or missing Help lock for '${topic}'. Run docs:lock first.`);
			entries[topic] = {
				...previous,
				status: 'reviewed',
				reviewedBy: agent!.trim(),
				reviewed: date
			};
			changes.push(`Reviewed: ${topic}`);
		} else if (!unchanged) {
			entries[topic] = {
				...hashes,
				status: 'unreviewed',
				lockedBy: agent!.trim(),
				locked: date
			};
			changes.push(`Locked: ${topic}`);
		}
	}
	const documented = getDocumentedHelpKeys(selected);
	const pending =
		mode === 'accept'
			? lock.pending
			: {
					models: lock.pending.models
						.filter((key) => !documented.models.includes(key))
						.sort(),
					options: lock.pending.options
						.filter((key) => !documented.options.includes(key))
						.sort()
				};
	if (changes.length || JSON.stringify(pending) !== JSON.stringify(lock.pending)) {
		const sorted = Object.fromEntries(
			Object.keys(entries)
				.sort()
				.map((topic) => [topic, entries[topic]!])
		);
		await writeHelpLock(lockFile, lock, { version: 1, pending, articles: sorted });
	}
	return changes;
}
