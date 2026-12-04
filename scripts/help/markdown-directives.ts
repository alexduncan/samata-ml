import { Marked, type MarkedExtension } from 'marked';
import type { HelpPath } from '../../src/types/routes';
import { escapeHtml } from '../markdown';
import { HELP_DOC_TYPES, type HelpArticleSource } from './article-sources';
import { helpGeneratedText } from './generated-text';
import { renderModelSettings, renderOptionFacts, type HelpFactSources } from './option-facts';
import { helpResultTerms, helpResultTermsSurface } from './result-terms';

const BLOCK_DIRECTIVE = /^:{2,3}[a-z]|^:::[ \t]*$/;
const PREFIX = /^(?:[ \t]+|>[ \t]*|(?:[-*+]|\d{1,9}[.)])[ \t]+)/;
const FENCE_START = /^(`{3,}|~{3,})/;
const FENCE_END = /^(`{3,}|~{3,})[ \t]*$/;

function strippedLine(raw: string): string {
	let current = raw;
	while (PREFIX.test(current)) current = current.replace(PREFIX, '');
	return current;
}

function scanLayout(lines: readonly string[]) {
	const prose: { raw: string; stripped: string; index: number }[] = [];
	let fence: string | undefined;
	for (const [index, raw] of lines.entries()) {
		const stripped = strippedLine(raw);
		if (fence) {
			const end = FENCE_END.exec(stripped)?.[1];
			if (end && end[0] === fence[0] && end.length >= fence.length) fence = undefined;
			continue;
		}
		fence = FENCE_START.exec(stripped)?.[1];
		if (!fence) prose.push({ raw, stripped, index });
	}
	return { prose, openFence: fence !== undefined };
}

/** Checks directive layout in raw Markdown before the Markdown lexer can reparent lines. */
export function validateHelpLayout(markdown: string, report: (reason: string) => void): void {
	const lines = markdown.split(/\r?\n/);
	const { prose, openFence } = scanLayout(lines);
	for (const { raw, stripped, index } of prose) {
		if (
			BLOCK_DIRECTIVE.test(stripped) &&
			(raw !== stripped || lines[index - 1]?.trim() || lines[index + 1]?.trim())
		) {
			report(
				`line ${index + 1}: block directives must start at column 1 with a blank line on each side`
			);
		}
	}
	if (openFence) report('unclosed code fence');
}

/** Per-article context for rendering the closed Help directive registry. */
export interface HelpDirectiveContext {
	/** Source article whose body is being rendered. */
	readonly article: HelpArticleSource;
	/** Articles available in this locale, including base-locale fallbacks. */
	readonly articles: ReadonlyMap<HelpPath, HelpArticleSource>;
	/** Escapes authored text in generated markup. */
	readonly escape: (text: string) => string;
	/** Records a build-time Markdown diagnostic. */
	readonly report: (reason: string) => void;
	/** Overrides the authoritative model facts for a fixture or alternate catalogue. */
	readonly factsSources?: HelpFactSources;
}

/** Tokenises a Help source for audits using the same directive grammar as the build. */
export function parseHelpArticleTokens(
	article: HelpArticleSource,
	articles: ReadonlyMap<HelpPath, HelpArticleSource>
) {
	const parser = new Marked({ gfm: true });
	parser.use(
		createHelpDirectives({ article, articles, escape: escapeHtml, report: () => undefined })
	);
	return parser.lexer(article.markdown.body);
}

/** Creates the Marked extension for Help's inline, block and container directives. */
export function createHelpDirectives(context: HelpDirectiveContext): MarkedExtension {
	const { article, articles, escape, report, factsSources } = context;
	const { docType, path, lang } = article.entry;
	const copy = helpGeneratedText(lang);
	const blockToken = (raw: string, html = '') => ({ type: 'helpBlock', raw, html, tokens: [] });
	const rendered = new Set<string>();
	const renderGenerated = (directive: '::option-facts' | '::model-settings'): string => {
		const expected = directive === '::option-facts' ? 'hyperparameter' : 'model';
		if (docType !== expected) {
			report(`${directive} is only allowed in a '${expected}' article`);
			return '';
		}
		if (rendered.has(directive)) {
			report(`${directive} is allowed only once per article`);
			return '';
		}
		rendered.add(directive);
		try {
			return directive === '::option-facts'
				? renderOptionFacts(article, escape, factsSources)
				: renderModelSettings(article, articles.values(), escape, factsSources);
		} catch (error) {
			report(`${directive}: ${error instanceof Error ? error.message : String(error)}`);
			return '';
		}
	};
	const renderConcept = (slug: string): string => {
		const target: HelpPath = `/help/concepts/${slug}`;
		if (target === path) {
			report(`::concept cannot reference its own article '${path}'`);
			return '';
		}
		if (docType === 'concept') {
			report('::concept is not allowed in a concept article');
			return '';
		}
		const concept = articles.get(target);
		if (!concept?.summary || concept.entry.docType !== 'concept') {
			report(`::concept refers to an unknown concept '${slug}'`);
			return '';
		}
		const title = concept.entry.title;
		return `<aside class="concept-callout" aria-label="${escape(copy.conceptLabel(title))}"><p><strong>${escape(title)}</strong></p><p>${escape(concept.summary)}</p><p><a href="${escape(target)}">${escape(copy.conceptLinkText(title))}</a></p></aside>\n`;
	};
	const renderChildren = (type: string | undefined): string => {
		if (docType !== 'hub' && docType !== 'section' && docType !== 'model-family') {
			report(`::children is not allowed in a '${docType}' article`);
			return '';
		}
		if (type !== undefined && !HELP_DOC_TYPES.has(type)) {
			report(`::children has unknown docType '${type}'`);
			return '';
		}
		const children = [...articles.values()]
			.map(({ entry }) => entry)
			.filter(
				(entry) =>
					entry.parentPath === path && (type === undefined || entry.docType === type)
			)
			.sort(
				(a, b) =>
					a.order - b.order ||
					a.title.localeCompare(b.title, lang) ||
					a.path.localeCompare(b.path, 'en')
			);
		if (children.length === 0) return '';
		const items = children.map(
			(child) =>
				`<li><a href="${escape(child.path)}">${escape(child.title)}</a><p>${escape(child.description)}</p></li>`
		);
		return `<ul class="help-children">${items.join('')}</ul>\n`;
	};

	return {
		extensions: [
			{
				name: 'helpBlock',
				level: 'block',
				childTokens: ['tokens'],
				tokenizer(src) {
					const first = /^(.*?)(?:\n|$)/.exec(src);
					if (!first || !BLOCK_DIRECTIVE.test(first[1]!)) return undefined;
					const line = first[1]!.trimEnd();
					const details = /^:::details\[([^\]]+)\]$/.exec(line);
					if (details?.[1]?.trim()) {
						const lines = src.split('\n');
						const content = scanLayout(lines.slice(1)).prose;
						const closing = content.find(({ raw }) => /^:::[ \t]*$/.test(raw));
						if (!closing) {
							report('unclosed :::details container');
							return blockToken(first[0]);
						}
						const closingIndex = closing.index + 1;
						const raw =
							lines.slice(0, closingIndex + 1).join('\n') +
							(closingIndex + 1 < lines.length ? '\n' : '');
						if (
							content.some(
								({ stripped, index }) =>
									index < closing.index && BLOCK_DIRECTIVE.test(stripped)
							)
						) {
							report(
								':::details body cannot contain a block directive or nested :::details'
							);
							return blockToken(raw);
						}
						const tokens = this.lexer.blockTokens(
							lines.slice(1, closingIndex).join('\n')
						);
						return { type: 'helpBlock', raw, summary: details[1].trim(), tokens };
					}
					const concept = /^::concept\[([a-z0-9]+(?:-[a-z0-9]+)*)\]$/.exec(line);
					if (concept) return blockToken(first[0], renderConcept(concept[1]!));
					const children = /^::children(?:\[([^\]]*)\])?$/.exec(line);
					if (children) return blockToken(first[0], renderChildren(children[1]?.trim()));
					const terms = /^::terms\[(single|comparison)\]$/.exec(line)?.[1];
					if (terms !== undefined) {
						const surface = helpResultTermsSurface(path);
						if (docType !== 'workflow' || surface === undefined || terms !== surface) {
							report(`${line} is not allowed in '${path}'`);
							return blockToken(first[0]);
						}
						if (rendered.has('::terms')) {
							report('::terms is allowed only once per article');
							return blockToken(first[0]);
						}
						rendered.add('::terms');
						const items = helpResultTerms(surface).map(
							({ label, definition }) =>
								`<li><strong>${escape(label)}</strong> — ${escape(definition)}</li>`
						);
						return {
							...blockToken(first[0], `<ul>${items.join('')}</ul>\n`),
							termsSurface: surface
						};
					}
					if (line === '::option-facts' || line === '::model-settings') {
						return blockToken(first[0], renderGenerated(line));
					}
					report(`unknown or malformed block directive '${line}'`);
					return blockToken(first[0]);
				},
				renderer(token) {
					if (typeof token.summary === 'string') {
						return `<details class="help-details"><summary>${escape(token.summary)}</summary>${this.parser.parse(token.tokens ?? [])}</details>\n`;
					}
					return typeof token.html === 'string' ? token.html : '';
				}
			},
			{
				name: 'helpInline',
				level: 'inline',
				start(src) {
					return src.search(/(?<!:):[a-z][a-z-]*\[/);
				},
				tokenizer(src) {
					const match = /^:([a-z][a-z-]*)\[([^\]\n]*)\]/.exec(src);
					if (!match) {
						const opening = /^:[a-z][a-z-]*\[/.exec(src)?.[0];
						if (!opening) return undefined;
						report(`unclosed inline directive '${opening}'`);
						return { type: 'helpInline', raw: opening, text: '' };
					}
					const label = match[2]!.trim();
					if (match[1] !== 'ui' || !label) {
						report(`unknown or malformed inline directive '${match[0]}'`);
						return { type: 'helpInline', raw: match[0], text: '' };
					}
					return { type: 'helpInline', raw: match[0], text: label };
				},
				renderer(token) {
					return typeof token.text === 'string' && token.text
						? `<strong class="ui-label">${escape(token.text)}</strong>`
						: '';
				}
			}
		]
	};
}
