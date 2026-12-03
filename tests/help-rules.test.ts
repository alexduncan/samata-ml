import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { HELP_RULES } from '../scripts/help/rules';

test('HELP-RULE-1: the Help standard and registry declare the same automated rules', () => {
	const markdown = readFileSync(
		new URL('../specification/help-documentation.md', import.meta.url),
		'utf8'
	);
	const rules = Array.from(
		markdown.matchAll(
			/^- \*\*(HELP-[\w-]+)\*\* \((build|test|audit)(?:, (error|warning))?\) /gm
		),
		([, id, layer, level]) => `${id} ${layer}${level ? ` ${level}` : ''}`
	).sort();
	const registered = Object.entries(HELP_RULES)
		.map(([id, rule]) => `${id} ${rule.layer}${rule.layer === 'audit' ? ` ${rule.level}` : ''}`)
		.sort();
	const ids = rules.map((rule) => rule.split(' ')[0]);
	expect(new Set(ids).size).toBe(rules.length);
	expect(rules).toEqual(registered);
});
