import { MODEL_DOCUMENTS } from '../../src/features/models/model-catalogue';
import { isClassifierId } from '../../src/features/models/classifier-ids';
import { flatOptionMessages } from '../../src/features/models/model-option-copy';
import {
	MODEL_OPTION_POLICY,
	type NumberDomain,
	type OptionPolicy
} from '../../src/features/models/model-presentation-policy';
import type { HelpEntry } from '../../src/types/content';
import type { HelpArticleSource } from './article-sources';
import { exposedOptionNames } from './coverage';
import { helpGeneratedText } from './generated-text';
import { getHelpModelFamily } from './model-families';

/** Authoritative inputs for Help option tables and review fingerprints. */
export interface HelpFactSources {
	/** Raw public catalogue documents keyed by classifier identifier. */
	readonly catalogue: Readonly<Record<string, unknown>>;
	/** Presentation and validation policy keyed by classifier and option. */
	readonly policy: Readonly<Record<string, Readonly<Record<string, OptionPolicy>>>>;
	/** Application option and note copy. */
	readonly messages: Readonly<Record<string, string>>;
}

/** Installed catalogue and the UI policy and copy shipped with this app. */
export const HELP_FACT_SOURCES: HelpFactSources = {
	catalogue: MODEL_DOCUMENTS,
	policy: MODEL_OPTION_POLICY,
	messages: flatOptionMessages()
};

function record(value: unknown): Readonly<Record<string, unknown>> | undefined {
	return value !== null && typeof value === 'object' && !Array.isArray(value)
		? (value as Readonly<Record<string, unknown>>)
		: undefined;
}

function modelDocument(catalogue: HelpFactSources['catalogue'], model: string) {
	const document = record(Object.hasOwn(catalogue, model) ? catalogue[model] : undefined);
	if (typeof document?.name !== 'string' || !Array.isArray(document.hyperparameters)) {
		throw new Error(`Missing or invalid catalogue document for '${model}'`);
	}
	return { document, name: document.name, options: document.hyperparameters.map(record) };
}

/** Creates a pure lookup for the complete catalogue, policy and copy facts for an option. */
export function buildOptionFacts({ catalogue, policy, messages }: HelpFactSources) {
	return (model: string, option: string) => {
		const { name, options } = modelDocument(catalogue, model);
		const rawOption = options.find((entry) => entry?.name === option);
		const modelPolicy = Object.hasOwn(policy, model) ? policy[model] : undefined;
		const optionPolicy =
			modelPolicy && Object.hasOwn(modelPolicy, option) && modelPolicy[option];
		if (!rawOption || !optionPolicy)
			throw new Error(`Missing catalogue or policy for '${model}.${option}'`);
		const noteKeys = new Set(optionPolicy.notes?.map(({ key }) => `note.${key}`));
		return {
			modelName: name,
			catalogue: rawOption,
			policy: optionPolicy,
			messages: Object.fromEntries(
				Object.entries(messages).filter(
					([key]) => key.startsWith(`opt.${option}.`) || noteKeys.has(key)
				)
			)
		};
	};
}

/** Returns the authoritative facts whose changes require a fresh review of this article. */
export function articleFactsBundle(
	{ entry }: { readonly entry: Pick<HelpEntry, 'docType' | 'path' | 'option' | 'models'> },
	sources: HelpFactSources = HELP_FACT_SOURCES
): unknown | undefined {
	const { catalogue, policy } = sources;
	const { docType, option, models = [], path } = entry;
	if (docType === 'hyperparameter' && option) {
		const facts = buildOptionFacts(sources);
		return Object.fromEntries(
			models.map((model) => {
				const { catalogue, policy, messages } = facts(model, option);
				return [model, { catalogue, policy, messages }];
			})
		);
	}
	if (docType === 'model' && models[0]) {
		const model = models[0];
		const { document, name } = modelDocument(catalogue, model);
		const { description, documentation } = document;
		return {
			name,
			description,
			documentation,
			options: Object.fromEntries(
				Object.entries(policy[model] ?? {}).map(([option, { kind }]) => [option, kind])
			)
		};
	}
	if (docType === 'model-family') {
		const family = path.split('/').at(-1);
		return Object.keys(catalogue)
			.sort()
			.filter(
				(model) => isClassifierId(model) && getHelpModelFamily(model, catalogue) === family
			)
			.map((model) => [model, modelDocument(catalogue, model).name]);
	}
	return undefined;
}

type GeneratedText = ReturnType<typeof helpGeneratedText>;
type OptionFacts = ReturnType<ReturnType<typeof buildOptionFacts>>;
type Code = (value: unknown) => string;

function list(items: readonly string[]): string {
	return items.length ? `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>` : '';
}

function defaultText(
	facts: OptionFacts['catalogue'],
	copy: GeneratedText,
	escape: (text: string) => string,
	code: Code
): string {
	switch (facts.defaultKind) {
		case 'fixed':
			return code(facts.default);
		case 'conditional': {
			if (!Array.isArray(facts.defaultBy) || !facts.defaultBy.length) {
				throw new Error('Conditional option has no catalogue defaults');
			}
			const lines = facts.defaultBy.map((value) => {
				const rule = record(value);
				const conditions = rule && record(rule.when);
				if (!conditions || !Object.hasOwn(rule, 'value'))
					throw new Error('Invalid conditional catalogue default');
				return copy.conditionalDefault(
					Object.entries(conditions).map(([key, value]) =>
						copy.condition(code(key), code(value))
					),
					code(rule.value)
				);
			});
			return list(lines);
		}
		case 'data-derived':
		case 'random-if-omitted':
		case 'unspecified':
			return escape(
				typeof facts.defaultNote === 'string' ? facts.defaultNote : copy.automaticDefault
			);
		default:
			throw new Error(`Unknown catalogue default kind '${String(facts.defaultKind)}'`);
	}
}

function schemaValues(value: unknown): (string | number | boolean)[] {
	const schema = record(value);
	if (!schema) return [];
	return [
		...(Array.isArray(schema.enum) ? (schema.enum as unknown[]) : []),
		schema.const,
		...(Array.isArray(schema.oneOf) ? schema.oneOf.flatMap(schemaValues) : []),
		...(Array.isArray(schema.anyOf) ? schema.anyOf.flatMap(schemaValues) : [])
	].filter(
		(value): value is string | number | boolean =>
			typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
	);
}

function domainBounds({ min, minExclusive, max }: NumberDomain, copy: GeneratedText): string {
	const parts: string[] = [];
	if (min !== undefined) {
		if (!Number.isFinite(min))
			throw new Error(`Invalid numeric policy minimum '${String(min)}'`);
		parts.push(copy.numberMinimum(min, minExclusive));
	}
	if (max === 'rowCount') parts.push(copy.rowCountMaximum);
	else if (max !== undefined) {
		if (!Number.isFinite(max))
			throw new Error(`Invalid numeric policy maximum '${String(max)}'`);
		parts.push(copy.numberMaximum(max, min !== undefined));
	}
	return parts.length ? ` ${parts.join(' ')}` : '';
}

function choicesAndRange(
	{ catalogue, policy }: OptionFacts,
	copy: GeneratedText,
	escape: (text: string) => string,
	code: Code
): { choices?: string; allowed?: string } {
	const namedValues = () => {
		const descriptions = record(catalogue.enumDescriptions);
		return list(
			[...new Set(schemaValues(catalogue.valueSchema))].map((value) => {
				const description = descriptions?.[String(value)];
				return `${code(value)}${typeof description === 'string' ? ` ${escape(description)}` : ''}`;
			})
		);
	};
	const range = (domain: NumberDomain) =>
		copy.numberDescription(domain.integer) + domainBounds(domain, copy);
	const kind = policy.kind;
	switch (kind) {
		case 'select':
			return { choices: namedValues() };
		case 'checkbox':
			return { choices: list([code(true), code(false)]) };
		case 'range':
			return { allowed: range(policy.domain) };
		case 'number-reset':
			return {
				allowed: range(policy.domain) + (policy.blankIsOmitted ? copy.blankDefault : '')
			};
		case 'nullable-mode':
			return { allowed: range(policy.domain) + copy.nullAlternative(code(null)) };
		case 'gamma-mode':
			return {
				choices: namedValues(),
				allowed:
					copy.alternativeNumber(policy.domain.integer) +
					domainBounds(policy.domain, copy)
			};
		case 'layers':
			return { allowed: copy.layersAllowed };
		case 'class-weight':
			return { choices: list([code('balanced'), code(null)]) };
		case 'fixed':
			return { allowed: copy.fixedAllowed };
		default:
			throw new Error(`Unsupported option policy kind '${String(kind)}'`);
	}
}

/** Renders the settings cells shared by the Help table and the facts command. */
export function renderOptionFactRows(
	facts: OptionFacts,
	option: string,
	locale: string,
	escape: (text: string) => string
) {
	const { catalogue, policy, messages } = facts;
	const copy = helpGeneratedText(locale);
	const code: Code = (value) =>
		`<code>${escape(typeof value === 'string' ? value : (JSON.stringify(value) ?? ''))}</code>`;
	return {
		label: escape(messages[`opt.${option}.name`] ?? ''),
		codeName: code(option),
		defaultValue: defaultText(catalogue, copy, escape, code),
		usedWhen: list(
			Array.isArray(catalogue.appliesWhen)
				? catalogue.appliesWhen
						.filter((value): value is string => typeof value === 'string')
						.map(escape)
				: []
		),
		notes: list(
			policy.notes?.flatMap(({ key }) => {
				const note = messages[`note.${key}`];
				return note ? [escape(note)] : [];
			}) ?? []
		),
		description: escape(messages[`opt.${option}.description`] ?? ''),
		...choicesAndRange(facts, copy, escape, code)
	};
}

/** Renders a generated settings table using the article's declared classifier order. */
export function renderOptionFacts(
	{ entry }: HelpArticleSource,
	escape: (text: string) => string,
	sources: HelpFactSources = HELP_FACT_SOURCES
): string {
	const { lang, title, option, models } = entry;
	if (!option || !models?.length)
		throw new Error('Option facts need a catalogue option and at least one classifier');
	const factsFor = buildOptionFacts(sources);
	const copy = helpGeneratedText(lang);
	const columns = models.map((model) => {
		const facts = factsFor(model, option);
		return { modelName: facts.modelName, ...renderOptionFactRows(facts, option, lang, escape) };
	});
	const modelHeadings = columns
		.map(({ modelName }) => `<th scope="col">${escape(modelName)}</th>`)
		.join('');
	const rows = (Object.keys(copy.factRows) as (keyof typeof copy.factRows)[]).flatMap((key) => {
		const cells = columns.map((column) => column[key] ?? '');
		if (!cells.some(Boolean)) return [];
		return [
			`<tr><th scope="row">${escape(copy.factRows[key])}</th>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`
		];
	});
	const label = sources.messages[`opt.${option}.name`] || title;
	return `<table class="option-facts"><caption>${escape(copy.factsCaption(label))}</caption><thead><tr><td></td>${modelHeadings}</tr></thead><tbody>${rows.join('')}</tbody></table>\n`;
}

/** Renders exposed options in policy order, linking to any matching Help article. */
export function renderModelSettings(
	{ entry }: HelpArticleSource,
	articles: Iterable<HelpArticleSource>,
	escape: (text: string) => string,
	sources: HelpFactSources = HELP_FACT_SOURCES
): string {
	const model = entry.models?.[0];
	const policy = model && sources.policy[model];
	if (!policy) throw new Error('Model settings need a classifier with an option policy');
	const articlePaths = new Map<string, string>();
	for (const { entry } of articles) {
		if (
			entry.docType === 'hyperparameter' &&
			entry.option &&
			model &&
			entry.models?.includes(model)
		) {
			articlePaths.set(entry.option, entry.path);
		}
	}
	const items = exposedOptionNames(policy).map((option) => {
		const label = escape(sources.messages[`opt.${option}.name`] ?? option);
		const target = articlePaths.get(option);
		return `<li>${target ? `<a href="${escape(target)}">${label}</a>` : label}</li>`;
	});
	return `<ul class="help-children">${items.join('')}</ul>\n`;
}
