import { RESULT_TERM_COPY } from '../../src/features/results/result-term-copy';

/** Supported results views for a generated Help glossary. */
export type HelpResultTermsSurface = 'single' | 'comparison';

/** Input from the results copy inventory, injectable for deterministic drift tests. */
export type HelpResultTermCopy = Readonly<
	Record<
		string,
		{
			readonly term: string;
			readonly definition: string;
			readonly expansion?: string;
			readonly surface: HelpResultTermsSurface | 'both' | 'cross-validation' | 'binary';
		}
	>
>;

/** Source whose edits may affect the generated results guides. */
export const HELP_RESULT_TERM_SOURCE = 'src/features/results/result-term-copy.ts';

/** Identifies the only Help routes that can use the generated results glossary. */
export function helpResultTermsSurface(path: string): HelpResultTermsSurface | undefined {
	switch (path) {
		case '/help/metrics/understanding-results':
			return 'single';
		case '/help/metrics/comparing-models':
			return 'comparison';
	}
}

/** Selects the ordered, visible glossary text for rendering and review hash calculation. */
export function helpResultTerms(
	surface: HelpResultTermsSurface,
	copy: HelpResultTermCopy = RESULT_TERM_COPY
): { label: string; definition: string }[] {
	return Object.values(copy)
		.filter((entry) =>
			surface === 'single'
				? entry.surface !== 'comparison'
				: entry.surface === 'both' || entry.surface === 'comparison'
		)
		.map(({ term, expansion, definition }) => ({
			label: expansion && expansion !== term ? `${expansion} (${term})` : term,
			definition
		}));
}
