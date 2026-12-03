import indexJson from 'web-ml/model-specifications';

import bernoulliNb from 'web-ml/model-specifications/bernoulli-nb';
import decisionTreeClassifier from 'web-ml/model-specifications/decision-tree-classifier';
import gaussianNb from 'web-ml/model-specifications/gaussian-nb';
import kNeighborsClassifier from 'web-ml/model-specifications/k-neighbors-classifier';
import logisticRegression from 'web-ml/model-specifications/logistic-regression';
import mlpClassifier from 'web-ml/model-specifications/mlp-classifier';
import multinomialNb from 'web-ml/model-specifications/multinomial-nb';
import supportVectorClassifier from 'web-ml/model-specifications/support-vector-classifier';
import type { ColumnType, ModelRecord } from '../../types/state';
import { isClassifierId, type ClassifierId } from './classifier-ids';

export { isClassifierId, type ClassifierId } from './classifier-ids';

/**
 * Supervised model entry in the catalogue adapter.
 */
export interface ModelCatalogueEntry {
	/** Unique model identifier from web-ml. */
	id: ClassifierId;
	/** Human-readable model name from web-ml specification. */
	name: string;
	/** Supervised task type. Only classification is available until regression is implemented. */
	taskType: 'classification';
	/** Plain text description from per-model JSON specification. */
	description: string;
}

/**
 * Statically bundled `web-ml` model specification documents for the eight classifiers,
 * keyed by model identifier. Narrow them with `getModelDocument`.
 */
export const MODEL_DOCUMENTS: Readonly<Record<ClassifierId, unknown>> = {
	'bernoulli-nb': bernoulliNb,
	'decision-tree-classifier': decisionTreeClassifier,
	'gaussian-nb': gaussianNb,
	'k-neighbors-classifier': kNeighborsClassifier,
	'logistic-regression': logisticRegression,
	'mlp-classifier': mlpClassifier,
	'multinomial-nb': multinomialNb,
	'support-vector-classifier': supportVectorClassifier
};

/** Public classification IDs unavailable in the app, each with a reason for its exclusion. */
export const UNSUPPORTED_CLASSIFICATION_MODELS: Readonly<Record<string, string>> = {};

/** The eight classifiers in library index order. */
export const SUPERVISED_MODELS: readonly ModelCatalogueEntry[] = indexJson.models
	.filter((m) => m.taskType === 'classification' && isClassifierId(m.id))
	.map((m) => {
		const id = m.id as ClassifierId;
		const document = MODEL_DOCUMENTS[id] as { description?: string };
		return {
			id,
			name: m.name,
			taskType: 'classification' as const,
			description: document.description ?? ''
		};
	});

/** Displays a saved model label when available, otherwise the catalogue name. */
export function savedModelName(
	model: Pick<ModelRecord, 'modelId' | 'modelLabel'>
): string | undefined {
	return model.modelLabel ?? SUPERVISED_MODELS.find(({ id }) => id === model.modelId)?.name;
}

/**
 * Returns available supervised models for the given target column type,
 * preserving library index order.
 *
 * @param type - Target column type.
 * @returns The eight classifiers for categorical and boolean targets; an empty list otherwise.
 */
export function modelsForTarget(type: ColumnType): readonly ModelCatalogueEntry[] {
	if (type === 'categorical' || type === 'boolean') {
		return SUPERVISED_MODELS;
	}
	return [];
}
