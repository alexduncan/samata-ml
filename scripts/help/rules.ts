/** Enforcement layer and, for editorial checks, its severity. */
export type HelpRule =
	| { readonly layer: 'build' | 'test' }
	| { readonly layer: 'audit'; readonly level: 'error' | 'warning' };

const build = { layer: 'build' } as const;
const test = { layer: 'test' } as const;
const error = { layer: 'audit', level: 'error' } as const;
const warning = { layer: 'audit', level: 'warning' } as const;

/** Automated Help rules defined in the Help documentation standard. */
export const HELP_RULES: Readonly<Record<string, HelpRule>> = {
	'HELP-PATH-1': build,
	'HELP-PATH-2': build,
	'HELP-PATH-3': build,
	'HELP-META-1': build,
	'HELP-MD-1': build,
	'HELP-LINK-1': build,
	'HELP-FIG-1': build,
	'HELP-FIG-2': build,
	'HELP-FIG-3': build,
	'HELP-ROUTE-1': build,
	'HELP-COV-1': test,
	'HELP-COV-2': test,
	'HELP-COV-3': test,
	'HELP-COV-4': test,
	'HELP-FACT-1': test,
	'HELP-FACT-2': warning,
	'HELP-FAM-1': test,
	'HELP-UI-1': test,
	'HELP-RULE-1': test,
	'HELP-LINT-1': error,
	'HELP-LINT-2': error,
	'HELP-LINT-3': error,
	'HELP-LINT-4': error,
	'HELP-LINT-5': error,
	'HELP-LINT-6': warning,
	'HELP-LINT-7': warning,
	'HELP-LINT-8': warning,
	'HELP-TERMS-1': error
};
