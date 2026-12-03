import { describe, expect, it } from 'bun:test';
import indexJson from 'web-ml/model-specifications';
import {
	MODEL_DOCUMENTS,
	SUPERVISED_MODELS,
	UNSUPPORTED_CLASSIFICATION_MODELS,
	isClassifierId,
	type ClassifierId,
	modelsForTarget
} from '../src/features/models/model-catalogue';

describe('Model Catalogue Adapter (MOD-CAT-1)', () => {
	it('MOD-CAT-1: returns the eight classifiers in library index order without regressors, clustering or PCA', () => {
		const expectedClassifiers: ClassifierId[] = [
			'bernoulli-nb',
			'gaussian-nb',
			'multinomial-nb',
			'k-neighbors-classifier',
			'logistic-regression',
			'mlp-classifier',
			'support-vector-classifier',
			'decision-tree-classifier'
		];

		expect(SUPERVISED_MODELS.map((m) => m.id)).toEqual(expectedClassifiers);
		expect(SUPERVISED_MODELS.every((m) => m.taskType === 'classification')).toBe(true);

		expect(modelsForTarget('categorical').map((m) => m.id)).toEqual(expectedClassifiers);
		expect(modelsForTarget('boolean').map((m) => m.id)).toEqual(expectedClassifiers);

		// WML-P1-CAT-1: no other target type has an available model
		expect(modelsForTarget('numeric')).toEqual([]);
		expect(modelsForTarget('text')).toEqual([]);
		expect(modelsForTarget('datetime')).toEqual([]);

		for (const model of SUPERVISED_MODELS) {
			expect(model.id).toBeTruthy();
			expect(model.name).toBeTruthy();
			expect(typeof model.description).toBe('string');
			expect(model.description.length).toBeGreaterThan(0);
		}
	});

	it('recognises only classifier ids', () => {
		expect(isClassifierId('logistic-regression')).toBe(true);
		expect(isClassifierId('linear-regression')).toBe(false);
		expect(isClassifierId('constructor')).toBe(false);
	});
});

function assertClassificationParity(
	index: readonly { id: string; taskType: string }[],
	unsupported: Readonly<Record<string, string>>
): void {
	const supported = Object.keys(MODEL_DOCUMENTS);
	const idsInApp = [...supported, ...Object.keys(unsupported)].sort();
	const classificationIds = index
		.filter(({ taskType }) => taskType === 'classification')
		.map(({ id }) => id);
	if (JSON.stringify(idsInApp) !== JSON.stringify(classificationIds.sort())) {
		throw new Error(
			`MOD-CAT-2: installed classification IDs differ from supported and explicitly unsupported IDs (${classificationIds.join(', ')})`
		);
	}
	for (const [id, reason] of Object.entries(unsupported)) {
		if (!reason.trim())
			throw new Error(`MOD-CAT-2: unsupported classifier '${id}' requires a reason`);
	}
}

describe('Classification catalogue parity', () => {
	it('MOD-CAT-2: every installed classifier is supported or has an explicit reason', () => {
		assertClassificationParity(indexJson.models, UNSUPPORTED_CLASSIFICATION_MODELS);
	});

	it('MOD-CAT-2: a new classifier needs support or a recorded reason', () => {
		const id = 'new-fixture-classifier';
		const models = [...indexJson.models, { id, taskType: 'classification' }];
		expect(() => assertClassificationParity(models, UNSUPPORTED_CLASSIFICATION_MODELS)).toThrow(
			/MOD-CAT-2.*new-fixture-classifier/
		);
		expect(() =>
			assertClassificationParity(models, {
				...UNSUPPORTED_CLASSIFICATION_MODELS,
				[id]: 'Future app integration'
			})
		).not.toThrow();
	});
});
