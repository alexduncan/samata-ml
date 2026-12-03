import type { BaseTrainingAlgorithm } from 'web-ml';

const classifierIds = [
	'logistic-regression',
	'mlp-classifier',
	'decision-tree-classifier',
	'k-neighbors-classifier',
	'gaussian-nb',
	'multinomial-nb',
	'bernoulli-nb',
	'support-vector-classifier'
] as const satisfies readonly BaseTrainingAlgorithm[];

/** Identifiers of the eight classifiers that Samata can configure and train. */
export type ClassifierId = (typeof classifierIds)[number];

/** Reports whether a persisted identifier names an available classifier. */
export function isClassifierId(id: string): id is ClassifierId {
	return classifierIds.some((classifierId) => classifierId === id);
}
