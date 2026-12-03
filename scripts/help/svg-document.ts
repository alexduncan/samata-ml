import { SaxNamespaceParser, type SaxNamespaceHandler } from '@federicocarboni/saxe';

/** XML namespace of the SVG document element. */
export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** Validates SVG XML and optionally inspects an authored Help figure without DTD processing. */
export function validateSvgDocument(source: string, inspector?: SaxNamespaceHandler): void {
	let sawRoot = false;
	const parser = new SaxNamespaceParser(
		{
			...inspector,
			startTag(name, attributes, resolver) {
				if (!sawRoot) {
					if (!name.matches('svg', SVG_NAMESPACE)) {
						throw new SyntaxError('Expected an <svg> root in the SVG namespace.');
					}
					sawRoot = true;
				}
				inspector?.startTag(name, attributes, resolver);
			},
			endTag(name, resolver) {
				inspector?.endTag(name, resolver);
			},
			text(text, resolver) {
				inspector?.text(text, resolver);
			}
		},
		// Public artwork can use internal XML entities. This parser never fetches external entities.
		{ dtd: inspector ? 'prohibit' : 'process' }
	);
	parser.parse(source);
}
