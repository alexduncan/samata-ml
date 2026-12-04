import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Token, Tokens } from 'marked';
import type { HelpDocType } from '../../src/types/content';
import type { HelpPath } from '../../src/types/routes';
import { helpFigureReferences } from '../markdown';
import { HELP_ABBREVIATIONS } from './abbreviations';
import type { HelpArticleSource } from './article-sources';
import { auditHelpSvg } from './audit-svg';
import { parseHelpArticleTokens } from './markdown-directives';
import { proseWords, readingGrade } from './readability';
import { helpResultTermsSurface } from './result-terms';
import { US_SPELLINGS } from './us-spellings';

/** One result from the Help audit. */
export interface HelpAuditFinding {
	/** Machine-readable rule identifier. */
	readonly rule: string;
	/** Whether the issue blocks the audit or is advisory. */
	readonly level: 'error' | 'warning';
	/** Route of the article being audited. */
	readonly path: HelpPath;
	/** Source line when the rule can identify it. */
	readonly line?: number;
	/** Explanation of the issue. */
	readonly message: string;
}

const REQUIRED_SECTIONS: Partial<Record<HelpDocType, readonly string[]>> = {
	'model-family': [
		'How these models learn',
		'Models in this family',
		'Strengths and limitations',
		'When to use them'
	],
	model: [
		'What it does',
		'How it makes predictions',
		'Settings',
		'Strengths and limitations',
		'When to choose it'
	],
	hyperparameter: [
		'What it does',
		'Settings at a glance',
		'How it changes the model',
		'When to change it'
	],
	concept: ['The idea', 'An example', 'Where it matters'],
	metric: ['What it measures', 'How to read it', 'Watch out for']
};
const SECTION_DIRECTIVES: Partial<Record<HelpDocType, Readonly<Record<string, string>>>> = {
	'model-family': {
		'Models in this family': '::children[model]',
		'Settings these models share': '::children[hyperparameter]'
	},
	model: { Settings: '::model-settings' },
	hyperparameter: { 'Settings at a glance': '::option-facts' }
};
const PLACEHOLDER = /\b(?:TODO|TBD|FIXME|XXX)\b/;
const RAW_URL = /^(?:https?:\/\/|www\.|mailto:)/i;
const BARE_TEXT_URL = /\b(?:https?:\/\/|www\.|mailto:)\S+/gi;
const CONCEPT_DIRECTIVE = /^::concept\[([a-z0-9-]+)\]$/;
const DASHES = /[-–—‑]/g;

interface TextPart {
	readonly text: string;
	readonly link?: string;
}

type Passage =
	| { readonly kind: 'heading' | 'paragraph' | 'table'; readonly parts: readonly TextPart[] }
	| { readonly kind: 'callout'; readonly target: HelpPath };

function regexText(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function wholePhrase(pattern: string): string {
	return `(?<![\\p{L}\\p{N}_])(?:${pattern})(?![\\p{L}\\p{N}_])`;
}

const ABBREVIATIONS = new RegExp(
	wholePhrase(
		[...HELP_ABBREVIATIONS.keys()]
			.sort((a, b) => b.length - a.length)
			.map(regexText)
			.join('|')
	),
	'gu'
);
const SPELLINGS = new RegExp(wholePhrase([...US_SPELLINGS.keys()].map(regexText).join('|')), 'giu');

function nestedTokens(token: Token): Token[] | undefined {
	return 'tokens' in token && Array.isArray(token.tokens) ? token.tokens : undefined;
}

function proseParts(tokens: readonly Token[], targets: Set<string>, link?: string): TextPart[] {
	const parts: TextPart[] = [];
	const add = (text: string) => parts.push({ text, link });
	for (const token of tokens) {
		switch (token.type) {
			case 'link': {
				const { href, text, tokens } = token as Tokens.Link;
				targets.add(href);
				if (
					href === `mailto:${text}` ||
					(RAW_URL.test(text) && (href === text || href.endsWith(`//${text}`)))
				)
					add(' ');
				else parts.push(...proseParts(tokens, targets, href));
				break;
			}
			case 'image': {
				const { href, text, title } = token as Tokens.Image;
				targets.add(href);
				add(title ? `${text}. ${title}` : text);
				break;
			}
			case 'br':
			case 'code':
			case 'codespan':
				add(' ');
				break;
			default: {
				const children = nestedTokens(token);
				if (children) parts.push(...proseParts(children, targets, link));
				else if ('text' in token && typeof token.text === 'string') {
					add(token.text.replace(BARE_TEXT_URL, ' '));
				}
			}
		}
	}
	return parts;
}

function prosePassages(tokens: readonly Token[], targets: Set<string>): Passage[] {
	const passages: Passage[] = [];
	for (const token of tokens) {
		switch (token.type) {
			case 'code':
				break;
			case 'heading':
			case 'paragraph':
			case 'text': {
				const kind = token.type === 'heading' ? 'heading' : 'paragraph';
				passages.push({ kind, parts: proseParts(nestedTokens(token) ?? [token], targets) });
				break;
			}
			case 'table': {
				const { header, rows } = token as Tokens.Table;
				for (const cell of [...header, ...rows.flat()]) {
					passages.push({ kind: 'table', parts: proseParts(cell.tokens, targets) });
				}
				break;
			}
			case 'list':
				for (const item of (token as Tokens.List).items) {
					passages.push(...prosePassages(item.tokens, targets));
				}
				break;
			case 'helpBlock': {
				const concept = CONCEPT_DIRECTIVE.exec(token.raw.trim())?.[1];
				if (concept)
					passages.push({ kind: 'callout', target: `/help/concepts/${concept}` });
				if ('summary' in token && typeof token.summary === 'string') {
					passages.push({ kind: 'heading', parts: [{ text: token.summary }] });
				}
				passages.push(...prosePassages(nestedTokens(token) ?? [], targets));
				break;
			}
			case 'blockquote':
				passages.push(...prosePassages((token as Tokens.Blockquote).tokens, targets));
				break;
		}
	}
	return passages;
}

function plainText(parts: readonly TextPart[]): string {
	return parts.map(({ text }) => text).join('');
}

function checkSections(tokens: readonly Token[], docType: HelpDocType): string[] {
	const required = REQUIRED_SECTIONS[docType];
	if (!required) return [];
	const sections: { title: string; directives: string[] }[] = [];
	for (const token of tokens) {
		if (token.type === 'heading' && (token as Tokens.Heading).depth === 2) {
			const title = plainText(proseParts(nestedTokens(token) ?? [], new Set())).trim();
			sections.push({ title, directives: [] });
		} else if (token.type === 'helpBlock') {
			sections.at(-1)?.directives.push(token.raw.trim());
		}
	}
	const errors: string[] = [];
	let previous = -1;
	for (const title of required) {
		const next = sections.findIndex(
			(section, index) => section.title === title && index > previous
		);
		if (next < 0 || (previous === -1 && next !== 0)) {
			errors.push(
				`required H2 sections must start with '${required[0]}' and appear in order: ${required.join(', ')}`
			);
			break;
		}
		previous = next;
	}
	const directives = SECTION_DIRECTIVES[docType] ?? {};
	for (const section of sections) {
		const directive = Object.hasOwn(directives, section.title)
			? directives[section.title]
			: undefined;
		if (
			directive &&
			!section.directives.some(
				(line) => line.replace(/\[\s*(.*?)\s*\]$/, '[$1]') === directive
			)
		) {
			errors.push(`section '${section.title}' must contain ${directive}`);
		}
	}
	return errors;
}

function normaliseExpansion(text: string): string {
	return text.toLowerCase().replace(DASHES, ' ').replace(/\s+/g, ' ');
}

function firstUseErrors(passages: readonly string[]): string[] {
	const seen = new Set<string>();
	const errors: string[] = [];
	for (const passage of passages) {
		const text = passage.replace(DASHES, '-');
		for (const match of text.matchAll(ABBREVIATIONS)) {
			const abbreviation = match[0];
			if (seen.has(abbreviation)) continue;
			seen.add(abbreviation);
			const expansion = HELP_ABBREVIATIONS.get(abbreviation)!;
			const preceding = normaliseExpansion(text.slice(0, match.index)).trimEnd();
			const after = text.slice(match.index + abbreviation.length).trimStart();
			const expanded =
				preceding.endsWith('(') &&
				new RegExp(
					`${wholePhrase(regexText(normaliseExpansion(expansion)))}\\s*$`,
					'u'
				).test(preceding.slice(0, -1)) &&
				after.startsWith(')');
			if (!expanded)
				errors.push(
					`expand '${abbreviation}' on first use as '${expansion} (${abbreviation})'`
				);
		}
	}
	return errors;
}

function linkCovers(
	parts: readonly TextPart[],
	from: number,
	length: number,
	target: HelpPath
): boolean {
	let position = 0;
	for (const part of parts) {
		const end = position + part.text.length;
		if (end > from && position < from + length && part.link !== target) return false;
		position = end;
	}
	return true;
}

function firstConceptMentions(
	passages: readonly Passage[],
	concepts: readonly HelpArticleSource[],
	articlePath: HelpPath
): string[] {
	const warnings: string[] = [];
	for (const { entry, markdown } of concepts) {
		if (entry.path === articlePath) continue;
		const aliases = Array.isArray(markdown.data.terms) ? markdown.data.terms : [];
		const terms = [
			entry.title,
			...aliases.filter((term): term is string => typeof term === 'string' && !!term.trim())
		];
		const termPattern = terms
			.sort((a, b) => b.length - a.length)
			.map((term) => term.trim().split(/\s+/).map(regexText).join('\\s+'))
			.join('|');
		const pattern = new RegExp(wholePhrase(termPattern), 'iu');
		for (const passage of passages) {
			if (passage.kind === 'callout') {
				if (passage.target === entry.path) break;
				continue;
			}
			const mention = pattern.exec(plainText(passage.parts));
			if (!mention) continue;
			if (!linkCovers(passage.parts, mention.index, mention[0].length, entry.path)) {
				warnings.push(
					`link the first mention of '${mention[0]}' to ${entry.path} or introduce it in its concept callout`
				);
			}
			break;
		}
	}
	return warnings;
}

/** Audits author-written Help prose, archetype sections and referenced SVG figures. */
export async function auditHelpArticles(
	articles: ReadonlyMap<HelpPath, HelpArticleSource>
): Promise<HelpAuditFinding[]> {
	const findings: HelpAuditFinding[] = [];
	const concepts = [...articles.values()].filter(({ entry }) => entry.docType === 'concept');
	for (const article of articles.values()) {
		const { docType, path: articlePath } = article.entry;
		const report = (rule: string, level: HelpAuditFinding['level'], message: string) => {
			findings.push({ rule, level, path: articlePath, message });
		};
		const tokens = parseHelpArticleTokens(article, articles);
		const termsSurface = helpResultTermsSurface(articlePath);
		if (
			termsSurface &&
			!tokens.some(
				(token) => token.type === 'helpBlock' && token.termsSurface === termsSurface
			)
		) {
			report(
				'HELP-TERMS-1',
				'error',
				`include ::terms[${termsSurface}] in the results guide`
			);
		}
		const targets = new Set<string>();
		const passages = prosePassages(tokens, targets);
		const searchable = passages.flatMap((passage) =>
			passage.kind === 'callout' ? [] : [plainText(passage.parts)]
		);
		const spellings = new Set(
			searchable.flatMap((text) => [...text.matchAll(SPELLINGS)].map(([word]) => word))
		);
		for (const word of spellings) {
			report(
				'HELP-LINT-1',
				'error',
				`use '${US_SPELLINGS.get(word.toLowerCase())}' instead of '${word}'`
			);
		}
		for (const issue of firstUseErrors(searchable)) report('HELP-LINT-2', 'error', issue);
		for (const text of searchable) {
			const placeholder = PLACEHOLDER.exec(text)?.[0];
			if (placeholder)
				report('HELP-LINT-3', 'error', `remove placeholder '${placeholder}' from prose`);
		}
		for (const target of targets) {
			if (PLACEHOLDER.test(target))
				report(
					'HELP-LINT-3',
					'error',
					`remove the placeholder from link target '${target}'`
				);
		}
		for (const issue of checkSections(tokens, docType)) report('HELP-LINT-4', 'error', issue);
		for (const name of helpFigureReferences(article.markdown)) {
			try {
				const svg = await readFile(path.join(path.dirname(article.filePath), name), 'utf8');
				for (const issue of auditHelpSvg(svg))
					report('HELP-LINT-5', 'error', `${name}: ${issue}`);
			} catch (error) {
				report(
					'HELP-LINT-5',
					'error',
					`cannot read figure '${name}': ${error instanceof Error ? error.message : String(error)}`
				);
			}
		}
		const readingPassages = passages.flatMap((passage) =>
			passage.kind === 'paragraph' || passage.kind === 'heading'
				? [plainText(passage.parts)]
				: []
		);
		const grade = readingGrade(readingPassages);
		if (grade !== undefined && grade > 11) {
			report(
				'HELP-LINT-6',
				'warning',
				`prose has estimated Flesch–Kincaid grade ${grade.toFixed(1)} (above 11)`
			);
		}
		for (const passage of passages) {
			if (passage.kind !== 'paragraph') continue;
			const count = proseWords(plainText(passage.parts)).length;
			if (count > 90)
				report('HELP-LINT-7', 'warning', `paragraph has ${count} words (above 90)`);
		}
		for (const issue of firstConceptMentions(passages, concepts, articlePath)) {
			report('HELP-LINT-8', 'warning', issue);
		}
	}
	return findings;
}
