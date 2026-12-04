import { atom } from 'nanostores';
import { guardWork } from '../common/pwa/work-admission';
import {
	$publicationPending,
	captureProjectReset,
	getTrainingService,
	type ProjectResetCapture,
	type ProjectResetResult,
	type TrainingCommandResult
} from '../features/models/training/training-service';
import { IngestionError, type IngestionErrorCode } from '../features/data/ingestion/errors';
import type { IngestionProgress, IngestionSource } from '../features/data/ingestion/pipeline';
import { getStorageClient, type StorageClient } from '../features/data/ingestion/storage-client';
import { loadDataset } from '../features/data/load-dataset';
import { uploadDatasetName } from '../features/data/ingestion/dataset-name';
import { loadSampleDescriptor } from '../features/data/sample-datasets';
import { trackBetaEvent } from '../common/telemetry/telemetry-client';
import { retiredSampleGuidance } from '../features/data/retired-sample-guidance';
import { $appState } from './app.store';
import type { DatasetMetadata, RawRecord } from '../types/dataset';
import type { SampleDatasetGuidance, SampleDatasetSummary } from '../types/sample-dataset';

/** Status of dataset resource loading. */
export type ResourceStatus = 'idle' | 'loading' | 'ready' | 'error';

/** State holding loaded dataset metadata and optional sample descriptor. */
export interface DatasetResourcesState {
	datasetId: string | null;
	status: ResourceStatus;
	metadata: DatasetMetadata | null;
	descriptor: SampleDatasetGuidance | null;
	error: string | null;
}

/** State holding paged raw rows for dataset preview. */
export interface PreviewRowsState {
	datasetId: string | null;
	startIndex: number;
	rows: RawRecord[];
	status: ResourceStatus;
	error: string | null;
}

/** State tracking an active dataset load or ingestion run. */
export interface DatasetLoadState {
	busy: boolean;
	progress: IngestionProgress | null;
	errorCode: IngestionErrorCode | null;
	/** Current load stage; uploads validate before they ingest, samples only ingest. */
	stage: DatasetLoadStage;
	/** Dataset name shown while loading (empty when idle or unknown). */
	name: string;
	/** Stage that was running when `errorCode` was set, otherwise `null`. */
	errorStage: 'validating' | 'ingesting' | null;
	/** The source of a failed load, cleared when a load starts, succeeds or is cancelled. */
	failedAttempt: 'remote-sample' | 'bundled-sample' | 'upload' | null;
}

/** Stage of an active dataset load. */
export type DatasetLoadStage = 'idle' | 'validating' | 'ingesting';

const INITIAL_RESOURCES: DatasetResourcesState = {
	datasetId: null,
	status: 'idle',
	metadata: null,
	descriptor: null,
	error: null
};

const INITIAL_PREVIEW: PreviewRowsState = {
	datasetId: null,
	startIndex: 0,
	rows: [],
	status: 'idle',
	error: null
};

const INITIAL_LOAD: DatasetLoadState = {
	busy: false,
	progress: null,
	errorCode: null,
	stage: 'idle',
	name: '',
	errorStage: null,
	failedAttempt: null
};

/**
 * Nanostore holding metadata and sample descriptor for the active dataset.
 */
export const $datasetResources = atom<DatasetResourcesState>(INITIAL_RESOURCES);

/**
 * Nanostore holding the current window of preview rows.
 */
export const $previewRows = atom<PreviewRowsState>(INITIAL_PREVIEW);

/**
 * Nanostore holding active dataset loading/ingestion progress and error state.
 */
export const $datasetLoad = atom<DatasetLoadState>(INITIAL_LOAD);

let resourceGeneration = 0;
let previewGeneration = 0;

interface CachedWindow {
	startIndex: number;
	limit: number;
	rows: RawRecord[];
}

let cachedWindowsDatasetId: string | null = null;
let cachedWindows: CachedWindow[] = [];

let inFlightPreviewRequest: Promise<void> | null = null;
let pendingPreviewRange: {
	datasetId: string;
	startIndex: number;
	limit: number;
	gen: number;
} | null = null;

let activeLoad: {
	controller: AbortController;
	project: ProjectResetCapture;
	done: Promise<boolean>;
} | null = null;
let resetInFlight = false;
let testClient: StorageClient | null = null;

/**
 * @internal Allows test suites to provide controlled storage client instances.
 */
export function setStorageClientForTesting(client: StorageClient | null): void {
	testClient = client;
}

function getEffectiveClient(): StorageClient {
	return testClient ?? getStorageClient();
}

/**
 * Loads metadata and descriptor resources for a dataset.
 * Rejects stale responses and treats missing descriptors as advisory.
 *
 * @param datasetId - ID of the dataset to load resources for.
 */
export async function loadDatasetResources(datasetId: string): Promise<void> {
	const currentGen = ++resourceGeneration;
	$datasetResources.set({
		datasetId,
		status: 'loading',
		metadata: null,
		descriptor: null,
		error: null
	});

	try {
		const client = getEffectiveClient();
		const metadata = await client.getMetadata(datasetId);

		if (currentGen !== resourceGeneration) return;

		if (!metadata) {
			$datasetResources.set({
				datasetId,
				status: 'error',
				metadata: null,
				descriptor: null,
				error: 'The dataset metadata could not be found.'
			});
			return;
		}

		// Descriptors resolve through the persisted sampleId, not dataset UUID.
		const sampleId = metadata.sampleId ?? null;

		let descriptor: SampleDatasetGuidance | null = null;
		if (sampleId) {
			descriptor = retiredSampleGuidance[sampleId] ?? null;
			if (!descriptor) {
				try {
					descriptor = await loadSampleDescriptor(sampleId);
				} catch (descError) {
					console.warn(
						'Sample descriptor could not be loaded; continuing without it.',
						descError
					);
				}
			}
		}

		if (currentGen !== resourceGeneration) return;

		$datasetResources.set({
			datasetId,
			status: 'ready',
			metadata,
			descriptor,
			error: null
		});
	} catch (error) {
		if (currentGen !== resourceGeneration) return;
		$datasetResources.set({
			datasetId,
			status: 'error',
			metadata: null,
			descriptor: null,
			error: error instanceof Error ? error.message : String(error)
		});
	}
}

/**
 * Executes a single fetch operation or returns cached rows, queueing only the latest pending range.
 */
async function fetchPreviewWindow(
	targetDatasetId: string,
	targetStartIndex: number,
	targetLimit: number,
	targetGen: number
): Promise<void> {
	try {
		const client = getEffectiveClient();
		const rows = await client.fetchRows(targetDatasetId, targetStartIndex, targetLimit);

		if (targetGen !== previewGeneration || cachedWindowsDatasetId !== targetDatasetId) {
			return;
		}

		if (cachedWindows.length >= 3) {
			cachedWindows.shift();
		}
		cachedWindows.push({ startIndex: targetStartIndex, limit: targetLimit, rows });

		$previewRows.set({
			datasetId: targetDatasetId,
			startIndex: targetStartIndex,
			rows,
			status: 'ready',
			error: null
		});
	} catch (error) {
		if (targetGen !== previewGeneration || cachedWindowsDatasetId !== targetDatasetId) {
			return;
		}
		$previewRows.set({
			datasetId: targetDatasetId,
			startIndex: targetStartIndex,
			rows: [],
			status: 'error',
			error: error instanceof Error ? error.message : String(error)
		});
	} finally {
		inFlightPreviewRequest = null;
		if (pendingPreviewRange) {
			const next = pendingPreviewRange;
			pendingPreviewRange = null;
			inFlightPreviewRequest = fetchPreviewWindow(
				next.datasetId,
				next.startIndex,
				next.limit,
				next.gen
			);
			await inFlightPreviewRequest;
		}
	}
}

/**
 * Loads a slice of raw records for dataset preview.
 * Bounds requests to 256 rows, caches up to three windows, and allows only one request in flight.
 *
 * @param datasetId - ID of the dataset to fetch rows from.
 * @param startIndex - Zero-based offset of the first row to fetch.
 * @param limit - Number of rows to fetch (capped at 256).
 */
export async function loadPreviewRows(
	datasetId: string,
	startIndex: number,
	limit: number
): Promise<void> {
	const clampedLimit = Math.max(0, Math.min(limit, 256));

	if (datasetId !== cachedWindowsDatasetId) {
		cachedWindows = [];
		cachedWindowsDatasetId = datasetId;
	}

	const hit = cachedWindows.find((w) => w.startIndex === startIndex && w.limit === clampedLimit);
	if (hit) {
		$previewRows.set({
			datasetId,
			startIndex,
			rows: hit.rows,
			status: 'ready',
			error: null
		});
		return;
	}

	const gen = ++previewGeneration;
	$previewRows.set({
		datasetId,
		startIndex,
		rows: $previewRows.get().rows,
		status: 'loading',
		error: null
	});

	if (inFlightPreviewRequest) {
		pendingPreviewRange = { datasetId, startIndex, limit: clampedLimit, gen };
		await inFlightPreviewRequest;
		return;
	}

	inFlightPreviewRequest = fetchPreviewWindow(datasetId, startIndex, clampedLimit, gen);
	await inFlightPreviewRequest;
}

/**
 * Clears loaded resources and row caches, invalidating any pending async operations.
 */
export function clearDatasetResources(): void {
	resourceGeneration++;
	previewGeneration++;
	cachedWindows = [];
	cachedWindowsDatasetId = null;
	pendingPreviewRange = null;
	$datasetResources.set(INITIAL_RESOURCES);
	$previewRows.set(INITIAL_PREVIEW);
}

$appState.listen((state, previous) => {
	if (state.lastProjectResetGeneration <= previous.lastProjectResetGeneration) return;
	const previousLoad = activeLoad;
	activeLoad = null;
	previousLoad?.controller.abort();
	$datasetLoad.set(INITIAL_LOAD);
	clearDatasetResources();
});

/** Gates local loads and waits for the entire matching ingestion hand-off before deletion. */
export const resetProject = guardWork(
	async (project: ProjectResetCapture): Promise<ProjectResetResult> => {
		if (resetInFlight || $publicationPending.get()?.kind === 'reset-project')
			return { ok: false, code: 'busy' };
		resetInFlight = true;
		try {
			return await getTrainingService().resetProject(project, async () => {
				const load = activeLoad;
				if (
					load &&
					load.project.datasetId === project.datasetId &&
					load.project.target === project.target &&
					load.project.comparisonContextEpoch === project.comparisonContextEpoch
				) {
					load.controller.abort();
					await load.done;
				}
			});
		} finally {
			resetInFlight = false;
		}
	}
);

/** Confirms removal using the captured dataset and target identity. */
export const changeDataset = guardWork(
	async (
		datasetId: string | undefined = $appState.get().dataset?.id,
		target: string | null = $appState.get().target
	): Promise<TrainingCommandResult> => {
		if ($datasetLoad.get().busy) return { ok: false, code: 'busy' };
		if (!datasetId) return { ok: false, code: 'conflict' };
		const result = await getTrainingService().discardDataset(datasetId, target);
		if (result.ok) clearDatasetResources();
		return result;
	}
);

/** Options for {@link startDatasetLoad}. */
export interface StartDatasetLoadOptions {
	/** Display name for a sample load; uploads derive theirs from the file name. */
	name?: string;
	/** Delivery type from the sample catalogue, used to explain network failures. */
	sampleOrigin?: SampleDatasetSummary['csvOrigin'];
}

/**
 * Starts a dataset load with cancellation tracking. Uploads first validate the whole file
 * (stage `validating`), then ingest it (stage `ingesting`); samples only ingest.
 *
 * @param source - Ingestion source to process.
 * @param options - Optional display name for sample loads.
 * @returns True if the load completed successfully, false otherwise.
 */
export const startDatasetLoad = guardWork(
	async (source: IngestionSource, options: StartDatasetLoadOptions = {}): Promise<boolean> => {
		if (activeLoad || resetInFlight || $publicationPending.get()?.kind === 'reset-project')
			return false;

		const controller = new AbortController();
		const previous = $appState.get();
		const project = captureProjectReset(previous);
		let resolve!: (success: boolean) => void;
		let reject!: (error: unknown) => void;
		const done = new Promise<boolean>((yes, no) => {
			resolve = yes;
			reject = no;
		});
		activeLoad = { controller, project, done };
		void runDatasetLoad(source, options, controller, {
			datasetId: project.datasetId,
			resetGeneration: previous.lastProjectResetGeneration
		}).then(resolve, reject);
		return done;
	}
);

async function runDatasetLoad(
	source: IngestionSource,
	options: StartDatasetLoadOptions,
	controller: AbortController,
	previousProject: { datasetId: string | null; resetGeneration: number }
): Promise<boolean> {
	if (controller.signal.aborted) {
		if (activeLoad?.controller === controller) activeLoad = null;
		return false;
	}
	const name =
		source.kind === 'file' ? uploadDatasetName(source.file.name) : (options.name ?? '');
	let stage: 'validating' | 'ingesting' = source.kind === 'file' ? 'validating' : 'ingesting';
	const isActive = () => activeLoad?.controller === controller;
	$datasetLoad.set({
		busy: true,
		progress: null,
		errorCode: null,
		stage,
		name,
		errorStage: null,
		failedAttempt: null
	});

	try {
		await loadDataset(source, {
			client: getEffectiveClient(),
			signal: controller.signal,
			previousProject,
			onStage: (next) => {
				stage = next;
				if (isActive()) {
					$datasetLoad.set({
						busy: true,
						progress: null,
						errorCode: null,
						stage: next,
						name,
						errorStage: null,
						failedAttempt: null
					});
				}
			},
			onProgress: (progress) => {
				if (isActive()) {
					$datasetLoad.set({
						busy: true,
						progress,
						errorCode: null,
						stage,
						name,
						errorStage: null,
						failedAttempt: null
					});
				}
			}
		});

		if (isActive()) {
			$datasetLoad.set(INITIAL_LOAD);
			activeLoad = null;
			trackBetaEvent(
				source.kind === 'sample' ? 'sample_dataset_selected' : 'custom_dataset_uploaded'
			);
		}
		return true;
	} catch (error) {
		if (isActive()) {
			activeLoad = null;
			let errorCode: IngestionErrorCode = 'UNKNOWN';
			if (error instanceof IngestionError) {
				errorCode = error.code;
			} else if (controller.signal.aborted) {
				errorCode = 'CANCELLED';
			}
			const failedAttempt =
				errorCode === 'CANCELLED'
					? null
					: source.kind === 'file'
						? 'upload'
						: options.sampleOrigin === 'remote'
							? 'remote-sample'
							: 'bundled-sample';
			$datasetLoad.set({ ...INITIAL_LOAD, errorCode, errorStage: stage, failedAttempt });
		}
		return false;
	}
}

/**
 * Cancels the currently active dataset loading process, if one is running.
 */
export function cancelDatasetLoad(): void {
	activeLoad?.controller.abort();
}
