import { SVG_NAMESPACE, validateSvgDocument } from './svg-document';
import { HELP_SVG_PALETTE } from './svg-palette';

const COLOUR_ATTRIBUTES = new Set(['fill', 'stroke', 'stop-color', 'color']);
const PALETTE = new Set<string>(HELP_SVG_PALETTE.map(({ value }) => value));
const BACKGROUNDS = new Set<string>(
	HELP_SVG_PALETTE.filter(({ role }) => role === 'background').map(({ value }) => value)
);
const PAINTABLE = new Set([
	'rect',
	'circle',
	'ellipse',
	'line',
	'polygon',
	'polyline',
	'path',
	'text',
	'use'
]);
const NON_RENDERING = new Set([
	'defs',
	'symbol',
	'clipPath',
	'mask',
	'pattern',
	'marker',
	'linearGradient',
	'radialGradient'
]);

interface Paint {
	readonly disabled: boolean;
	readonly visible: boolean;
	readonly transformed: boolean;
	readonly fill: string;
	readonly stroke: string;
	readonly fillVisible: boolean;
	readonly strokeVisible: boolean;
	readonly strokeWide: boolean;
}

const DEFAULT_PAINT: Paint = {
	disabled: false,
	visible: true,
	transformed: false,
	fill: '#000',
	stroke: 'none',
	fillVisible: true,
	strokeVisible: true,
	strokeWide: true
};

function paints(value: string | undefined, inherited = true): boolean {
	if (value === undefined || value === 'inherit') return inherited;
	const amount = Number(value.trim().replace(/(?:%|px)$/, ''));
	return !Number.isFinite(amount) || amount > 0;
}

function svgLength(value: string | undefined, percentageBase: number, fallback: number): number {
	if (value === undefined) return fallback;
	if (value.endsWith('%')) return (Number(value.slice(0, -1)) / 100) * percentageBase;
	return Number(value.replace(/px$/, ''));
}

/** Checks the authored figure's palette and full-size background for HELP-LINT-5. */
export function auditHelpSvg(source: string): string[] {
	const errors: string[] = [];
	const paintStack: Paint[] = [];
	let viewBox: readonly number[] = [];
	let foundPainted = false;
	let hasBackground = false;
	try {
		validateSvgDocument(source, {
			startTag(name, attributes) {
				if (paintStack.length === 0) {
					viewBox = (attributes.get('viewBox') ?? '')
						.trim()
						.split(/[\s,]+/)
						.map(Number);
				}
				for (const [attribute, value] of attributes) {
					if (
						COLOUR_ATTRIBUTES.has(attribute.localName) &&
						value !== 'none' &&
						!PALETTE.has(value)
					) {
						errors.push(
							`'${attribute.name}="${value}"' on <${name.name}> is outside the Help SVG palette`
						);
					}
				}
				const parent = paintStack.at(-1) ?? DEFAULT_PAINT;
				const { localName } = name;
				const visibility = attributes.get('visibility');
				const paint: Paint = {
					disabled:
						parent.disabled ||
						attributes.get('display') === 'none' ||
						!paints(attributes.get('opacity')) ||
						NON_RENDERING.has(localName),
					visible:
						visibility === 'visible' ||
						((visibility === undefined || visibility === 'inherit') && parent.visible),
					transformed: parent.transformed || attributes.get('transform') !== undefined,
					fill: attributes.get('fill') ?? parent.fill,
					stroke: attributes.get('stroke') ?? parent.stroke,
					fillVisible: paints(attributes.get('fill-opacity'), parent.fillVisible),
					strokeVisible: paints(attributes.get('stroke-opacity'), parent.strokeVisible),
					strokeWide: paints(attributes.get('stroke-width'), parent.strokeWide)
				};
				paintStack.push(paint);
				const hasFill = localName !== 'line' && paint.fill !== 'none' && paint.fillVisible;
				const hasStroke =
					paint.stroke !== 'none' && paint.strokeVisible && paint.strokeWide;
				if (
					foundPainted ||
					paint.disabled ||
					!paint.visible ||
					!PAINTABLE.has(localName) ||
					!name.matches(localName, SVG_NAMESPACE) ||
					(!hasFill && !hasStroke)
				)
					return;
				foundPainted = true;
				const [x, y, width, height] = viewBox;
				hasBackground =
					localName === 'rect' &&
					hasFill &&
					!paint.transformed &&
					BACKGROUNDS.has(paint.fill) &&
					width !== undefined &&
					height !== undefined &&
					svgLength(attributes.get('x'), width, 0) === x &&
					svgLength(attributes.get('y'), height, 0) === y &&
					svgLength(attributes.get('width'), width, 0) === width &&
					svgLength(attributes.get('height'), height, 0) === height &&
					svgLength(attributes.get('rx'), width, 0) === 0 &&
					svgLength(attributes.get('ry'), height, 0) === 0;
			},
			endTag() {
				paintStack.pop();
			},
			text() {}
		});
	} catch (error) {
		return [error instanceof Error ? error.message : String(error)];
	}
	if (!hasBackground)
		errors.push(
			'the first painted element must be a full-size rect in a palette background colour'
		);
	return errors;
}
