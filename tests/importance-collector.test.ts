import { describe, expect, test } from 'bun:test';
import {
	IMPORTANCE_BUDGET_MS,
	IMPORTANCE_SEED,
	REPEATS_DEFAULT,
	REPEATS_MIN
} from '../src/config/feature-importance';
import {
	createImportanceCollector,
	fnv1a32,
	type ImportanceCollectorDeps
} from '../src/features/models/training/importance-collector';
import { evaluationTransferables } from '../src/features/models/training/evaluation-mapper';
import { irisCrossValidation } from './fixtures/results/evaluations';
import type { TrainingLogMessage } from '../src/types/model-result';

type Call = {
	data: { features: unknown; targets: readonly unknown[] };
	options: Record<string, unknown>;
};
type Hook = ReturnType<typeof createImportanceCollector>['hook'];
type HookContext = Parameters<Hook>[1];

const classLabels = ['a', 'b'];
const targetCodes = Float64Array.from({ length: 8 }, (_, i) => i % 2);

function columns(sources: readonly string[]) {
	return {
		featureNamesOut: sources.map((source, i) => `["${source}",${i}]`),
		outputColumns: sources.map((source, sourceIndex) => ({
			source,
			sourceIndex,
			role: 'value' as const
		})),
		trainingFeatures: {} as never,
		validationFeatures: { tag: 'validation' } as never
	};
}

function fold(foldIndex: number, sources: readonly string[], overrides: object = {}) {
	return {
		kind: 'fold',
		foldIndex,
		trainingIndices: Uint32Array.of(0, 1, 2, 3),
		validationIndices: Uint32Array.of(4, 5, 6, 7),
		preprocessing: columns(sources),
		...overrides
	} as unknown as HookContext;
}

function setup(
	overrides: Partial<ImportanceCollectorDeps> = {},
	fake?: (call: Call, index: number) => unknown
) {
	const calls: Call[] = [];
	const notes: TrainingLogMessage[] = [];
	const controller = new AbortController();
	const collector = createImportanceCollector({
		permutationImportance: (async (
			_model: unknown,
			data: Call['data'],
			options: Call['options']
		) => {
			const call = { data, options };
			calls.push(call);
			if (fake) return fake(call, calls.length - 1);
			const groups = (options.featureGroups as number[][]).length;
			const nRepeats = options.nRepeats as number;
			return {
				groupCount: groups,
				nRepeats,
				baselineScore: 0.8,
				importances: Float64Array.from(
					{ length: groups * nRepeats },
					(_, i) => i / 100 - 0.01
				)
			};
		}) as never,
		prepared: { targetCodes, classLabels },
		foldCount: 3,
		signal: controller.signal,
		now: () => 0,
		onNote: (note) => notes.push(note),
		...overrides
	});
	return { collector, calls, notes, controller };
}

const model = {} as never;

describe('createImportanceCollector', () => {
	test('CFI-WORKER-1: derives fold-local groups from out-of-order folds', async () => {
		const { collector, calls, notes } = setup();
		await collector.hook(model, fold(2, ['colour', 'age']));
		await collector.hook(model, fold(0, ['colour', 'colour', 'age']));
		await collector.hook(model, fold(1, ['age', 'colour']));
		await collector.hook(model, {
			kind: 'refit',
			trainingIndices: Uint32Array.of(0),
			preprocessing: columns(['x'])
		} as never);
		expect(calls).toHaveLength(3);
		// Fold 2 was measured first, so it fixes canonical order: colour, age.
		const keys = [fnv1a32('colour'), fnv1a32('age')];
		expect(calls.map((c) => c.options.featureGroups)).toEqual([
			[[0], [1]],
			[[0, 1], [2]],
			[[1], [0]]
		]);
		for (const call of calls) {
			expect(call.options).toMatchObject({
				scoring: 'balanced-accuracy',
				nRepeats: REPEATS_DEFAULT,
				classLabels,
				groupKeys: keys
			});
			expect(call.options.signal).toBeInstanceOf(AbortSignal);
			expect(call.data.targets).toEqual(['a', 'b', 'a', 'b']);
		}
		expect(calls.map((c) => c.options.randomState)).toEqual(
			[2, 0, 1].map((k) => (IMPORTANCE_SEED ^ Math.imul(k + 1, 0x85ebca6b)) >>> 0)
		);
		expect(notes).toEqual([{ key: 'importance-start' }]);
		const stored = collector.finish()!;
		expect(stored.features).toEqual(['colour', 'age']);
		expect(stored.partitions).toHaveLength(3);
		// Stored in foldIndex order: fold 0's call was the second made.
		expect(stored.partitions[0]!.importances.length).toBe(2 * REPEATS_DEFAULT);
	});

	test('CFI-WORKER-1: holdout uses k = 0 and returns transferable copies', async () => {
		const original = Float64Array.from({ length: 2 * REPEATS_DEFAULT }, (_, i) => i);
		const { collector, calls } = setup({ foldCount: null }, () => ({
			groupCount: 2,
			nRepeats: REPEATS_DEFAULT,
			baselineScore: 0.5,
			importances: original
		}));
		await collector.hook(model, {
			kind: 'holdout',
			trainingIndices: Uint32Array.of(0, 1),
			validationIndices: Uint32Array.of(2, 3),
			preprocessing: columns(['x', 'y'])
		} as never);
		expect(calls[0]!.options.randomState).toBe(
			(IMPORTANCE_SEED ^ Math.imul(1, 0x85ebca6b)) >>> 0
		);
		const stored = collector.finish()!;
		expect(stored.partitions[0]!.importances).not.toBe(original);
		expect(stored.partitions[0]!.importances.buffer).not.toBe(original.buffer);
		const evaluation = { ...irisCrossValidation(), featureImportance: stored };
		expect(
			evaluationTransferables(evaluation).includes(
				stored.partitions[0]!.importances.buffer as ArrayBuffer
			)
		).toBe(true);
	});

	test('CFI-WORKER-2: later folds use fewer shuffles when the budget is at risk', async () => {
		for (const [elapsed, expected] of [
			[IMPORTANCE_BUDGET_MS, REPEATS_MIN],
			[1, REPEATS_DEFAULT]
		] as const) {
			let clock = 0;
			const ticks = [0, elapsed];
			const { collector, calls } = setup({ now: () => (clock < 2 ? ticks[clock++]! : 0) });
			await collector.hook(model, fold(0, ['a']));
			await collector.hook(model, fold(1, ['a']));
			await collector.hook(model, fold(2, ['a']));
			expect(calls.map((c) => c.options.nRepeats)).toEqual([
				REPEATS_DEFAULT,
				expected,
				expected
			]);
			const stored = collector.finish()!;
			expect(stored.partitions.map((p) => p.nRepeats)).toEqual([
				REPEATS_DEFAULT,
				expected,
				expected
			]);
		}
	});

	const failures: [string, (call: Call) => unknown, HookContext | null][] = [
		['a throwing fake', () => Promise.reject(new Error('boom')), null],
		[
			'a wrong importances length',
			() => ({
				groupCount: 1,
				nRepeats: 5,
				baselineScore: 0.5,
				importances: new Float64Array(2)
			}),
			null
		],
		[
			'a wrong group count',
			() => ({
				groupCount: 2,
				nRepeats: 5,
				baselineScore: 0.5,
				importances: new Float64Array(10)
			}),
			null
		],
		[
			'missing validation features',
			() => ({}),
			fold(0, ['a'], { preprocessing: { ...columns(['a']), validationFeatures: undefined } })
		],
		[
			'mismatched output columns',
			() => ({}),
			fold(0, ['a'], {
				preprocessing: { ...columns(['a']), featureNamesOut: ['one', 'two'] }
			})
		],
		[
			'overlapping indices',
			() => ({}),
			fold(0, ['a'], { validationIndices: Uint32Array.of(3, 4) })
		]
	];
	test.each(failures)(
		'CFI-WORKER-3: %s yields null and one note',
		async (_name, fake, context) => {
			const { collector, notes } = setup({}, fake);
			await collector.hook(model, context ?? fold(0, ['a']));
			await collector.hook(model, fold(1, ['a']));
			await collector.hook(model, fold(2, ['a']));
			expect(collector.finish()).toBeNull();
			expect(notes.filter((n) => n.key === 'importance-unavailable')).toHaveLength(1);
		}
	);

	test('CFI-WORKER-3: mismatched raw columns on a later fold fail', async () => {
		const { collector, notes } = setup();
		await collector.hook(model, fold(0, ['colour', 'age']));
		await collector.hook(model, fold(1, ['size', 'age']));
		await collector.hook(model, fold(2, ['colour', 'age']));
		expect(collector.finish()).toBeNull();
		expect(notes.at(-1)).toEqual({ key: 'importance-unavailable' });
	});

	test('CFI-WORKER-3: fewer hook calls than folds yield null', async () => {
		const { collector } = setup();
		await collector.hook(model, fold(0, ['a']));
		await collector.hook(model, fold(1, ['a']));
		expect(collector.finish()).toBeNull();
	});

	test('CFI-WORKER-3: abort rejections settle quietly', async () => {
		const { collector, notes, controller } = setup({}, () => {
			controller.abort();
			return Promise.reject(new DOMException('aborted', 'AbortError'));
		});
		await collector.hook(model, fold(0, ['a']));
		expect(collector.finish()).toBeNull();
		expect(notes.filter((n) => n.key === 'importance-unavailable')).toHaveLength(0);
	});
});
