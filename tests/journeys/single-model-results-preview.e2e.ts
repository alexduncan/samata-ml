import { expect, test } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { configureOpenDraft, openSidebarDraft } from '../fixtures/training/browser';
import { loadSampleDataset } from './helpers';
import type { ClassifierId } from '../../src/features/models/model-catalogue';
import type { ResultEnvelopeV2 } from '../../src/types/model-result';

const models: readonly [ClassifierId, string][] = [
	['logistic-regression', 'Logistic Regression'],
	['decision-tree-classifier', 'Decision Tree'],
	['k-neighbors-classifier', 'K-Nearest Neighbours'],
	['gaussian-nb', 'Gaussian Naive Bayes'],
	['multinomial-nb', 'Multinomial Naive Bayes'],
	['bernoulli-nb', 'Bernoulli Naive Bayes'],
	['mlp-classifier', 'Multilayer Perceptron'],
	['support-vector-classifier', 'Support Vector Classifier']
];

test('SMR-P01: capture eight real German Credit cross-validation runs', async ({ page }) => {
	test.setTimeout(900_000);
	await page.goto('/data');
	await loadSampleDataset(page, 'german-credit');
	await page.locator('app-sidebar a[href="/target"]').click();
	await page.locator('app-target-view tbody tr:has(th:has-text("class")) button').click();
	await page.locator('app-sidebar a[href="/models"]').click();
	const cases = [];
	let identity: unknown;
	const runIds = new Set<string>();
	const frozen =
		process.env.SAMATA_CAPTURE_SINGLE_MODEL_RESULTS === '1'
			? []
			: JSON.parse(
					await readFile('.storybook/fixtures/single-model-results-evidence.json', 'utf8')
				);
	for (const [index, [classifier]] of models.entries()) {
		const num = await openSidebarDraft(
			page,
			index === 0 ? 'Train New Model' : 'Train Another Model'
		);
		const setup = await configureOpenDraft(page, num, { classifier });
		await setup.getByRole('combobox', { name: 'Training Strategy' }).selectOption('nested_cv');
		await setup.getByRole('spinbutton').fill('4');
		await setup.getByRole('button', { name: 'Train Model' }).click();
		await expect(page.getByRole('button', { name: 'View Results', exact: true })).toBeEnabled({
			timeout: 180_000
		});
		const saved = await page.evaluate(async (num) => {
			const state = window.__appState!.get();
			const model = state.models.find((m) => m.num === num)!;
			const db = await new Promise<IDBDatabase>((resolve, reject) => {
				const request = indexedDB.open('samata-db');
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			const result = await new Promise<ResultEnvelopeV2>((resolve, reject) => {
				const request = db
					.transaction('model_results')
					.objectStore('model_results')
					.get([state.dataset!.id, num]);
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			db.close();
			const evaluation = result.evaluation;
			const identity = {
				fingerprint: evaluation.partitionFingerprint,
				source: Array.from(evaluation.outputs.sourceRowIndex),
				actual: Array.from(evaluation.outputs.trueIndex),
				folds: Array.from(evaluation.outputs.partitionIndex)
			};
			const projection = {
				dataset: state.dataset,
				target: state.target,
				model: {
					modelId: model.modelId,
					features: model.features,
					modelOptions: model.modelOptions,
					hyperparameters: model.hyperparameters,
					trainingSetup: model.trainingSetup,
					durationMs: result.durationMs
				},
				evaluation: {
					schemaVersion: evaluation.schemaVersion,
					featureImportance: evaluation.featureImportance,
					protocol: evaluation.protocol,
					classLabels: evaluation.classLabels,
					positiveClassIndex: evaluation.positiveClassIndex,
					partitionFingerprint: evaluation.partitionFingerprint,
					partitions: evaluation.partitions,
					pooled: evaluation.pooled,
					curves: {
						thresholdSweep: evaluation.curves.thresholdSweep,
						calibration: evaluation.curves.calibration
					},
					probabilitySource: evaluation.outputs.probabilitySource,
					rankingScoreSource: evaluation.outputs.rankingScoreSource
				}
			};
			const json = JSON.stringify(projection, (_key, value) =>
				ArrayBuffer.isView(value)
					? Array.from(value as unknown as ArrayLike<number>)
					: typeof value === 'number' && !Number.isFinite(value)
						? null
						: value
			);
			const parsed = JSON.parse(json);
			function verify(source: unknown, copy: unknown): void {
				if (typeof source === 'number' && !Number.isFinite(source)) {
					if (copy !== null) throw new Error('Non-finite value was not normalised');
					return;
				}
				if (ArrayBuffer.isView(source)) {
					verify(Array.from(source as unknown as ArrayLike<number>), copy);
					return;
				}
				if (source && typeof source === 'object') {
					if (!copy || typeof copy !== 'object')
						throw new Error('Projection shape changed');
					for (const [key, value] of Object.entries(source))
						verify(value, (copy as Record<string, unknown>)[key]);
					return;
				}
				if (source !== copy) throw new Error('Projection value changed');
			}
			verify(projection, parsed);
			return {
				identity,
				projection: parsed,
				runId: result.runId,
				revision: model.resultRevision
			};
		}, num);
		expect(saved.projection.model.modelId).toBe(classifier);
		expect(saved.projection.model.features).toHaveLength(20);
		expect(saved.projection.target).toBe('class');
		expect(saved.projection.evaluation.protocol).toEqual({
			kind: 'cross_validation',
			folds: 4,
			randomState: 42
		});
		if (identity) expect(saved.identity).toEqual(identity);
		else identity = saved.identity;
		expect(saved.runId).toBeTruthy();
		expect(saved.runId).toBe(saved.revision);
		expect(runIds.has(saved.runId)).toBe(false);
		runIds.add(saved.runId);
		const stableIdentity = createHash('sha256')
			.update(
				JSON.stringify({
					sample: 'german-credit',
					source: saved.identity.source,
					actual: saved.identity.actual,
					folds: saved.identity.folds
				})
			)
			.digest('hex');
		const item = { ...saved.projection, stableIdentity };
		const report = item.evaluation.pooled.test;
		expect(report.confusionMatrix.reduce((a: number, b: number) => a + b, 0)).toBe(
			report.sampleCount
		);
		expect(report.support.reduce((a: number, b: number) => a + b, 0)).toBe(report.sampleCount);
		for (let row = 0; row < 2; row++)
			expect(report.confusionMatrix[row * 2] + report.confusionMatrix[row * 2 + 1]).toBe(
				report.support[row]
			);
		const calibration = item.evaluation.curves.calibration;
		const sweep = item.evaluation.curves.thresholdSweep;
		if (calibration) {
			expect(calibration.count.reduce((a: number, b: number) => a + b, 0)).toBe(
				report.sampleCount
			);
			expect(sweep.thresholds).toHaveLength(101);
			for (let i = 0; i < 101; i++)
				expect(sweep.tp[i] + sweep.fp[i] + sweep.tn[i] + sweep.fn[i]).toBe(
					report.sampleCount
				);
		} else expect(sweep).toBeNull();
		if (process.env.SAMATA_CAPTURE_SINGLE_MODEL_RESULTS !== '1') {
			const old = frozen[index];
			expect(item.stableIdentity).toBe(old.stableIdentity);
			expect(item.dataset.name).toBe(old.dataset.name);
			expect(item.target).toBe(old.target);
			expect(item.model.modelId).toBe(old.model.modelId);
			expect(item.model.features).toEqual(old.model.features);
			expect(item.model.trainingSetup).toEqual(old.model.trainingSetup);
			expect(item.evaluation.classLabels).toEqual(old.evaluation.classLabels);
			expect(item.evaluation.schemaVersion).toBe(old.evaluation.schemaVersion);
			if (old.evaluation.featureImportance) {
				expect(old.evaluation.featureImportance.features).toEqual(old.model.features);
				expect(old.evaluation.featureImportance.partitions).toHaveLength(
					old.evaluation.partitions.length
				);
				for (const part of old.evaluation.featureImportance.partitions) {
					expect(part.importances).toHaveLength(
						old.evaluation.featureImportance.features.length * part.nRepeats
					);
				}
			}
			expect(item.evaluation.positiveClassIndex).toBe(old.evaluation.positiveClassIndex);
			expect(item.evaluation.probabilitySource).toBe(old.evaluation.probabilitySource);
			expect(item.evaluation.rankingScoreSource).toBe(old.evaluation.rankingScoreSource);
			const frozenReport = old.evaluation.pooled.test;
			expect(frozenReport.confusionMatrix.reduce((a: number, b: number) => a + b, 0)).toBe(
				frozenReport.sampleCount
			);
			expect(frozenReport.support.reduce((a: number, b: number) => a + b, 0)).toBe(
				frozenReport.sampleCount
			);
			for (let row = 0; row < 2; row++)
				expect(
					frozenReport.confusionMatrix[row * 2] +
						frozenReport.confusionMatrix[row * 2 + 1]
				).toBe(frozenReport.support[row]);
			if (old.evaluation.curves.calibration) {
				expect(
					old.evaluation.curves.calibration.count.reduce(
						(a: number, b: number) => a + b,
						0
					)
				).toBe(frozenReport.sampleCount);
				const frozenSweep = old.evaluation.curves.thresholdSweep;
				expect(frozenSweep.thresholds).toHaveLength(101);
				for (let i = 0; i < 101; i++)
					expect(
						frozenSweep.tp[i] +
							frozenSweep.fp[i] +
							frozenSweep.tn[i] +
							frozenSweep.fn[i]
					).toBe(frozenReport.sampleCount);
			} else expect(old.evaluation.curves.thresholdSweep).toBeNull();
		}
		cases.push(item);
		await page.getByRole('button', { name: 'View Results', exact: true }).click();
		await expect(page).toHaveURL(`/models/${num}`);
	}
	expect(cases).toHaveLength(8);
	if (process.env.SAMATA_CAPTURE_SINGLE_MODEL_RESULTS === '1') {
		await writeFile(
			'.storybook/fixtures/single-model-results-evidence.json',
			JSON.stringify(cases, null, 2) + '\n'
		);
	}
});
