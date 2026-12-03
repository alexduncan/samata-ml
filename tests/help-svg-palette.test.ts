import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { HELP_SVG_PALETTE } from '../scripts/help/svg-palette';

const rootCss = readFileSync(new URL('../css/root.css', import.meta.url), 'utf8');
const helpSpec = readFileSync(
	new URL('../specification/help-documentation.md', import.meta.url),
	'utf8'
);

function luminance(hex: string): number {
	const colour = hex.slice(1);
	const pairs =
		colour.length === 3 ? [...colour].map((digit) => digit.repeat(2)) : colour.match(/../g)!;
	const linear = pairs.map((pair) => {
		const channel = Number.parseInt(pair, 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

test('DOC-FIG-3: Help figure colours match the CSS tokens and Help standard', () => {
	const tokenValues = new Map(
		Array.from(rootCss.matchAll(/^\s*(--[\w-]+):\s*([^;\n]+);/gm), ([, token, value]) => [
			token!,
			value!.trim()
		])
	);
	for (const { token, value } of HELP_SVG_PALETTE) {
		expect(tokenValues.get(token)).toBe(value);
	}

	const documented = Array.from(
		helpSpec.matchAll(
			/^\|\s*`(--[\w-]+)`\s*\|\s*`(#[\da-f]+)`\s*\|\s*(background|text|graphic)\s*\|$/gim
		),
		([, token, value, role]) => ({ token, value, role })
	);
	expect(documented).toEqual([...HELP_SVG_PALETTE]);
});

test('DOC-FIG-3: text and graphics contrast with every figure background', () => {
	const backgrounds = HELP_SVG_PALETTE.filter(({ role }) => role === 'background');
	expect(backgrounds.length).toBeGreaterThan(0);
	for (const { token, value, role } of HELP_SVG_PALETTE) {
		if (role === 'background') continue;
		for (const background of backgrounds) {
			const foregroundLevel = luminance(value);
			const backgroundLevel = luminance(background.value);
			const ratio =
				(Math.max(foregroundLevel, backgroundLevel) + 0.05) /
				(Math.min(foregroundLevel, backgroundLevel) + 0.05);
			expect(ratio, `${token} on ${background.token}`).toBeGreaterThanOrEqual(
				role === 'text' ? 4.5 : 3
			);
		}
	}
});
