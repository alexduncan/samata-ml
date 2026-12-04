import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import type { Locale } from '../../src/config/locales';
import { isClassifierId } from '../../src/features/models/model-catalogue';
import { getOptionPolicy } from '../../src/features/models/model-presentation-policy';
import type { HelpDocType, HelpEntry } from '../../src/types/content';
import type { HelpPath } from '../../src/types/routes';
import { ROOT_DIR } from '../config';
import { parseMarkdownSource, type ParsedMarkdownSource } from '../markdown';
import { getHelpModelFamily, HELP_FAMILY_SLUGS } from './model-families';
import { helpResultTermsSurface } from './result-terms';

const HELP_SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HELP_FILE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.(md|svg)$/;
const SECTIONS: ReadonlySet<string> = new Set(['models', 'concepts', 'metrics']);
const FAMILY_SLUGS: ReadonlySet<string> = new Set(Object.values(HELP_FAMILY_SLUGS));
const COMMON_FIELDS: ReadonlySet<string> = new Set([
	'docType',
	'title',
	'description',
	'order',
	'surfaces'
]);
const EXTRA_FIELDS = {
	hub: [],
	section: [],
	workflow: [],
	'model-family': [],
	model: [],
	hyperparameter: ['option', 'models'],
	concept: ['summary', 'terms'],
	metric: []
} as const satisfies Readonly<Record<HelpDocType, readonly string[]>>;

/** Parsed input and metadata for one authored Help article. */
export interface HelpArticleSource {
	/** Entry metadata available before rendering, without fragment URL or heading IDs. */
	readonly entry: Omit<HelpEntry, 'url' | 'headings'>;
	/** Concept summary used in generated callouts. */
	readonly summary?: string;
	/** Source relative to the authored content directory, for diagnostics. */
	readonly sourcePath: string;
	/** Article file. */
	readonly filePath: string;
	/** Article path below its locale's help directory, without the `.md` suffix. */
	readonly fragmentPath: string;
	/** Parsed Markdown body and front matter. */
	readonly markdown: ParsedMarkdownSource;
}

function isHelpDocType(value: unknown): value is HelpDocType {
	return typeof value === 'string' && Object.hasOwn(EXTRA_FIELDS, value);
}

/** Names of the permitted Help article archetypes. */
export const HELP_DOC_TYPES: ReadonlySet<string> = new Set(Object.keys(EXTRA_FIELDS));

function kebabOption(name: string): string {
	return name
		.replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
		.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
		.toLowerCase();
}

function matchesPath(docType: HelpDocType, segments: readonly string[], option?: string): boolean {
	const [section, family, modelOrOption, modelOption] = segments;
	const familySlug = family ?? '';
	const resultGuide = helpResultTermsSurface(`/help/${segments.join('/')}`) !== undefined;
	const isFamily = section === 'models' && FAMILY_SLUGS.has(familySlug);
	switch (docType) {
		case 'hub':
			return segments.length === 0;
		case 'section':
			return segments.length === 1 && SECTIONS.has(section ?? '');
		case 'workflow':
			return (segments.length === 1 && !SECTIONS.has(section ?? '')) || resultGuide;
		case 'concept':
			return segments.length === 2 && section === 'concepts';
		case 'metric':
			return segments.length === 2 && section === 'metrics' && !resultGuide;
		case 'model-family':
			return segments.length === 2 && isFamily;
		case 'model':
			return (
				segments.length === 3 &&
				isFamily &&
				typeof modelOrOption === 'string' &&
				isClassifierId(modelOrOption) &&
				getHelpModelFamily(modelOrOption) === familySlug
			);
		case 'hyperparameter': {
			if (!isFamily || !option) return false;
			const optionSlug = kebabOption(option);
			if (segments.length === 3) return modelOrOption === optionSlug;
			return (
				segments.length === 4 &&
				typeof modelOrOption === 'string' &&
				isClassifierId(modelOrOption) &&
				getHelpModelFamily(modelOrOption) === familySlug &&
				modelOption === optionSlug
			);
		}
	}
}

function nonEmptyString(value: unknown): string | undefined {
	return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function stringList(value: unknown): value is string[] {
	return Array.isArray(value) && value.length > 0 && value.every((item) => nonEmptyString(item));
}

function validSentenceCount(value: string, segmenter: Intl.Segmenter, max: number): boolean {
	return [...segmenter.segment(value)].length <= max;
}

async function isSourceFile(root: string, value: string): Promise<boolean> {
	if (!value.startsWith('src/') || value.includes('\\')) return false;
	const parts = value.split('/');
	if (parts.some((part) => !part || part === '.' || part === '..')) return false;
	try {
		const filename = await realpath(path.join(root, ...parts));
		const sourceRoot = path.join(await realpath(root), 'src') + path.sep;
		return filename.startsWith(sourceRoot) && (await stat(filename)).isFile();
	} catch {
		return false;
	}
}

interface HelpFile {
	readonly filePath: string;
	readonly fragmentPath: string;
	readonly segments: readonly string[];
}

/** Input files discovered in one locale's Help content directory. */
export interface HelpLocaleSources {
	/** Parsed article metadata keyed by its routed path. */
	readonly articles: ReadonlyMap<HelpPath, HelpArticleSource>;
	/** Absolute paths of the locale's authored, co-located SVG files. */
	readonly figures: ReadonlySet<string>;
}

async function discoverHelpFiles(
	contentDir: string,
	locale: string,
	errors: string[],
	figures: Set<string>
): Promise<HelpFile[]> {
	const files: HelpFile[] = [];
	async function visit(directory: string, relativeSegments: readonly string[]): Promise<void> {
		let entries;
		try {
			entries = await readdir(directory, { withFileTypes: true });
		} catch (error) {
			if (
				relativeSegments.length === 0 &&
				(error as NodeJS.ErrnoException).code === 'ENOENT'
			) {
				return;
			}
			throw error;
		}
		for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
			if (entry.name === '.DS_Store') continue;
			const filePath = path.join(directory, entry.name);
			const sourcePath = path.relative(contentDir, filePath);
			if (entry.isDirectory()) {
				if (!HELP_SEGMENT.test(entry.name) || relativeSegments.length >= 4) {
					errors.push(
						`HELP-PATH-1: ${sourcePath}: expected a kebab-case Help directory at depth 4 or less`
					);
				} else {
					await visit(filePath, [...relativeSegments, entry.name]);
				}
				continue;
			}
			const match = entry.isFile() ? HELP_FILE.exec(entry.name) : null;
			if (!match) {
				errors.push(`HELP-PATH-1: ${sourcePath}: expected a kebab-case .md or .svg file`);
				continue;
			}
			if (match[2] === 'svg') {
				figures.add(filePath);
				continue;
			}
			const stem = match[1]!;
			const segments = stem === 'index' ? relativeSegments : [...relativeSegments, stem];
			if (segments.length > 4) {
				errors.push(
					`HELP-PATH-1: ${sourcePath}: Help article paths allow at most four segments below /help`
				);
				continue;
			}
			files.push({ filePath, fragmentPath: [...relativeSegments, stem].join('/'), segments });
		}
	}

	await visit(path.join(contentDir, locale, 'help'), []);
	return files;
}

async function prepareArticle(
	file: HelpFile,
	articlePath: HelpPath,
	contentDir: string,
	locale: string,
	errors: string[]
): Promise<HelpArticleSource | undefined> {
	const sourcePath = path.relative(contentDir, file.filePath);
	const metadataError = (reason: string) => errors.push(`HELP-META-1: ${sourcePath}: ${reason}`);
	const markdown = parseMarkdownSource(await readFile(file.filePath, 'utf8'));
	if (markdown.error) {
		metadataError(markdown.error);
		return undefined;
	}
	const { data } = markdown;
	const { docType, option: rawOption, models: rawModels } = data;
	if (!isHelpDocType(docType)) {
		metadataError(`front matter 'docType' must name a Help article archetype`);
		return undefined;
	}
	const extraFields: readonly string[] = EXTRA_FIELDS[docType];
	for (const key of Object.keys(data)) {
		if (!COMMON_FIELDS.has(key) && !extraFields.includes(key)) {
			metadataError(`unknown front matter key '${key}' for docType '${docType}'`);
		}
	}

	const title = nonEmptyString(data.title);
	const description = nonEmptyString(data.description);
	const sentenceSegmenter = new Intl.Segmenter(locale, { granularity: 'sentence' });
	if (!title || [...title].length > 70) metadataError(`'title' must contain 1–70 characters`);
	if (
		!description ||
		[...description].length > 160 ||
		!validSentenceCount(description, sentenceSegmenter, 1)
	) {
		metadataError(`'description' must be one sentence of at most 160 characters`);
	}
	const order = data.order ?? 1000;
	if (typeof order !== 'number' || !Number.isInteger(order) || data.order === null) {
		metadataError(`'order' must be an integer`);
	}
	if (data.surfaces !== undefined || docType === 'workflow') {
		if (!stringList(data.surfaces)) {
			metadataError(
				`'surfaces' must be a non-empty list of existing repository-relative paths under src/`
			);
		} else {
			for (const surface of data.surfaces) {
				if (!(await isSourceFile(ROOT_DIR, surface))) {
					metadataError(`surface '${surface}' is not an existing file under src/`);
				}
			}
		}
	}

	const summary = docType === 'concept' ? nonEmptyString(data.summary) : undefined;
	if (docType === 'concept') {
		if (
			!summary ||
			[...summary].length > 280 ||
			!validSentenceCount(summary, sentenceSegmenter, 2)
		) {
			metadataError(`'summary' must be one or two sentences of at most 280 characters`);
		}
		if (data.terms !== undefined && !stringList(data.terms)) {
			metadataError(`'terms' must be a non-empty list of phrases`);
		}
	}

	const option = docType === 'hyperparameter' ? nonEmptyString(rawOption) : undefined;
	let models: readonly string[] | undefined;
	if (docType === 'hyperparameter') {
		if (!option || option !== rawOption)
			metadataError(`'option' must be an exact catalogue option name`);
		if (
			!stringList(rawModels) ||
			!rawModels.every(isClassifierId) ||
			new Set(rawModels).size !== rawModels.length
		) {
			metadataError(`'models' must list distinct classifier identifiers`);
		} else {
			models = rawModels;
			const family = file.segments[1];
			const isModelOption = file.segments.length === 4;
			if (
				(isModelOption && (models.length !== 1 || models[0] !== file.segments[2])) ||
				rawModels.some(
					(model) =>
						getHelpModelFamily(model) !== family ||
						!option ||
						!getOptionPolicy(model, option)
				)
			) {
				errors.push(
					`HELP-PATH-3: ${sourcePath}: the declared models must belong to this path and each expose the declared catalogue option in MODEL_OPTION_POLICY`
				);
			}
		}
	} else if (docType === 'model' && file.segments[2]) {
		models = [file.segments[2]];
	}
	if (!matchesPath(docType, file.segments, option)) {
		errors.push(
			`HELP-PATH-3: ${sourcePath}: '${docType}' does not match article path '${articlePath}'`
		);
	}
	if (!title || !description || typeof order !== 'number') return undefined;
	const parentPath =
		file.segments.length === 0
			? null
			: (`/help${file.segments.length > 1 ? '/' + file.segments.slice(0, -1).join('/') : ''}` as HelpPath);
	return {
		...file,
		sourcePath,
		markdown,
		...(summary === undefined ? {} : { summary }),
		entry: {
			id: articlePath,
			path: articlePath,
			lang: locale as Locale,
			title,
			description,
			docType,
			order,
			parentPath,
			...(option === undefined ? {} : { option }),
			...(models === undefined ? {} : { models })
		}
	};
}

/** Discovers one locale's Help files and collects their metadata before rendering. */
export async function collectHelpArticleSources(
	contentDir: string,
	locale: string,
	errors: string[],
	base?: ReadonlyMap<HelpPath, HelpArticleSource>
): Promise<HelpLocaleSources> {
	const articles = new Map<HelpPath, HelpArticleSource>();
	const figures = new Set<string>();
	const seen = new Set<HelpPath>();
	for (const file of await discoverHelpFiles(contentDir, locale, errors, figures)) {
		const relative = file.segments.join('/');
		const articlePath: HelpPath = relative ? `/help/${relative}` : '/help';
		if (seen.has(articlePath)) {
			errors.push(
				`HELP-PATH-1: ${path.relative(contentDir, file.filePath)}: duplicate article path '${articlePath}'`
			);
			continue;
		}
		seen.add(articlePath);
		if (base && !base.has(articlePath)) {
			errors.push(
				`HELP-PATH-2: ${path.relative(contentDir, file.filePath)}: translation '${articlePath}' has no matching base-locale Help article`
			);
			continue;
		}
		const article = await prepareArticle(file, articlePath, contentDir, locale, errors);
		if (article) articles.set(articlePath, article);
	}
	for (const { entry, sourcePath } of articles.values()) {
		if (entry.parentPath && !articles.has(entry.parentPath) && !base?.has(entry.parentPath)) {
			errors.push(`HELP-PATH-2: ${sourcePath}: missing parent article '${entry.parentPath}'`);
		}
	}
	return { articles, figures };
}
