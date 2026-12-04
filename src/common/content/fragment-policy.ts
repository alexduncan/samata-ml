import type { HelpPath } from '../../types/routes';

/**
 * Shared element and attribute allow-list policy for compiled Markdown fragments.
 * Enforced both at build time over rendered HTML and at runtime by the fragment sanitiser.
 */
export interface FragmentPolicy {
	/** Lowercase HTML tag names permitted inside a compiled fragment. */
	readonly elements: ReadonlySet<string>;
	/** Map from lowercase tag name to the set of permitted lowercase attribute names. */
	readonly attributes: Readonly<Record<string, ReadonlySet<string>>>;
}

const HEADING_ATTRS: ReadonlySet<string> = new Set(['id']);
const CODE_CLASS_PATTERN = /^language-[a-z0-9-]+$/;
const HELP_PATH_PATTERN = /^\/help(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,4}$/;
const INVALID_HEADING_ID_CHARACTER = /[^\p{L}\p{M}\p{N}-]/u;
const HELP_CLASSES: Readonly<Record<string, string>> = {
	aside: 'concept-callout',
	details: 'help-details',
	ul: 'help-children',
	figure: 'help-figure',
	img: 'help-figure-image',
	table: 'option-facts',
	strong: 'ui-label'
};

/** Canonical element and attribute allow-list for first-party Markdown fragments. */
export const FRAGMENT_POLICY: FragmentPolicy = {
	elements: new Set([
		'p',
		'h2',
		'h3',
		'h4',
		'h5',
		'h6',
		'ul',
		'ol',
		'li',
		'a',
		'strong',
		'em',
		'del',
		'code',
		'pre',
		'blockquote',
		'hr',
		'br',
		'aside',
		'details',
		'summary',
		'figure',
		'figcaption',
		'table',
		'caption',
		'thead',
		'tbody',
		'tr',
		'th',
		'td',
		'img'
	]),
	attributes: {
		h2: HEADING_ATTRS,
		h3: HEADING_ATTRS,
		h4: HEADING_ATTRS,
		h5: HEADING_ATTRS,
		h6: HEADING_ATTRS,
		a: new Set(['href', 'title', 'target', 'rel']),
		img: new Set(['src', 'alt', 'title', 'class', 'width', 'height']),
		code: new Set(['class']),
		ol: new Set(['start']),
		aside: new Set(['class', 'aria-label']),
		details: new Set(['class']),
		ul: new Set(['class']),
		figure: new Set(['class']),
		table: new Set(['class']),
		strong: new Set(['class']),
		th: new Set(['scope'])
	}
};

/**
 * Checks whether an `href` value is an external HTTP(S) URL.
 *
 * @param href - Candidate hyperlink URL.
 * @returns True when `href` parses as an `http:` or `https:` URL.
 */
export function isExternalHref(href: string): boolean {
	const trimmed = href.trim();
	if (!trimmed) {
		return false;
	}
	try {
		const url = new URL(trimmed);
		return url.protocol === 'https:' || url.protocol === 'http:';
	} catch {
		return false;
	}
}

/** Checks the exact canonical spelling and depth of a Help pathname. */
export function isCanonicalHelpPath(path: string): path is HelpPath {
	return path === path.trim() && HELP_PATH_PATTERN.test(path);
}

/**
 * Parses a local or root-relative Help anchor. The ID is decoded once and must
 * match a compiler-generated heading ID exactly when resolving the target.
 */
export function parseHelpArticleAnchorHref(
	href: string
): { readonly path: HelpPath | null; readonly id: string } | null {
	const separator = href.indexOf('#');
	if (separator < 0) return null;
	const path = href.slice(0, separator);
	if (path !== '' && !isCanonicalHelpPath(path)) return null;

	try {
		const id = decodeURIComponent(href.slice(separator + 1));
		return id && !INVALID_HEADING_ID_CHARACTER.test(id) ? { path: path || null, id } : null;
	} catch {
		return null;
	}
}

/**
 * Checks whether an `href` value is permitted in content fragments.
 * Permits HTTP(S), email, same-fragment anchors and the reserved About, Privacy and Help paths.
 *
 * @param href - Candidate hyperlink target.
 * @param helpAnchors - Allow Help article anchors and apply the heading ID grammar.
 * @returns True if the scheme or anchor format is allowed.
 */
export function isAllowedHref(href: string, helpAnchors = false): boolean {
	const trimmed = href.trim();
	if (!trimmed) {
		return false;
	}
	if (trimmed.startsWith('/')) {
		return (
			href === trimmed &&
			(trimmed === '/about' ||
				trimmed === '/privacy' ||
				isCanonicalHelpPath(trimmed) ||
				(helpAnchors && parseHelpArticleAnchorHref(trimmed) !== null))
		);
	}
	if (isExternalHref(trimmed)) {
		return true;
	}
	if (trimmed.startsWith('#')) {
		return helpAnchors ? parseHelpArticleAnchorHref(href) !== null : /^#[^\s]+$/.test(trimmed);
	}
	try {
		const url = new URL(trimmed);
		return url.protocol === 'mailto:' && url.pathname.length > 0 && !/\s/.test(trimmed);
	} catch {
		return false;
	}
}

/**
 * Checks whether an image `src` is a safe root-absolute path (starting with `/` but not `//` or `/\`).
 *
 * @param src - Candidate image source path.
 * @returns True when `src` is a valid root-absolute same-origin path.
 */
export function isAllowedImageSrc(src: string): boolean {
	const trimmed = src.trim();
	return (
		trimmed.length > 1 &&
		trimmed.startsWith('/') &&
		!trimmed.startsWith('//') &&
		!trimmed.startsWith('/\\') &&
		!/[\r\n\t]/.test(trimmed)
	);
}

/**
 * Checks whether an attribute and its value are permitted on the given HTML element.
 *
 * @param element - Tag name (case-insensitive).
 * @param name - Attribute name (case-insensitive).
 * @param value - Attribute string value.
 * @param helpAnchors - Allow the Help article anchor syntax.
 * @returns True if both the element and attribute (including value constraints) are allowed.
 */
export function isAllowedAttribute(
	element: string,
	name: string,
	value: string,
	helpAnchors = false
): boolean {
	const tag = element.toLowerCase();
	const attr = name.toLowerCase();

	if (!FRAGMENT_POLICY.elements.has(tag) || !Object.hasOwn(FRAGMENT_POLICY.attributes, tag)) {
		return false;
	}

	const allowedAttrs = FRAGMENT_POLICY.attributes[tag];
	if (!allowedAttrs || !allowedAttrs.has(attr)) {
		return false;
	}

	if (attr === 'class') {
		return tag === 'code' ? CODE_CLASS_PATTERN.test(value) : HELP_CLASSES[tag] === value;
	}
	if (attr === 'scope') {
		return value === 'row' || value === 'col';
	}
	if (tag === 'img' && (attr === 'width' || attr === 'height')) {
		return /^[0-9]+$/.test(value) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
	}
	if (tag === 'a' && attr === 'href') {
		return isAllowedHref(value, helpAnchors);
	}
	if (tag === 'a' && attr === 'target') {
		return value === '_blank';
	}
	if (tag === 'a' && attr === 'rel') {
		return value === 'noopener noreferrer';
	}
	if (tag === 'img' && attr === 'src') {
		return isAllowedImageSrc(value);
	}
	if (tag === 'ol' && attr === 'start') {
		return /^-?\d+$/.test(value);
	}

	return true;
}
