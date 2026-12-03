import { optimize } from 'svgo';
import { SVG_NAMESPACE, validateSvgDocument } from './svg-document';

const FORBIDDEN_ELEMENTS: ReadonlySet<string> = new Set([
	'script',
	'style',
	'foreignobject',
	'image'
]);
const SVG_FRAGMENT = /^#[^\s#]+$/;
const XML_NAMESPACE = 'http://www.w3.org/XML/1998/namespace';

interface SvgSize {
	readonly width: number;
	readonly height: number;
}

function svgDimension(value: string | undefined, attribute: 'width' | 'height'): number {
	const number = Number(value);
	if (!value || !/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < 1) {
		throw new SyntaxError(`Expected a positive integer '${attribute}' on the SVG root.`);
	}
	return number;
}

function validateExternalReference(value: string): void {
	for (const match of value.matchAll(/\burl\s*\(\s*([^)]+)\s*\)/gi)) {
		const url = match[1]!.trim();
		const quote = url.startsWith('"') ? '"' : "'";
		const reference = url.startsWith(quote) && url.endsWith(quote) ? url.slice(1, -1) : url;
		if (!SVG_FRAGMENT.test(reference))
			throw new SyntaxError('External SVG URL is not allowed.');
	}
}

function validateHelpSvg(source: string): SvgSize {
	let depth = 0;
	let size: SvgSize | undefined;
	let sawTitle = false;
	validateSvgDocument(source, {
		startTag(name, attributes) {
			if (FORBIDDEN_ELEMENTS.has(name.localName.toLowerCase())) {
				throw new SyntaxError(`<${name.name}> is not allowed in a Help SVG.`);
			}
			if (depth === 0) {
				const viewBox = attributes
					.get('viewBox')
					?.trim()
					.split(/[\s,]+/)
					.map(Number);
				if (
					viewBox?.length !== 4 ||
					!viewBox.every(Number.isFinite) ||
					viewBox[2]! <= 0 ||
					viewBox[3]! <= 0
				) {
					throw new SyntaxError('Expected a valid viewBox on the SVG root.');
				}
				size = {
					width: svgDimension(attributes.get('width'), 'width'),
					height: svgDimension(attributes.get('height'), 'height')
				};
			}
			if (name.matches('title', SVG_NAMESPACE)) sawTitle = true;
			depth++;
			for (const [attribute, value] of attributes) {
				const local = attribute.localName.toLowerCase();
				if (
					local === 'style' ||
					local.startsWith('on') ||
					attribute.matches('base', XML_NAMESPACE)
				) {
					throw new SyntaxError(`'${attribute.name}' is not allowed in a Help SVG.`);
				}
				if (local === 'href' && !SVG_FRAGMENT.test(value)) {
					throw new SyntaxError(
						`'${attribute.name}' must reference a local SVG fragment.`
					);
				}
				validateExternalReference(value);
			}
		},
		endTag() {
			depth--;
		},
		processingInstruction() {
			throw new SyntaxError('XML processing instructions are not allowed in a Help SVG.');
		},
		text() {}
	});
	if (!size || !sawTitle) throw new SyntaxError('Expected an SVG document containing a <title>.');
	return size;
}

/** Optimised Help figure with its intrinsic pixel dimensions and cache-busting hash. */
export interface ProcessedHelpFigure extends SvgSize {
	/** Validated optimised SVG markup. */
	readonly svg: string;
	/** Twelve hexadecimal characters from the optimised bytes' SHA-256. */
	readonly version: string;
}

/** Validates the authored and optimised versions of a Help figure. */
export function processHelpFigure(
	source: string,
	sourcePath: string,
	optimiser: typeof optimize = optimize
): ProcessedHelpFigure {
	const size = validateHelpSvg(source);
	const { data: svg } = optimiser(source, {
		path: sourcePath,
		floatPrecision: 6,
		plugins: [
			{
				name: 'preset-default',
				params: {
					overrides: { cleanupIds: false, inlineStyles: false, minifyStyles: false }
				}
			}
		]
	});
	try {
		const optimisedSize = validateHelpSvg(svg);
		if (optimisedSize.width !== size.width || optimisedSize.height !== size.height) {
			throw new SyntaxError('Intrinsic dimensions changed.');
		}
	} catch (cause) {
		const message = cause instanceof Error ? cause.message : String(cause);
		throw new SyntaxError(`Post-optimisation validation: ${message}`, { cause });
	}
	return {
		...size,
		svg,
		version: new Bun.CryptoHasher('sha256').update(svg).digest('hex').slice(0, 12)
	};
}
