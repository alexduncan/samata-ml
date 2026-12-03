import { MODEL_DOCUMENTS, type ClassifierId } from '../../src/features/models/model-catalogue';
import {
	MODEL_OPTION_POLICY,
	getOptionPolicy,
	type OptionPolicy
} from '../../src/features/models/model-presentation-policy';
import { isClassifierId } from '../../src/features/models/classifier-ids';
import type { HelpArticleSource } from './article-sources';
import { getHelpModelFamily } from './model-families';

/** Coverage and pending identifiers, with options keyed as `model.option`. */
export interface HelpKeys {
	/** Classifier identifiers. */
	readonly models: readonly string[];
	/** Classifier and option pairs. */
	readonly options: readonly string[];
}

/** Lists the model's configurable options in presentation-policy order. */
export function exposedOptionNames(policy: Readonly<Record<string, OptionPolicy>>): string[] {
	return Object.entries(policy)
		.filter(([, { kind }]) => kind !== 'fixed' && kind !== 'hidden' && kind !== 'alias')
		.map(([name]) => name);
}

/** Lists all classifier and exposed option keys in stable order. */
export function getExposedHelpKeys(): HelpKeys {
	return {
		models: Object.keys(MODEL_DOCUMENTS).sort(),
		options: Object.entries(MODEL_OPTION_POLICY)
			.flatMap(([id, policy]) => exposedOptionNames(policy).map((name) => `${id}.${name}`))
			.sort()
	};
}

function documentedOptions(articles: readonly HelpArticleSource[]) {
	return articles.flatMap(({ entry, sourcePath }) => {
		const { docType, option, models } = entry;
		if (docType !== 'hyperparameter' || !option || !models) return [];
		return models.map((model) => ({ model, option, sourcePath, key: `${model}.${option}` }));
	});
}

/** Lists distinct classifier and option keys declared by Help articles. */
export function getDocumentedHelpKeys(articles: Iterable<HelpArticleSource>): HelpKeys {
	const sources = [...articles];
	return {
		models: [
			...new Set(
				sources.flatMap(({ entry }) =>
					entry.docType === 'model' ? (entry.models ?? []) : []
				)
			)
		].sort(),
		options: [...new Set(documentedOptions(sources).map(({ key }) => key))].sort()
	};
}

/** Checks documented coverage, pending debt, unique declarations and family mapping. */
export function checkHelpCoverage(
	articles: Iterable<HelpArticleSource>,
	pending: HelpKeys,
	familyOf: (model: ClassifierId) => string | undefined = getHelpModelFamily
): string[] {
	const sources = [...articles];
	const exposed = getExposedHelpKeys();
	const documented = getDocumentedHelpKeys(sources);
	const errors: string[] = [];
	for (const [type, rule] of [
		['models', 'HELP-COV-1'],
		['options', 'HELP-COV-2']
	] as const) {
		const covered = new Set(documented[type]);
		const outstanding = new Set(pending[type]);
		const supported = new Set(exposed[type]);
		for (const key of supported) {
			if (!covered.has(key) && !outstanding.has(key)) {
				errors.push(`${rule}: '${key}' has no Help article and is not pending`);
			}
		}
		for (const key of outstanding) {
			if (covered.has(key))
				errors.push(`HELP-COV-3: documented key '${key}' is still pending`);
			if (!supported.has(key))
				errors.push(`HELP-COV-3: pending key '${key}' is unknown or not exposed`);
		}
	}
	const declarationPaths = new Map<string, string>();
	for (const { model, option, key, sourcePath } of documentedOptions(sources)) {
		const policy = isClassifierId(model) ? getOptionPolicy(model, option) : undefined;
		if (!policy || policy.kind === 'hidden' || policy.kind === 'alias') {
			errors.push(`HELP-COV-4: ${sourcePath}: '${key}' is unknown, hidden or aliased`);
		}
		const previous = declarationPaths.get(key);
		if (previous)
			errors.push(`HELP-COV-4: ${sourcePath}: '${key}' is already declared in ${previous}`);
		declarationPaths.set(key, sourcePath);
	}
	for (const model of exposed.models) {
		if (isClassifierId(model) && !familyOf(model)) {
			errors.push(`HELP-FAM-1: '${model}' has no Help family slug`);
		}
	}
	return errors;
}
