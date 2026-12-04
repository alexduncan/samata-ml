import { stat } from 'node:fs/promises';
import path from 'node:path';
import matter from 'gray-matter';
import { Marked, type MarkedExtension, type Token, type Tokens } from 'marked';
import {
	FRAGMENT_POLICY,
	isAllowedAttribute,
	isAllowedHref,
	isAllowedImageSrc,
	isExternalHref,
	parseHelpArticleAnchorHref
} from '../src/common/content/fragment-policy';
import type { HelpPath } from '../src/types/routes';

const MAX_DESCRIPTION_CODE_POINTS = 160;
const LANGUAGE_CLASS_TOKEN_PATTERN = /^[a-z0-9-]+$/;
const HELP_IMAGE = /^\.\/[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/;

/** Validated Help figure rendered as a standalone figure. */
export interface MarkdownHelpFigure {
	/** Cache-busted URL of the optimised SVG. */
	readonly src: string;
	/** Intrinsic width from the authored SVG. */
	readonly width: number;
	/** Intrinsic height from the authored SVG. */
	readonly height: number;
}

/** Options for {@link compileMarkdownFragment}. */
export interface CompileOptions {
	/** Source file path used as the prefix on every reported error. */
	sourcePath: string;
	/** Asset directory root against which root-absolute image paths are verified. */
	outDir: string;
	/** BCP 47 locale tag driving `Intl.Segmenter` word boundaries for description summaries. */
	locale: string;
	/** Help-only metadata gathered before prose rendering. */
	help?: {
		readonly title: string;
		readonly articlePaths: ReadonlySet<string>;
		readonly directives: MarkedExtension;
		readonly resolveFigure: (reference: string) => Promise<MarkdownHelpFigure | undefined>;
	};
}

/** Result of compiling one Markdown file into a validated HTML fragment. */
export interface CompiledFragment {
	/** Compiled HTML fragment with leading `# H1` removed and link/table/code rules applied. */
	html: string;
	/** Parsed YAML front matter object. */
	data: Record<string, unknown>;
	/** Plain text of a leading `# H1` heading if present as the first content block. */
	leadingTitle?: string;
	/** Plain text of the first paragraph, cut to at most 160 code points on a word boundary. */
	firstParagraph?: string;
	/** Headings (`h2`–`h6`) in document order with their generated slug identifiers. */
	headings: { id: string; text: string; level: number }[];
	/** Cross-article anchor targets originating in a Help fragment. */
	helpAnchors?: { href: string; path: HelpPath; id: string }[];
	/** Compilation errors collected for this file, each prefixed with `sourcePath`. */
	errors: string[];
}

/** Escapes authored text for a generated fragment's text or attribute value. */
export function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function plainTextFromTokens(tokens: Token[] | undefined): string {
	if (!tokens || tokens.length === 0) {
		return '';
	}
	let result = '';
	for (const token of tokens) {
		switch (token.type) {
			case 'text': {
				const textToken = token as Tokens.Text;
				result += textToken.tokens ? plainTextFromTokens(textToken.tokens) : textToken.text;
				break;
			}
			case 'escape':
			case 'codespan':
			case 'helpInline': {
				result += (token as Tokens.Codespan | Tokens.Escape).text;
				break;
			}
			case 'strong':
			case 'em':
			case 'del':
			case 'link': {
				const parentToken = token as Tokens.Strong | Tokens.Em | Tokens.Del | Tokens.Link;
				result += parentToken.tokens
					? plainTextFromTokens(parentToken.tokens)
					: parentToken.text;
				break;
			}
			case 'image': {
				const imgToken = token as Tokens.Image;
				result += imgToken.tokens ? plainTextFromTokens(imgToken.tokens) : imgToken.text;
				break;
			}
			case 'br': {
				result += ' ';
				break;
			}
			default: {
				if ('tokens' in token && Array.isArray(token.tokens)) {
					result += plainTextFromTokens(token.tokens);
				}
				break;
			}
		}
	}
	return result;
}

/**
 * Computes a Unicode-safe slug identifier from heading plain text and ensures uniqueness within one fragment.
 */
function createSlugger(): (text: string) => string {
	const used = new Set<string>();
	return (text: string): string => {
		const normalised = text
			.normalize('NFC')
			.toLowerCase()
			.replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
			.trim()
			.replace(/\s+/g, '-')
			.replace(/-+/g, '-')
			.replace(/^-+|-+$/g, '');
		const base = normalised || 'section';
		if (!used.has(base)) {
			used.add(base);
			return base;
		}
		let suffix = 2;
		while (used.has(`${base}-${suffix}`)) {
			suffix++;
		}
		const unique = `${base}-${suffix}`;
		used.add(unique);
		return unique;
	};
}

function truncateDescription(text: string, locale: string): string | undefined {
	const collapsed = text.replace(/\s+/g, ' ').trim();
	if (!collapsed) {
		return undefined;
	}
	const codePoints = Array.from(collapsed);
	if (codePoints.length <= MAX_DESCRIPTION_CODE_POINTS) {
		return collapsed;
	}

	const maxPrefixCodePoints = MAX_DESCRIPTION_CODE_POINTS - 1; // reserve 1 for '…'
	const segmenter = new Intl.Segmenter(locale, { granularity: 'word' });
	let prefixCodePoints = 0;
	let lastWordEndCodeUnits = 0;

	for (const segment of segmenter.segment(collapsed)) {
		const segLength = Array.from(segment.segment).length;
		if (prefixCodePoints + segLength > maxPrefixCodePoints) {
			break;
		}
		prefixCodePoints += segLength;
		if (segment.isWordLike) {
			lastWordEndCodeUnits = segment.index + segment.segment.length;
		}
	}

	const prefix =
		lastWordEndCodeUnits > 0
			? collapsed.slice(0, lastWordEndCodeUnits).trimEnd()
			: codePoints.slice(0, maxPrefixCodePoints).join('').trimEnd();

	return `${prefix}…`;
}

async function fileExistsUnderOutDir(outDir: string, src: string): Promise<boolean> {
	let pathname: string;
	try {
		pathname = new URL(src, 'https://local.invalid').pathname;
	} catch {
		return false;
	}
	const resolvedRoot = path.resolve(outDir);
	const targetPath = path.resolve(resolvedRoot, `.${pathname}`);
	if (!targetPath.startsWith(resolvedRoot + path.sep)) {
		return false;
	}
	try {
		const info = await stat(targetPath);
		return info.isFile();
	} catch {
		return false;
	}
}

function validateRenderedHtml(
	html: string,
	sourcePath: string,
	errors: string[],
	helpAnchors: boolean
): void {
	if (/<!doctype\b/i.test(html)) {
		errors.push(`${sourcePath}: output must not contain a doctype`);
	}
	const rewriter = new HTMLRewriter()
		.onDocument({
			doctype() {
				errors.push(`${sourcePath}: output must not contain a doctype`);
			}
		})
		.on('*', {
			element(el) {
				const tag = el.tagName.toLowerCase();
				if (!FRAGMENT_POLICY.elements.has(tag)) {
					errors.push(`${sourcePath}: disallowed HTML element <${tag}>`);
					return;
				}
				for (const [name, value] of el.attributes) {
					if (!isAllowedAttribute(tag, name, value, helpAnchors)) {
						errors.push(
							`${sourcePath}: disallowed attribute ${name}="${value}" on <${tag}>`
						);
					}
				}
			}
		});
	rewriter.transform(html);
}

function imageAlt(image: Tokens.Image): string {
	return (image.tokens ? plainTextFromTokens(image.tokens) : image.text).trim();
}

function standaloneImage(paragraph: Tokens.Paragraph): Tokens.Image | undefined {
	const [only] = paragraph.tokens;
	return paragraph.tokens.length === 1 && only?.type === 'image'
		? (only as Tokens.Image)
		: undefined;
}

/** Front matter and body from the Markdown source before tokenisation. */
export interface ParsedMarkdownSource {
	/** Parsed YAML front matter mapping. */
	readonly data: Record<string, unknown>;
	/** Source Markdown without the front matter. */
	readonly body: string;
	/** YAML parsing diagnostic, if any. */
	readonly error?: string;
}

/** Reads the Markdown front matter once so Help can collect metadata before rendering. */
export function parseMarkdownSource(source: string): ParsedMarkdownSource {
	try {
		const parsed = matter(source);
		if (parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)) {
			return { data: parsed.data as Record<string, unknown>, body: parsed.content };
		}
		const error =
			parsed.data === undefined || parsed.data === null
				? undefined
				: 'front matter must be a YAML mapping';
		return { data: {}, body: parsed.content, ...(error ? { error } : {}) };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return { data: {}, body: source, error: `invalid front matter (${message})` };
	}
}

/** Returns the distinct local figure filenames referenced by a validated Help article. */
export function helpFigureReferences(markdown: ParsedMarkdownSource): readonly string[] {
	const parser = new Marked({ gfm: true });
	const references = new Set<string>();
	parser.walkTokens(parser.lexer(markdown.body), (token) => {
		if (token.type === 'image') {
			const { href } = token as Tokens.Image;
			if (HELP_IMAGE.test(href)) references.add(href.slice(2));
		}
	});
	return [...references].sort();
}

/**
 * Compiles a Markdown document into a validated HTML fragment without touching the global `marked` instance.
 * Collects all front-matter, token, link, image and allow-list errors into `errors` rather than throwing.
 *
 * @param source - Raw Markdown text or previously parsed Markdown source.
 * @param options - Compilation options specifying `sourcePath`, `outDir` and `locale`.
 * @returns The compiled HTML fragment, extracted metadata, headings and collected errors.
 */
export async function compileMarkdownFragment(
	source: string | ParsedMarkdownSource,
	options: CompileOptions
): Promise<CompiledFragment> {
	const { sourcePath, outDir, locale, help } = options;
	const errors: string[] = [];
	const { data, body, error } = typeof source === 'string' ? parseMarkdownSource(source) : source;
	if (error) errors.push(`${sourcePath}: ${error}`);

	const headingIds = new WeakMap<Tokens.Heading, string>();
	const headingIdSet = new Set<string>();
	const headings: { id: string; text: string; level: number }[] = [];
	const resolvedFigures = new WeakMap<Tokens.Image, MarkdownHelpFigure>();
	const slugFor = createSlugger();

	const instance = new Marked({ gfm: true });
	if (help) instance.use(help.directives);
	instance.use({
		renderer: {
			paragraph(paragraph): string | false {
				if (!help) return false;
				const image = standaloneImage(paragraph);
				if (!image) return false;
				const figure = resolvedFigures.get(image);
				if (!figure) return '';
				const caption = image.title
					? `<figcaption>${escapeHtml(image.title)}</figcaption>`
					: '';
				return `<figure class="help-figure"><img class="help-figure-image" src="${escapeHtml(figure.src)}" width="${figure.width}" height="${figure.height}" alt="${escapeHtml(imageAlt(image))}">${caption}</figure>\n`;
			},
			heading(headingToken): string {
				const id =
					headingIds.get(headingToken) ??
					slugFor(plainTextFromTokens(headingToken.tokens));
				return `<h${headingToken.depth} id="${escapeHtml(id)}">${this.parser.parseInline(headingToken.tokens)}</h${headingToken.depth}>\n`;
			},
			link({ href, title, text, tokens, autolink }): string {
				const inner = autolink ? escapeHtml(text) : this.parser.parseInline(tokens);
				if (!isAllowedHref(href, Boolean(help))) {
					return inner;
				}
				const trimmedHref = href.trim();
				const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
				const externalAttrs = isExternalHref(trimmedHref)
					? ' target="_blank" rel="noopener noreferrer"'
					: '';
				return `<a href="${escapeHtml(trimmedHref)}"${titleAttr}${externalAttrs}>${inner}</a>`;
			},
			image({ href, title, text, tokens }): string {
				if (help) return '';
				const alt = (tokens ? plainTextFromTokens(tokens) : text).trim();
				if (!alt || !isAllowedImageSrc(href)) {
					return '';
				}
				const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
				return `<img src="${escapeHtml(href.trim())}" alt="${escapeHtml(alt)}"${titleAttr}>`;
			},
			tablecell(cell): string {
				const tag = cell.header ? 'th' : 'td';
				return `<${tag}>${this.parser.parseInline(cell.tokens)}</${tag}>\n`;
			},
			code({ text, lang, escaped }): string {
				const rawLang = (lang ?? '').trim().match(/^\S+/)?.[0]?.toLowerCase() ?? '';
				const codeBody = text ? `${text.replace(/\n$/, '')}\n` : '';
				const renderedCode = escaped ? codeBody : escapeHtml(codeBody);
				if (rawLang && LANGUAGE_CLASS_TOKEN_PATTERN.test(rawLang)) {
					return `<pre><code class="language-${rawLang}">${renderedCode}</code></pre>\n`;
				}
				return `<pre><code>${renderedCode}</code></pre>\n`;
			},
			html(): string {
				return '';
			},
			checkbox(): string {
				return '';
			}
		}
	});

	const tokens = instance.lexer(body);

	let leadingTitle: string | undefined;
	let leadingHelpHeading: Tokens.Heading | undefined;
	const firstContentIndex = tokens.findIndex((token) => token.type !== 'space');
	if (firstContentIndex !== -1) {
		const firstToken = tokens[firstContentIndex];
		if (
			firstToken &&
			firstToken.type === 'heading' &&
			(firstToken as Tokens.Heading).depth === 1
		) {
			const extracted = plainTextFromTokens((firstToken as Tokens.Heading).tokens).trim();
			if (extracted) {
				leadingTitle = extracted;
			}
			if (help && extracted !== help.title) {
				errors.push(`${sourcePath}: leading '# H1' must equal the front matter title`);
			}
			if (help) leadingHelpHeading = firstToken as Tokens.Heading;
			tokens.splice(firstContentIndex, 1);
		}
	}

	const firstParagraphToken = tokens.find(
		(token): token is Tokens.Paragraph => token.type === 'paragraph'
	);
	const firstParagraph = firstParagraphToken
		? truncateDescription(plainTextFromTokens(firstParagraphToken.tokens), locale)
		: undefined;

	const linksToCheck: string[] = [];
	const imagesToCheck: Tokens.Image[] = [];
	const standaloneImages = new WeakSet<Tokens.Image>();
	let previousHeadingLevel = 1;

	const validationTokens = leadingHelpHeading ? [leadingHelpHeading, ...tokens] : tokens;
	instance.walkTokens(validationTokens, (token) => {
		if (token === leadingHelpHeading) return;
		if (token.type === 'html') {
			errors.push(`${sourcePath}: raw HTML is not allowed`);
			return;
		}
		if (token.type === 'list_item' && (token as Tokens.ListItem).task) {
			errors.push(`${sourcePath}: task-list items are not allowed`);
			return;
		}
		if (token.type === 'helpBlock' && 'tokens' in token && Array.isArray(token.tokens)) {
			instance.walkTokens(token.tokens, (nested) => {
				if (nested.type === 'heading')
					errors.push(`${sourcePath}: :::details cannot contain headings`);
			});
		}
		if (token.type === 'heading') {
			const headingToken = token as Tokens.Heading;
			if (headingToken.depth === 1) {
				errors.push(
					`${sourcePath}: body depth-1 heading (# H1) is not allowed outside leading title`
				);
				return;
			}
			if (help && headingToken.depth > previousHeadingLevel + 1) {
				errors.push(`${sourcePath}: heading levels cannot be skipped`);
			}
			previousHeadingLevel = headingToken.depth;
			const text = plainTextFromTokens(headingToken.tokens).trim();
			const id = slugFor(text);
			headingIds.set(headingToken, id);
			headingIdSet.add(id);
			headings.push({ id, text, level: headingToken.depth });
			return;
		}
		if (token.type === 'link') {
			linksToCheck.push((token as Tokens.Link).href);
			return;
		}
		if (token.type === 'image') {
			imagesToCheck.push(token as Tokens.Image);
		}
		if (help && token.type === 'paragraph') {
			const image = standaloneImage(token as Tokens.Paragraph);
			if (image) standaloneImages.add(image);
		}
	});

	const helpAnchors: NonNullable<CompiledFragment['helpAnchors']> = [];
	for (const href of linksToCheck) {
		const trimmed = href.trim();
		if (help) {
			const anchor = parseHelpArticleAnchorHref(href);
			if (anchor?.path) {
				helpAnchors.push({ href, path: anchor.path, id: anchor.id });
			} else if (anchor) {
				if (!headingIdSet.has(anchor.id)) {
					errors.push(
						`HELP-LINK-1: ${sourcePath}: missing heading for Help link "${href}" (locale ${locale})`
					);
				}
			} else if (
				!isAllowedHref(href, true) ||
				(trimmed.startsWith('/') &&
					trimmed !== '/about' &&
					trimmed !== '/privacy' &&
					!help.articlePaths.has(trimmed))
			) {
				errors.push(
					`HELP-LINK-1: ${sourcePath}: disallowed or missing Help link target "${href}" (locale ${locale})`
				);
			}
			continue;
		}
		if (!isAllowedHref(trimmed)) {
			errors.push(`${sourcePath}: disallowed link target "${href}"`);
			continue;
		}
		if (trimmed.startsWith('#')) {
			const targetId = trimmed.slice(1);
			if (!headingIdSet.has(targetId)) {
				errors.push(`${sourcePath}: broken same-fragment anchor "${trimmed}"`);
			}
		}
	}

	for (const image of imagesToCheck) {
		const src = image.href;
		const alt = imageAlt(image);
		if (help) {
			if (!standaloneImages.has(image) || !HELP_IMAGE.test(src) || !alt) {
				errors.push(
					`HELP-FIG-1: ${sourcePath}: image "${src}" must be a standalone, co-located './{name}.svg' with non-empty alt text`
				);
			} else {
				const figure = await help.resolveFigure(src);
				if (figure) resolvedFigures.set(image, figure);
			}
			continue;
		}
		if (!alt) {
			errors.push(`${sourcePath}: image "${src}" must have non-empty alt text`);
		}
		if (!isAllowedImageSrc(src)) {
			errors.push(`${sourcePath}: image source "${src}" must be a root-absolute path`);
		} else if (!(await fileExistsUnderOutDir(outDir, src))) {
			errors.push(`${sourcePath}: image "${src}" does not exist under the asset root`);
		}
	}

	const html = instance.parser(tokens);
	validateRenderedHtml(html, sourcePath, errors, Boolean(help));

	return {
		html,
		data,
		...(leadingTitle !== undefined ? { leadingTitle } : {}),
		...(firstParagraph !== undefined ? { firstParagraph } : {}),
		headings,
		...(help ? { helpAnchors } : {}),
		errors
	};
}
