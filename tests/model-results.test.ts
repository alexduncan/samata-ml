import { afterEach, beforeEach, expect, test } from 'bun:test';
import { openSamataDb, TRAINING_DOMAIN_KEY } from '../src/common/storage/db';
import { readModelResult } from '../src/features/models/training/result-repository';
import { decodeResultEnvelope } from '../src/features/models/training/result-validation';
import type { TrainingResultPayload } from '../src/types/model-result';
import {
	fixtureLegacyTrainingResult,
	fixtureTrainingResult,
	resultIdentity
} from './fixtures/training/results';
import { installFakeIndexedDB } from './helpers/fake-indexeddb';

const numericColumn = {
	kind: 'numeric',
	name: 'measurement',
	imputation: { strategy: 'median', value: 2 },
	missingIndicator: true,
	scaling: 'standard',
	offset: 2,
	scale: 3
} as const;
const oneHotColumn = {
	kind: 'categorical',
	name: 'habitat',
	imputation: { strategy: 'most-frequent', value: 'peat' },
	missingIndicator: false,
	encoding: {
		kind: 'one-hot',
		categories: ['sand', 'stone'],
		infrequent: ['peat'],
		unknown: 'ignore'
	}
} as const;
const ordinalColumn = {
	kind: 'categorical',
	name: 'grade',
	imputation: { strategy: 'constant', value: 'low' },
	missingIndicator: false,
	encoding: {
		kind: 'ordinal',
		order: ['low', 'medium', 'high'],
		unknownValue: null,
		scaling: 'none',
		offset: 0,
		scale: 1
	}
} as const;
const preprocessorV2 = {
	version: 2,
	columns: [numericColumn, oneHotColumn, ordinalColumn]
} as const satisfies TrainingResultPayload['preprocessorJson'];

let db: Awaited<ReturnType<typeof openSamataDb>>;
let restore: () => void;
beforeEach(async () => {
	restore = installFakeIndexedDB();
	db = await openSamataDb();
});
afterEach(() => {
	db.close();
	restore();
});

test.each(['one_shot', 'cross_validation'] as const)(
	'WML-P3-EVENT-2: round-trips %s with its own label axes',
	async (strategy) => {
		const seed = fixtureTrainingResult(strategy);
		await db.put('model_results', { ...seed });
		const stored = await readModelResult(db, seed.datasetId, seed.modelNum, resultIdentity);
		expect(stored).toEqual(seed);
		expect(stored?.classLabels).toEqual([true, false]);
		expect(stored?.schemaVersion).toBe(2);
		if (stored?.schemaVersion === 2) {
			expect(stored.evaluation.classLabels).toEqual([true, false]);
			expect(stored.evaluation.partitions).toHaveLength(strategy === 'one_shot' ? 1 : 2);
			expect(stored.evaluation.pooled.test.logLoss).toEqual({
				available: false,
				reason: 'probabilities-unavailable'
			});
			if (stored.strategy === 'one_shot') expect(stored.holdout).not.toHaveProperty('report');
		}
		expect(
			await readModelResult(db, seed.datasetId, seed.modelNum, {
				...resultIdentity,
				runId: 'stale'
			})
		).toBeNull();
		expect(
			await readModelResult(db, seed.datasetId, seed.modelNum, {
				...resultIdentity,
				modelCreatedAt: 20
			})
		).toBeNull();
	}
);

test.each(['one_shot', 'cross_validation'] as const)(
	'WML-P4-EVAL-6: a valid version 1 %s envelope stays readable without a migration',
	async (strategy) => {
		const seed = fixtureLegacyTrainingResult(strategy);
		await db.put('model_results', { ...seed });
		const stored = await readModelResult(db, seed.datasetId, seed.modelNum, resultIdentity);
		expect(stored).toEqual(seed);
		expect(stored?.schemaVersion).toBe(1);
		if (stored?.schemaVersion === 1 && stored.strategy === 'one_shot') {
			expect(stored.holdout.report.labels).toEqual([false, true]);
		} else if (stored?.strategy === 'cross_validation') {
			expect(stored.crossValidation.diagnostics.labels).toEqual([false, true]);
		}
		expect(
			(await db.get('model_results', [seed.datasetId, seed.modelNum]))?.schemaVersion
		).toBe(1);
	}
);

test('round-trips a fitted V2 preprocessor unchanged in either envelope version', async () => {
	for (const seed of [fixtureLegacyTrainingResult(), fixtureTrainingResult()]) {
		const result = { ...seed, preprocessorJson: preprocessorV2 };
		await db.put('model_results', result);
		expect(await readModelResult(db, seed.datasetId, seed.modelNum, resultIdentity)).toEqual(
			result
		);
	}
});

test.each([
	['empty columns', []],
	['duplicate names', [numericColumn, { ...oneHotColumn, name: numericColumn.name }]],
	['an unsupported column kind', [{ ...numericColumn, kind: 'datetime' }]],
	['a non-boolean missing indicator', [{ ...numericColumn, missingIndicator: 1 }]],
	[
		'non-finite numeric imputation',
		[{ ...numericColumn, imputation: { ...numericColumn.imputation, value: Infinity } }]
	],
	['a non-positive scale', [{ ...numericColumn, scale: 0 }]],
	['a non-identity unscaled column', [{ ...numericColumn, scaling: 'none' }]],
	[
		'an unknown one-hot policy',
		[{ ...oneHotColumn, encoding: { ...oneHotColumn.encoding, unknown: 'other' } }]
	],
	[
		'overlapping one-hot lists',
		[{ ...oneHotColumn, encoding: { ...oneHotColumn.encoding, infrequent: ['sand', 'peat'] } }]
	],
	[
		'an imputation label outside the vocabulary',
		[{ ...oneHotColumn, encoding: { ...oneHotColumn.encoding, infrequent: [] } }]
	],
	[
		'a duplicate ordinal label',
		[{ ...ordinalColumn, encoding: { ...ordinalColumn.encoding, order: ['low', 'low'] } }]
	]
] as const)('rejects a fitted V2 preprocessor with %s', (_case, columns) => {
	expect(
		decodeResultEnvelope({
			...fixtureTrainingResult(),
			preprocessorJson: { ...preprocessorV2, columns }
		})
	).toBeNull();
});

test('WML-P4-EVAL-6: rejects a version 2 envelope whose evaluation is missing or disagrees', () => {
	const legacy = fixtureLegacyTrainingResult();
	expect(decodeResultEnvelope({ ...legacy, schemaVersion: 2 })).toBeNull();
	for (const strategy of ['one_shot', 'cross_validation'] as const) {
		const seed = fixtureTrainingResult(strategy);
		expect(decodeResultEnvelope(seed)).not.toBeNull();
		const { evaluation, ...withoutEvaluation } = seed;
		expect(evaluation).toBeDefined();
		expect(decodeResultEnvelope(withoutEvaluation)).toBeNull();
		expect(
			decodeResultEnvelope({ ...seed, evaluation: { ...seed.evaluation, schemaVersion: 9 } })
		).toBeNull();
		// Class axis, strategy and evaluated rows must agree with the enclosing payload.
		expect(decodeResultEnvelope({ ...seed, classLabels: [false, true] })).toBeNull();
		const other = fixtureTrainingResult(
			strategy === 'one_shot' ? 'cross_validation' : 'one_shot'
		);
		expect(decodeResultEnvelope({ ...seed, evaluation: other.evaluation })).toBeNull();
		expect(
			decodeResultEnvelope({
				...seed,
				evaluation: {
					...seed.evaluation,
					outputs: {
						...seed.evaluation.outputs,
						sourceRowIndex: Uint32Array.from(
							seed.evaluation.outputs.sourceRowIndex,
							(row) => row + 1
						)
					}
				}
			})
		).toBeNull();
	}
	const oneShot = fixtureTrainingResult('one_shot');
	if (oneShot.strategy === 'one_shot') {
		expect(
			decodeResultEnvelope({
				...oneShot,
				holdout: {
					...oneShot.holdout,
					report: legacy.strategy === 'one_shot' ? legacy.holdout.report : {}
				}
			})
		).toBeNull();
	}
});

test('WML-P3-EVENT-2: rejects obsolete versions, mismatched shapes and legacy key-only records', async () => {
	const seed = fixtureLegacyTrainingResult();
	expect(decodeResultEnvelope({ ...seed, schemaVersion: 3 })).toBeNull();
	expect(decodeResultEnvelope({ ...seed, durationMs: NaN })).toBeNull();
	expect(decodeResultEnvelope({ ...seed, sourceRowIndices: [0, 0] })).toBeNull();
	expect(
		decodeResultEnvelope({ ...seed, preprocessorJson: { ...preprocessorV2, version: 3 } })
	).toBeNull();
	expect(
		decodeResultEnvelope({
			...seed,
			preprocessorJson: { ...seed.preprocessorJson, columns: [] }
		})
	).toBeNull();
	expect(decodeResultEnvelope({ ...seed, modelJson: {} })).toBeNull();
	expect(decodeResultEnvelope({ ...seed, holdout: { report: {} } })).toBeNull();
	await db.put('model_results', { datasetId: seed.datasetId, modelNum: seed.modelNum });
	expect(await readModelResult(db, seed.datasetId, seed.modelNum)).toBeNull();
	expect(await readModelResult(db, ...TRAINING_DOMAIN_KEY)).toBeNull();
	db.close();
	await expect(readModelResult(db, seed.datasetId, seed.modelNum)).rejects.toBeDefined();
});

test('CFI-SCHEMA-3: envelopes return the decoded evaluation with null or valid importance', () => {
	const seed = fixtureTrainingResult('one_shot');
	const v1 = decodeResultEnvelope(seed);
	expect(v1).not.toBeNull();
	expect(v1!.schemaVersion === 2 && v1!.evaluation.featureImportance).toBeNull();
	const corrupt = {
		...seed,
		evaluation: {
			...seed.evaluation,
			schemaVersion: 2,
			featureImportance: { scoring: 'balanced-accuracy', seed: 1, features: [] }
		}
	};
	const decoded = decodeResultEnvelope(corrupt);
	expect(decoded).not.toBeNull();
	expect(decoded!.schemaVersion === 2 && decoded!.evaluation.featureImportance).toBeNull();
});

test('CFI-WORKER-4: persisted log entries may hold importance notes', () => {
	const seed = fixtureTrainingResult('one_shot');
	const entry = (id: number, key: string) => ({
		id,
		timestamp: id,
		level: 'status',
		message: { key }
	});
	const accepted = decodeResultEnvelope({
		...seed,
		logEntries: [entry(1, 'importance-start'), entry(2, 'importance-unavailable')]
	});
	expect(accepted).not.toBeNull();
	expect(decodeResultEnvelope({ ...seed, logEntries: [entry(1, 'importance-nope')] })).toBeNull();
});
