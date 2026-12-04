import { atom } from 'nanostores';
import { headlineMetrics } from '../../../common/evaluation/headline-metrics';
import { guardWork, protectedWork } from '../../../common/pwa/work-admission';
import { reportWorkerFailure } from '../../../common/release/worker-failures';
import { trackBetaEvent } from '../../../common/telemetry/telemetry-client';
import { INGESTION_LOCK, deleteDataset, getMetadata } from '../../../common/storage/db';
import {
	protectedDomainSnapshot,
	readTrainingCheckpoint,
	type PendingTrainingDomain,
	type PersistenceFailure,
	type ProtectedDomainSnapshot,
	type TrainingDomainMutation
} from '../../../common/storage/training-domain';
import {
	$appState,
	reduceAbandonProvisional,
	reduceCreateModel,
	reduceDatasetReplacement,
	reduceTargetChange,
	reduceTrainingOutcome,
	reduceTrainingStart,
	reduceViewResults,
	reduceWizardStep,
	updateTrainingProgress,
	type TrainingOutcome,
	type WizardStepSubmission
} from '../../../stores/app.store';
import {
	checkProjectResetScroll,
	commitProtectedTrainingChange,
	flushSubmittedDraft,
	publishNewerTrainingSnapshot,
	publishRecoveredTrainingSnapshot,
	readGuardedTrainingSnapshot,
	retryTrainingPublication,
	retryProjectResetJournal,
	sameDraft,
	stageSubmittedDraft,
	withTrainingStateLock,
	TRAINING_STATE_LOCK,
	type GuardedSnapshot,
	type PersistenceAck,
	type ProtectedTrainingChange,
	type TrainingPersistenceOptions,
	type TrainingStateContext
} from '../../../stores/persister';
import { $scrollState, clearScroll } from '../../../stores/scroll.store';
import {
	appendTrainingLog,
	applyTrainingSessionUpdate,
	createTrainingSession,
	getTrainingSession,
	setTrainingSessionStatus
} from '../../../stores/training.store';
import type {
	ResultEnvelope,
	ResultEnvelopeV2,
	TrainingRunIdentity
} from '../../../types/model-result';
import type { DatasetMetadata } from '../../../types/dataset';
import {
	INITIAL_APP_STATE,
	isModelEligibleColumnType,
	provisionalModelIn,
	type DatasetSummary,
	type ModelRecord,
	type PersistedAppState,
	type ProvisionalModelContext,
	type ProvisionalModelIdentity,
	type TrainingError
} from '../../../types/state';
import { buildFeatureRows } from '../feature-eligibility';
import { isClassifierId } from '../model-catalogue';
import { MULTICLASS_STRATEGY } from '../model-presentation-policy';
import { computeTrainingSetupBounds, validateFoldCount } from '../training-setup';
import { configureClassifier } from './classifier-adapters';
import {
	createTrainingReplyGuard,
	type TrainingFailureCode,
	type TrainingStartRequest,
	type TrainingWorkerReply
} from './protocol';
import { readModelResult } from './result-repository';
import { isTrainingRunIdentity, sameTrainingRun } from './result-validation';
import { ClassificationError } from './types';

/** Failure returned by an acknowledged training-domain command. */
export type TrainingCommandFailure = {
	ok: false;
	code:
		| TrainingFailureCode
		| 'busy'
		| 'remote-training'
		| 'conflict'
		| 'saving-failed'
		| 'cancelled';
	reason?: PersistenceFailure['reason'];
	pending?: PendingTrainingDomain['kind'];
	operationId?: string;
};

/** Result of a training or protected state operation, after its storage acknowledgement. */
export type TrainingCommandResult<Value = undefined> =
	| { ok: true; value: Value }
	| TrainingCommandFailure;

/** Project identity captured when opening Delete Project. */
export type ProjectResetCapture = Readonly<{
	datasetId: string | null;
	target: string | null;
	comparisonContextEpoch: number;
}>;

/** Identifies one committed reset for exact publication or acknowledgement. */
export type ProjectResetToken = Readonly<{ operationId: string; generation: number }>;

/** Result of a project reset or exact retry after its transaction committed. */
export type ProjectResetResult =
	| { ok: true }
	| { ok: false; code: 'conflict' | 'busy' }
	| {
			ok: false;
			code: 'saving-failed';
			disposition: 'retry' | 'reload-required';
	  }
	| {
			ok: false;
			code: 'committed-pending';
			disposition: 'retry' | 'reload-required';
			token: ProjectResetToken;
	  };

/** Captures the current project's deletion scope without mutating it. */
export function captureProjectReset(state = $appState.get()): ProjectResetCapture {
	return {
		datasetId: state.dataset?.id ?? null,
		target: state.target,
		comparisonContextEpoch: state.comparisonContextEpoch
	};
}

function sameProject(left: ProjectResetCapture, right: ProjectResetCapture): boolean {
	return (
		left.datasetId === right.datasetId &&
		left.target === right.target &&
		left.comparisonContextEpoch === right.comparisonContextEpoch
	);
}

type StopPublication = {
	identity: TrainingRunIdentity;
	stoppedStatus: 'cancelled' | 'failed';
	stop: { error: TrainingError; generation: number };
};

/** An operation whose IndexedDB mutation committed and whose publication needs retry. */
export type PublicationPending = {
	operationId: string;
	kind: PendingTrainingDomain['kind'];
} & Partial<StopPublication>;

type CommittedStop = PublicationPending & StopPublication;

type CommittedWizardStep = {
	operationId: string;
	generation: number;
	context: ProvisionalModelContext;
	model: ModelRecord;
};

/** Route-independent notification for an operation whose state still needs to be published. */
export const $publicationPending = atom<PublicationPending | null>(null);

type WorkerPort = Pick<
	Worker,
	'onmessage' | 'onmessageerror' | 'onerror' | 'postMessage' | 'terminate'
>;
type WorkerTerminal = Exclude<TrainingWorkerReply, { kind: 'progress' }>;

/** Injectable browser resources for deterministic command and race tests. */
export interface TrainingServiceOptions {
	locks?: Pick<LockManager, 'request' | 'query'>;
	persistence?: TrainingPersistenceOptions;
	createWorker?: () => WorkerPort;
	isIsolated?: () => boolean;
	newId?: () => string;
	now?: () => number;
	elapsedTime?: () => number;
}

type ActiveAttempt = {
	project: ProjectResetCapture;
	request: TrainingStartRequest;
	done: Promise<TrainingCommandResult>;
	cancelled: boolean;
	saving: boolean;
	port: WorkerPort | null;
	previousErrorTimestamp?: number;
};

type StoppedRepair = {
	identity: TrainingRunIdentity;
	status: 'cancelled' | 'failed';
	outcome: Extract<TrainingOutcome, { kind: 'stopped' }>;
};

const conflict = { ok: false, reason: 'conflict' } as const;

function modelIn(
	state: ProtectedDomainSnapshot,
	identity: Pick<TrainingRunIdentity, 'datasetId' | 'target' | 'modelNum' | 'modelCreatedAt'>
): ModelRecord | undefined {
	if (state.dataset?.id !== identity.datasetId || state.target !== identity.target)
		return undefined;
	return state.models.find(
		(model) => model.num === identity.modelNum && model.createdAt === identity.modelCreatedAt
	);
}

function configuration(model: ModelRecord, rowCount: number) {
	if (
		!model.modelId ||
		!isClassifierId(model.modelId) ||
		model.hyperparameters.mode !== 'manual' ||
		!model.trainingSetup ||
		model.features.length === 0 ||
		!(['choose-model', 'select-features', 'configure-model'] as const).every((section) =>
			model.completedSteps.includes(section)
		)
	)
		return null;
	const { classifier, effectiveOptions } = configureClassifier(
		model.modelId,
		model.hyperparameters.values,
		{
			rowCount,
			classCount: 0
		}
	);
	// Keep saved result keys compatible with releases before these library-only options appeared.
	const identityOptions = Object.entries(effectiveOptions)
		.filter(
			([name]) =>
				!(classifier.algorithm === 'k-neighbors-classifier' && name === 'leafSize') &&
				!(classifier.algorithm === 'mlp-classifier' && name === 'validationFraction') &&
				!(
					classifier.algorithm === 'decision-tree-classifier' &&
					['categoricalFeatures', 'ccpAlpha', 'maxLeafNodes', 'classWeight'].includes(
						name
					)
				)
		)
		.sort(([left], [right]) => left.localeCompare(right, 'en'));
	const configurationKey = JSON.stringify([
		classifier.algorithm,
		model.features,
		identityOptions,
		model.multiclass ?? MULTICLASS_STRATEGY[classifier.algorithm],
		model.trainingSetup.type === 'one_shot'
			? [
					model.trainingSetup.type,
					model.trainingSetup.testRatio,
					model.trainingSetup.randomState
				]
			: [
					model.trainingSetup.type,
					model.trainingSetup.outerFolds,
					model.trainingSetup.randomState
				]
	]);
	return { classifier, configurationKey, setup: model.trainingSetup };
}

/** Reconstructs the exact configuration identity for an existing model. */
export function getTrainingConfigurationKey(model: ModelRecord, rowCount: number): string | null {
	try {
		return configuration(model, rowCount)?.configurationKey ?? null;
	} catch {
		return null;
	}
}

function stoppedDraft(state: ProtectedDomainSnapshot, publication: CommittedStop) {
	const model = modelIn(state, publication.identity);
	const error = model?.error;
	const original = publication.stop.error;
	if (
		state.dataset &&
		model?.status === 'draft' &&
		model.resultRevision === null &&
		error &&
		error.code === original.code &&
		error.message === original.message &&
		error.timestamp === original.timestamp &&
		error.details === original.details &&
		getTrainingConfigurationKey(model, state.dataset.rowCount) ===
			publication.identity.configurationKey
	)
		return model;
	return undefined;
}

function metadataAllows(metadata: DatasetMetadata, request: TrainingStartRequest): boolean {
	const target = metadata.columns.find((column) => column.name === request.identity.target);
	const bounds = computeTrainingSetupBounds(target ?? null);
	if (bounds.blocked) return false;
	if (
		request.setup.type === 'nested_cv' &&
		validateFoldCount(request.setup.outerFolds, bounds.maxFolds)
	) {
		return false;
	}
	const eligible = buildFeatureRows(metadata, request.identity.target, null);
	return request.features.every((name) =>
		eligible.some((column) => column.name === name && column.eligible)
	);
}

function notice(
	ack: PersistenceFailure,
	pending?: PendingTrainingDomain['kind']
): TrainingCommandFailure {
	return {
		ok: false,
		code: ack.reason === 'conflict' ? 'conflict' : 'storage-unavailable',
		reason: ack.reason,
		pending
	};
}

function stoppedOutcome(
	code: TrainingCommandFailure['code'],
	now: number
): StoppedRepair['outcome'] {
	const cancelled = code === 'cancelled';
	const message = cancelled
		? 'Training was cancelled'
		: code === 'invalid-request'
			? 'The library rejected this training setup'
			: code === 'saving-failed'
				? 'The result could not be saved'
				: 'Training could not finish';
	return {
		kind: 'stopped',
		error: {
			code: cancelled ? 'TRAINING_CANCELLED' : 'TRAINING_FAILED',
			message,
			timestamp: now,
			details: code
		}
	};
}

/** Creates the route-independent service that owns resource locks and worker settlement. */
export function createTrainingService(options: TrainingServiceOptions = {}) {
	const active = new Map<number, ActiveAttempt>();
	const stoppedRepairs = new Map<string, StoppedRepair>();
	const committedStops = new Map<string, CommittedStop>();
	const projectResetIntent = Symbol('project reset');
	const exclusiveIntents = new Set<string | symbol>();
	const abandoning = new Set<number>();
	const pendingAbandonments = new Map<string, string>();
	const wizardSubmissions = new Set<number>();
	const pendingWizardSteps = new Map<number, CommittedWizardStep>();
	let pendingDatasetCleanup: { id: string; cleanup: () => Promise<void> } | null = null;
	const newId = options.newId ?? (() => crypto.randomUUID());
	const now = options.now ?? Date.now;
	const elapsed = options.elapsedTime ?? (() => performance.now());
	const makeWorker =
		options.createWorker ?? (() => new Worker(TRAINING_WORKER_URL, { type: 'module' }));
	const isIsolated =
		options.isIsolated ?? (() => typeof window !== 'undefined' && window.crossOriginIsolated);
	const getLocks = () =>
		options.locks ?? (typeof navigator !== 'undefined' ? navigator.locks : undefined);
	const persistence: TrainingPersistenceOptions = {
		...options.persistence,
		...(options.locks &&
			!options.persistence?.withStateLock && {
				withStateLock: <T>(operation: () => Promise<T>) =>
					options.locks!.request(TRAINING_STATE_LOCK, operation)
			})
	};

	async function checkpoint(
		kind: Exclude<PendingTrainingDomain['kind'], 'reset-project'>,
		prepare: (
			current: GuardedSnapshot,
			context: TrainingStateContext
		) =>
			| { state: PersistedAppState; mutation: TrainingDomainMutation }
			| PersistenceFailure
			| null
			| Promise<
					| { state: PersistedAppState; mutation: TrainingDomainMutation }
					| PersistenceFailure
					| null
			  >,
		identity?: TrainingRunIdentity,
		stopped?: StoppedRepair
	): Promise<{
		ack: PersistenceAck;
		committed: boolean;
		operationId: string;
		committedGeneration: number | undefined;
	}> {
		const operationId = newId();
		let committedGeneration: number | undefined;
		const ack = await commitProtectedTrainingChange(
			async (
				current,
				context
			): Promise<ProtectedTrainingChange | PersistenceFailure | null> => {
				const candidate = await prepare(current, context);
				if (!candidate) return null;
				if ('ok' in candidate) return candidate;
				return {
					pending: {
						operationId,
						kind,
						domain: protectedDomainSnapshot(candidate.state)
					},
					mutation: candidate.mutation
				};
			},
			{
				...persistence,
				onCommitted: (checkpoint) => {
					committedGeneration = checkpoint.generation;
				}
			}
		);
		if (!ack.ok && committedGeneration !== undefined) {
			if (stopped) {
				const publication = {
					operationId,
					kind,
					identity: stopped.identity,
					stoppedStatus: stopped.status,
					stop: { error: stopped.outcome.error, generation: committedGeneration }
				};
				committedStops.set(stopped.identity.runId, publication);
				$publicationPending.set(publication);
			} else {
				$publicationPending.set({ operationId, kind, identity });
			}
		} else if (ack.ok && $publicationPending.get()?.operationId === operationId) {
			$publicationPending.set(null);
		}
		return {
			ack,
			committed: committedGeneration !== undefined,
			operationId,
			committedGeneration
		};
	}

	function wizardContextMatches(state: PersistedAppState, context: ProvisionalModelContext) {
		return (
			state.dataset?.id === context.datasetId &&
			state.target === context.target &&
			state.comparisonContextEpoch === context.comparisonContextEpoch
		);
	}

	function wizardModel(state: PersistedAppState, model: ModelRecord) {
		return state.models.find(
			({ num, createdAt }) => num === model.num && createdAt === model.createdAt
		);
	}

	/** Publishes the exact submitted wizard inputs and their completion in one checkpoint. */
	async function saveWizardStep(
		modelNum: number,
		submission: WizardStepSubmission
	): Promise<TrainingCommandResult> {
		const captured = $appState.get();
		const model = captured.models.find(({ num }) => num === modelNum);
		if (!model || !captured.dataset || !captured.target || model.status !== 'draft')
			return notice(conflict);
		if (submission.section === 'choose-model' && !isClassifierId(submission.modelId))
			return { ok: false, code: 'invalid-request' };
		const context = {
			datasetId: captured.dataset.id,
			target: captured.target,
			comparisonContextEpoch: captured.comparisonContextEpoch
		};
		const pending = pendingWizardSteps.get(modelNum);
		if (
			pending &&
			wizardContextMatches(captured, pending.context) &&
			wizardModel(captured, pending.model)
		)
			return { ...notice(conflict, 'recover'), operationId: pending.operationId };
		if (wizardSubmissions.has(modelNum)) return { ok: false, code: 'busy' };
		wizardSubmissions.add(modelNum);
		try {
			return await withResource(INGESTION_LOCK, 'shared', true, () =>
				withResource(`samata-ml:training:${modelNum}`, 'exclusive', true, async () => {
					let candidate: ModelRecord | undefined;
					const { ack, operationId, committedGeneration } = await checkpoint(
						'recover',
						({ state }) => {
							const visible = $appState.get();
							const edited = wizardModel(visible, model);
							if (
								!state ||
								!wizardContextMatches(visible, context) ||
								!edited ||
								edited.status !== 'draft' ||
								!sameDraft(model, edited)
							)
								return conflict;
							const staged = stageSubmittedDraft(state, captured, model);
							if (!staged.ok) return staged;
							const next = reduceWizardStep(staged.state, model, submission);
							if (!next) return conflict;
							candidate = wizardModel(next, model);
							return { state: next, mutation: { type: 'none' } };
						}
					);
					if (!ack.ok) {
						if (!candidate || committedGeneration === undefined) return notice(ack);
						pendingWizardSteps.set(modelNum, {
							operationId,
							generation: committedGeneration,
							context,
							model: candidate
						});
						return { ...notice(ack, 'recover'), operationId };
					}
					return { ok: true, value: undefined };
				})
			);
		} finally {
			wizardSubmissions.delete(modelNum);
		}
	}

	/** Replays only the identified wizard save and verifies its exact committed draft. */
	async function retryWizardStep(
		modelNum: number,
		operationId: string
	): Promise<TrainingCommandResult> {
		const pending = pendingWizardSteps.get(modelNum);
		if (!pending || pending.operationId !== operationId) return notice(conflict);
		const retried = await withResource(INGESTION_LOCK, 'shared', true, () =>
			withResource(`samata-ml:training:${modelNum}`, 'exclusive', true, async () => {
				const result = await withTrainingStateLock(
					async (context): Promise<TrainingCommandResult> => {
						const stored = await readTrainingCheckpoint(context.db);
						if (!stored.ok) return { ...notice(stored, 'recover'), operationId };
						if (
							stored.checkpoint?.generation !== pending.generation ||
							(stored.checkpoint.pending &&
								stored.checkpoint.pending.operationId !== operationId)
						) {
							pendingWizardSteps.delete(modelNum);
							return notice(conflict);
						}
						const snapshot = await readGuardedTrainingSnapshot(context);
						if (!snapshot.ok) return { ...notice(snapshot, 'recover'), operationId };
						const state = snapshot.state;
						const model = state && wizardModel(state, pending.model);
						if (
							!state ||
							snapshot.generation !== pending.generation ||
							!wizardContextMatches(state, pending.context) ||
							!model ||
							model.status !== 'draft' ||
							!sameDraft(model, pending.model)
						) {
							pendingWizardSteps.delete(modelNum);
							return notice(conflict);
						}
						publishNewerTrainingSnapshot(state);
						pendingWizardSteps.delete(modelNum);
						if ($publicationPending.get()?.operationId === operationId)
							$publicationPending.set(null);
						return { ok: true, value: undefined };
					},
					persistence
				);
				return result.ok || 'code' in result
					? result
					: { ...notice(result, 'recover'), operationId };
			})
		);
		return !retried.ok && pendingWizardSteps.get(modelNum) === pending
			? { ...retried, pending: 'recover', operationId }
			: retried;
	}

	async function withResource<Value>(
		name: string,
		mode: LockMode,
		ifAvailable: boolean,
		operation: () => Promise<TrainingCommandResult<Value>>,
		signal?: AbortSignal
	): Promise<TrainingCommandResult<Value>> {
		if (signal?.aborted) return { ok: false, code: 'cancelled' };
		const locks = getLocks();
		if (!locks) return { ok: false, code: 'storage-unavailable', reason: 'unavailable' };
		try {
			return await locks.request(
				name,
				{ mode, ifAvailable, ...(signal && { signal }) },
				async (lock) => {
					if (lock) return operation();
					const snapshot = await locks.query();
					const remote =
						name === INGESTION_LOCK &&
						snapshot.held?.some(
							(entry) => entry.name === INGESTION_LOCK && entry.mode === 'shared'
						);
					return { ok: false, code: remote ? 'remote-training' : 'busy' };
				}
			);
		} catch {
			if (signal?.aborted) return { ok: false, code: 'cancelled' };
			return { ok: false, code: 'storage-unavailable', reason: 'unavailable' };
		}
	}

	async function discardStagedDataset(id: string): Promise<void> {
		await withTrainingStateLock(async (context) => {
			const latest = await readGuardedTrainingSnapshot(context, false);
			if (
				latest.ok &&
				(latest.state || latest.generation === 0) &&
				latest.state?.dataset?.id !== id
			) {
				await deleteDataset(context.db, id);
			}
		}, persistence);
	}

	function cancel(attempt: ActiveAttempt): void {
		if (attempt.saving || attempt.cancelled) return;
		attempt.cancelled = true;
		setTrainingSessionStatus(attempt.request.identity, 'cancelling');
		attempt.port?.postMessage({ kind: 'cancel', runId: attempt.request.identity.runId });
	}

	async function cancelDataset(datasetId: string): Promise<void> {
		const attempts = [...active.values()].filter(
			(attempt) => attempt.request.identity.datasetId === datasetId
		);
		for (const attempt of attempts) cancel(attempt);
		await Promise.all(attempts.map((attempt) => attempt.done));
	}

	function runWorker(attempt: ActiveAttempt): Promise<WorkerTerminal> {
		const { identity } = attempt.request;
		return new Promise((resolve) => {
			const guard = createTrainingReplyGuard(identity);
			let done = false;
			function settle(reply: WorkerTerminal): void {
				if (done) return;
				done = true;
				guard.close();
				attempt.port?.terminate();
				attempt.port = null;
				resolve(reply);
			}
			try {
				const port = makeWorker();
				attempt.port = port;
				port.onmessage = ({ data }) => {
					const reply = guard.accept(data);
					if (!reply) {
						if (
							typeof data === 'object' &&
							data !== null &&
							'identity' in data &&
							isTrainingRunIdentity(data.identity) &&
							sameTrainingRun(data.identity, identity)
						) {
							settle({ kind: 'failed', identity, code: 'worker-protocol-error' });
						}
						return;
					}
					if (reply.kind === 'progress') {
						if (!attempt.cancelled && applyTrainingSessionUpdate(identity, reply)) {
							updateTrainingProgress(identity, reply.progress);
						}
						return;
					}
					settle(reply);
				};
				port.onerror = () => {
					reportWorkerFailure('training-worker-crashed');
					settle({ kind: 'failed', identity, code: 'worker-crashed' });
				};
				port.onmessageerror = () => {
					reportWorkerFailure('training-worker-protocol-error');
					settle({ kind: 'failed', identity, code: 'worker-protocol-error' });
				};
				port.postMessage(attempt.request);
			} catch {
				reportWorkerFailure('training-worker-startup-failed');
				settle({ kind: 'failed', identity, code: 'worker-startup-failed' });
			}
		});
	}

	function finishStoppedSession(identity: TrainingRunIdentity, status: StoppedRepair['status']) {
		const entries = appendTrainingLog(
			getTrainingSession(identity)?.logEntries ?? [],
			{ key: status },
			now()
		);
		setTrainingSessionStatus(identity, status, entries);
	}

	async function repairStopped(
		repair: StoppedRepair,
		kind: 'cancel' | 'finish' | 'recover'
	): Promise<TrainingCommandResult> {
		const { identity, status, outcome } = repair;
		const { ack, committed } = await checkpoint(
			kind,
			({ state }) => {
				const next = state && reduceTrainingOutcome(state, identity, outcome);
				return next ? { state: next, mutation: { type: 'none' } } : conflict;
			},
			identity,
			repair
		);
		// After commit the checkpoint owns replay, including when its publication fails.
		if (committed || ack.ok) stoppedRepairs.delete(identity.runId);
		else stoppedRepairs.set(identity.runId, repair);
		if (!ack.ok) {
			setTrainingSessionStatus(identity, 'stopped-pending');
			return notice(ack, committed ? kind : 'recover');
		}
		finishStoppedSession(identity, status);
		return { ok: true, value: undefined };
	}

	async function settleStopped(
		attempt: ActiveAttempt,
		code: TrainingCommandFailure['code']
	): Promise<TrainingCommandResult> {
		const status = code === 'cancelled' ? 'cancelled' : 'failed';
		// A stopped draft no longer has a run ID. Keep successive stop evidence distinct even if the clock stalls.
		const timestamp = Math.max(now(), (attempt.previousErrorTimestamp ?? -1) + 1);
		const result = await repairStopped(
			{
				identity: attempt.request.identity,
				status,
				outcome: stoppedOutcome(code, timestamp)
			},
			status === 'cancelled' ? 'cancel' : 'finish'
		);
		if (status === 'failed' && result.ok) {
			trackBetaEvent('training_failed', attempt.request.identity.runId);
		}
		return result.ok ? { ok: false, code } : result;
	}

	async function train(
		attempt: ActiveAttempt,
		captured: PersistedAppState,
		model: ModelRecord
	): Promise<TrainingCommandResult> {
		const { identity } = attempt.request;
		const startedAt = elapsed();
		let invalidRequest = false;
		const { ack, committed } = await checkpoint(
			'start',
			async ({ state }, context) => {
				if (!state || attempt.cancelled) return conflict;
				const metadata = await getMetadata(context.db, identity.datasetId);
				if (!metadata || !metadataAllows(metadata, attempt.request)) {
					invalidRequest = true;
					return conflict;
				}
				const flushed = flushSubmittedDraft(context, state, captured, model);
				if (!flushed.ok) return flushed;
				const stored = modelIn(flushed.state, identity);
				if (
					!stored ||
					configuration(stored, metadata.rowCount)?.configurationKey !==
						identity.configurationKey
				)
					return conflict;
				attempt.previousErrorTimestamp = stored.error?.timestamp;
				const next = reduceTrainingStart(flushed.state, identity);
				return next ? { state: next, mutation: { type: 'none' } } : conflict;
			},
			identity
		);
		if (!ack.ok) {
			setTrainingSessionStatus(identity, committed ? 'publication-pending' : 'failed');
			if (!committed) {
				trackBetaEvent('training_failed', identity.runId);
			}
			return invalidRequest
				? { ok: false, code: 'invalid-request' }
				: attempt.cancelled && !committed
					? { ok: false, code: 'cancelled' }
					: notice(ack, committed ? 'start' : undefined);
		}
		if (attempt.cancelled) return settleStopped(attempt, 'cancelled');
		setTrainingSessionStatus(identity, 'running');
		trackBetaEvent('training_started');
		const reply = await runWorker(attempt);
		if (attempt.cancelled || reply.kind === 'cancelled')
			return settleStopped(attempt, 'cancelled');
		if (reply.kind === 'failed') return settleStopped(attempt, reply.code);
		const expectedStrategy =
			attempt.request.setup.type === 'one_shot' ? 'one_shot' : 'cross_validation';
		if (reply.result.strategy !== expectedStrategy)
			return settleStopped(attempt, 'worker-protocol-error');

		attempt.saving = true;
		const durationMs = Math.max(0, elapsed() - startedAt);
		setTrainingSessionStatus(identity, 'saving');
		const entries = appendTrainingLog(
			appendTrainingLog(
				getTrainingSession(identity)?.logEntries ?? [],
				{ key: 'saving' },
				now()
			),
			{ key: 'completed' },
			now()
		);
		const envelope: ResultEnvelopeV2 = {
			...reply.result,
			...identity,
			schemaVersion: 2,
			algorithm: attempt.request.classifier.algorithm,
			durationMs,
			logEntries: entries,
			modelLabel: null
		};
		const finish = await checkpoint(
			'finish',
			({ state }) => {
				const stored = state && modelIn(state, identity);
				if (
					!state ||
					!stored ||
					configuration(stored, state.dataset!.rowCount)?.configurationKey !==
						identity.configurationKey
				)
					return conflict;
				const next = reduceTrainingOutcome(state, identity, {
					kind: 'success',
					durationMs,
					metrics: headlineMetrics(envelope.evaluation),
					modelLabel: envelope.modelLabel
				});
				return next
					? { state: next, mutation: { type: 'insert-result', result: envelope } }
					: conflict;
			},
			identity
		);
		if (!finish.ack.ok) {
			if (!finish.committed) return settleStopped(attempt, 'saving-failed');
			setTrainingSessionStatus(identity, 'publication-pending');
			return notice(finish.ack, 'finish');
		}
		setTrainingSessionStatus(identity, 'complete', entries);
		trackBetaEvent('training_completed');
		return { ok: true, value: undefined };
	}

	async function start(modelNum: number): Promise<TrainingCommandResult> {
		const captured = $appState.get();
		const model = captured.models.find((entry) => entry.num === modelNum);
		if (!isIsolated()) return { ok: false, code: 'environment-not-supported' };
		if (!captured.dataset || !captured.target || !model || model.status !== 'draft')
			return { ok: false, code: 'invalid-request' };
		if (
			active.has(modelNum) ||
			abandoning.has(modelNum) ||
			$publicationPending.get()?.kind === 'reset-project' ||
			exclusiveIntents.has(projectResetIntent) ||
			exclusiveIntents.has(captured.dataset.id)
		)
			return { ok: false, code: 'busy' };
		let config;
		try {
			config = configuration(model, captured.dataset.rowCount);
		} catch (error) {
			return {
				ok: false,
				code: error instanceof ClassificationError ? error.code : 'invalid-options'
			};
		}
		if (!config) return { ok: false, code: 'invalid-request' };
		const identity: TrainingRunIdentity = {
			datasetId: captured.dataset.id,
			target: captured.target,
			modelNum,
			modelCreatedAt: model.createdAt,
			configurationKey: config.configurationKey,
			runId: newId()
		};
		const attempt: ActiveAttempt = {
			project: captureProjectReset(captured),
			request: {
				kind: 'start',
				identity,
				classifier: config.classifier,
				features: [...model.features],
				setup: config.setup
			},
			done: Promise.resolve({ ok: false, code: 'cancelled' }),
			cancelled: false,
			saving: false,
			port: null
		};
		active.set(modelNum, attempt);
		createTrainingSession(identity);
		attempt.done = withResource(INGESTION_LOCK, 'shared', true, () =>
			withResource(`samata-ml:training:${modelNum}`, 'exclusive', true, () =>
				train(attempt, captured, model)
			)
		);
		try {
			const result = await attempt.done;
			if (!result.ok && getTrainingSession(identity)?.status === 'pending') {
				setTrainingSessionStatus(identity, 'failed');
				trackBetaEvent('training_failed', identity.runId);
			}
			return result;
		} finally {
			active.delete(modelNum);
		}
	}

	async function retry(expected?: TrainingRunIdentity): Promise<TrainingCommandResult> {
		const pending = $publicationPending.get();
		if (pending?.kind === 'reset-project') return notice(conflict, pending.kind);
		const identity = pending?.identity;
		const expectedStop = expected && committedStops.get(expected.runId);
		const matchingStop =
			expectedStop && expected && sameTrainingRun(expected, expectedStop.identity)
				? expectedStop
				: undefined;
		if (identity && pending?.stop) {
			const expectedRepair = expected && stoppedRepairs.get(expected.runId);
			const hasExpectedRepair =
				expected && expectedRepair && sameTrainingRun(expected, expectedRepair.identity);
			if (
				expected?.modelNum === identity.modelNum &&
				!sameTrainingRun(expected, identity) &&
				!hasExpectedRepair &&
				!matchingStop
			)
				return notice(conflict, pending.kind);
			const stopped = await recoverStoppedPublication(currentCommittedStop(pending));
			if (!stopped.ok) return stopped;
		} else if (identity && pending?.kind === 'finish') {
			const finished = await recoverCompletedResult(
				identity.modelNum,
				identity,
				pending.operationId
			);
			if (!finished.ok) return finished;
		} else {
			const ack = await retryTrainingPublication(persistence);
			if (!ack.ok) {
				const pendingStop = expected
					? stoppedRepairs.has(expected.runId)
					: stoppedRepairs.size > 0;
				return notice(ack, pending?.kind ?? (pendingStop ? 'recover' : undefined));
			}
		}
		if (identity && pending?.kind === 'start') {
			stoppedRepairs.set(identity.runId, {
				identity,
				status: 'failed',
				outcome: {
					kind: 'stopped',
					error: {
						code: 'TRAINING_INTERRUPTED_BY_RELOAD',
						message: 'Training was interrupted',
						timestamp: now()
					}
				}
			});
			setTrainingSessionStatus(identity, 'stopped-pending');
		}
		if (pending?.kind === 'replace' && pendingDatasetCleanup) {
			const cleanup = pendingDatasetCleanup;
			pendingDatasetCleanup = null;
			await withResource(INGESTION_LOCK, 'exclusive', false, async () => {
				const state = await withTrainingStateLock(readGuardedTrainingSnapshot, persistence);
				if (state.ok && !state.replayed && state.state?.dataset?.id === cleanup.id) {
					try {
						await cleanup.cleanup();
					} catch {
						/* Startup cleanup retries older data. */
					}
				}
				return { ok: true, value: undefined };
			});
		}
		if (pending && $publicationPending.get()?.operationId === pending.operationId)
			$publicationPending.set(null);

		const stop =
			matchingStop ??
			(!pending && !expected ? committedStops.values().next().value : undefined);
		if (stop && stop.operationId !== pending?.operationId) {
			const stopped = await recoverStoppedPublication(stop);
			if (!stopped.ok) return stopped;
		}

		const repairIdentity = expected ?? (pending?.kind === 'start' ? identity : undefined);
		const repair = repairIdentity
			? stoppedRepairs.get(repairIdentity.runId)
			: pending
				? undefined
				: stoppedRepairs.values().next().value;
		if (repair && (!repairIdentity || sameTrainingRun(repair.identity, repairIdentity))) {
			return withResource(INGESTION_LOCK, 'shared', true, () =>
				withResource(
					`samata-ml:training:${repair.identity.modelNum}`,
					'exclusive',
					true,
					async () =>
						stoppedRepairs.get(repair.identity.runId) === repair
							? repairStopped(repair, 'recover')
							: { ok: true, value: undefined }
				)
			);
		}
		return { ok: true, value: undefined };
	}

	function currentCommittedStop(pending = $publicationPending.get()): CommittedStop | undefined {
		const stop = pending?.identity && committedStops.get(pending.identity.runId);
		return stop?.operationId === pending?.operationId ? stop : undefined;
	}

	/** Settles an acknowledged stop, including after another tab has cleared its checkpoint. */
	function recoverStoppedPublication(
		publication = currentCommittedStop(),
		automatic = false
	): Promise<TrainingCommandResult> {
		const done = { ok: true, value: undefined } as const;
		if (!publication) return Promise.resolve(done);
		const { identity, operationId, kind, stop, stoppedStatus } = publication;
		return withResource(INGESTION_LOCK, 'shared', false, () =>
			withResource(`samata-ml:training:${identity.modelNum}`, 'shared', false, async () => {
				const recovered = await withTrainingStateLock(async (context) => {
					if (committedStops.get(identity.runId) !== publication) return done;
					const snapshot = await readGuardedTrainingSnapshot(context);
					let matches: boolean;
					if (snapshot.ok) {
						const state = snapshot.state;
						if (
							!state ||
							snapshot.generation < stop.generation ||
							$appState.get().trainingDomainGeneration > snapshot.generation
						)
							return conflict;
						const model = stoppedDraft(state, publication);
						matches = Boolean(model);
						if (!snapshot.replayed) {
							if (model) publishRecoveredTrainingSnapshot(context, state, model);
							else publishNewerTrainingSnapshot(state);
						}
					} else {
						if (!automatic) return snapshot;
						// A later denied publication can still carry a stop already visible in this tab.
						const stored = await readTrainingCheckpoint(context.db);
						const checkpoint = stored.ok && stored.checkpoint;
						const visible = $appState.get();
						if (
							!checkpoint ||
							!checkpoint.pending ||
							checkpoint.generation <= visible.trainingDomainGeneration ||
							visible.trainingDomainGeneration < stop.generation ||
							!stoppedDraft(visible, publication) ||
							!stoppedDraft(checkpoint.pending.domain, publication)
						)
							return snapshot;
						matches = true;
					}
					committedStops.delete(identity.runId);
					if (matches) finishStoppedSession(identity, stoppedStatus);
					if ($publicationPending.get()?.operationId === operationId)
						$publicationPending.set(null);
					return done;
				}, persistence);
				return recovered.ok ? recovered : notice(recovered, kind);
			})
		);
	}

	/** Settles committed stops when this tab advances through a guarded write or refresh. */
	function observePublishedStops(): () => void {
		const recovering = new Set<CommittedStop>();
		let observing = true;
		const recover = () => {
			const generation = $appState.get().trainingDomainGeneration;
			for (const publication of committedStops.values()) {
				if (recovering.has(publication) || generation < publication.stop.generation)
					continue;
				void protectedWork.run(async () => {
					if (!observing || recovering.has(publication)) return;
					recovering.add(publication);
					try {
						await recoverStoppedPublication(publication, true);
					} finally {
						recovering.delete(publication);
						if (observing && $appState.get().trainingDomainGeneration > generation)
							recover();
					}
				});
			}
		};
		const unlistenState = $appState.listen((state, previous) => {
			if (state.lastProjectResetGeneration > (previous?.lastProjectResetGeneration ?? 0))
				retireProjectOperations();
			if (state.trainingDomainGeneration !== previous?.trainingDomainGeneration) recover();
		});
		const unlistenPending = $publicationPending.listen(recover);
		recover();
		return () => {
			observing = false;
			unlistenState();
			unlistenPending();
		};
	}

	function recoverCompletedResult(
		modelNum: number,
		expected?: TrainingRunIdentity,
		finishOperationId?: string
	): Promise<TrainingCommandResult<ResultEnvelope | null>> {
		return withResource(INGESTION_LOCK, 'shared', false, () =>
			withResource(
				`samata-ml:training:${modelNum}`,
				'shared',
				false,
				async (): Promise<TrainingCommandResult<ResultEnvelope | null>> => {
					const fetched = await withTrainingStateLock(async (context) => {
						if (
							finishOperationId &&
							$publicationPending.get()?.operationId !== finishOperationId
						) {
							return { ok: true as const, value: null };
						}
						const snapshot = await readGuardedTrainingSnapshot(context);
						if (!snapshot.ok) return snapshot;
						const state = snapshot.state;
						const model = state?.models.find((entry) => entry.num === modelNum);
						const result =
							state?.dataset &&
							state.target &&
							model?.status === 'trained' &&
							model.resultRevision
								? await readModelResult(
										context.db,
										state.dataset.id,
										modelNum,
										expected
									)
								: null;
						if (
							!state?.dataset ||
							!model ||
							!result ||
							result.target !== state.target ||
							result.modelCreatedAt !== model.createdAt ||
							result.runId !== model.resultRevision ||
							result.configurationKey !==
								getTrainingConfigurationKey(model, state.dataset.rowCount)
						) {
							return finishOperationId
								? conflict
								: { ok: true as const, value: null };
						}
						const pending = $publicationPending.get();
						if (finishOperationId && pending?.operationId !== finishOperationId) {
							return { ok: true as const, value: null };
						}
						const matchingFinish =
							pending?.kind === 'finish' &&
							!pending.stop &&
							pending.identity &&
							sameTrainingRun(pending.identity, result);
						if (matchingFinish) {
							if ($appState.get().trainingDomainGeneration > snapshot.generation)
								return conflict;
							if (!snapshot.replayed)
								publishRecoveredTrainingSnapshot(context, state, model);
						}
						createTrainingSession(result);
						setTrainingSessionStatus(result, 'complete', result.logEntries);
						if (
							matchingFinish &&
							$publicationPending.get()?.operationId === pending.operationId
						) {
							$publicationPending.set(null);
						}
						return { ok: true as const, value: result };
					}, persistence);
					return fetched.ok
						? fetched
						: notice(fetched, finishOperationId ? 'finish' : undefined);
				}
			)
		);
	}

	async function loadCompletedResult(
		modelNum: number,
		expected?: TrainingRunIdentity
	): Promise<ResultEnvelope | null> {
		const outcome = await recoverCompletedResult(modelNum, expected);
		return outcome.ok ? outcome.value : null;
	}

	/** Settles the exact draft's attempt before removing the acknowledged provisional record. */
	async function abandonNewModel(
		binding: ProvisionalModelIdentity,
		retrySaving = false
	): Promise<TrainingCommandResult> {
		const { modelNum } = binding;
		const captured = $appState.get();
		if (
			captured.dataset?.id !== binding.datasetId ||
			captured.target !== binding.target ||
			captured.comparisonContextEpoch !== binding.comparisonContextEpoch
		)
			return notice(conflict);
		if (abandoning.has(modelNum)) return { ok: false, code: 'busy' };
		abandoning.add(modelNum);
		try {
			const matchingRun = (identity?: TrainingRunIdentity): identity is TrainingRunIdentity =>
				identity?.datasetId === binding.datasetId &&
				identity.target === binding.target &&
				identity.modelNum === modelNum &&
				identity.modelCreatedAt === binding.modelCreatedAt;
			const attempt = active.get(modelNum);
			const current = modelIn(captured, binding);
			if (
				attempt &&
				captured.newModelNum === modelNum &&
				current &&
				!current.provisionalCompletedRunId &&
				matchingRun(attempt.request.identity)
			) {
				cancel(attempt);
				await attempt.done;
			}
			const pending = $publicationPending.get();
			const repair = [...stoppedRepairs.values()].find(({ identity }) =>
				matchingRun(identity)
			);
			const ownedPending = matchingRun(pending?.identity) ? pending : null;
			const recoverRun = ownedPending?.identity ?? repair?.identity;
			if (recoverRun) {
				if (!retrySaving) return notice(conflict, ownedPending?.kind ?? 'recover');
				const settled = await retry(recoverRun);
				if (!settled.ok) return settled;
			}

			const key = JSON.stringify([
				binding.datasetId,
				binding.target,
				binding.comparisonContextEpoch,
				modelNum,
				binding.modelCreatedAt
			]);
			return await withResource(INGESTION_LOCK, 'shared', true, () =>
				withResource(`samata-ml:training:${modelNum}`, 'exclusive', true, async () => {
					let removed = false;
					const awaiting = pendingAbandonments.get(key);
					const { ack, committed, operationId } = await checkpoint(
						'discard',
						({ state }) => {
							if (
								!state ||
								state.dataset?.id !== binding.datasetId ||
								state.target !== binding.target ||
								state.comparisonContextEpoch !== binding.comparisonContextEpoch
							)
								return conflict;
							const model = modelIn(state, binding);
							if (model?.status === 'trained') {
								publishNewerTrainingSnapshot(state);
								return null;
							}
							if (!model && pendingAbandonments.has(key)) {
								removed = true;
								publishNewerTrainingSnapshot(state);
								return null;
							}
							const next = reduceAbandonProvisional(state, binding);
							if (!next) return conflict;
							removed = true;
							return { state: next, mutation: { type: 'none' } };
						}
					);
					if (!ack.ok) {
						if (committed) pendingAbandonments.set(key, operationId);
						return notice(ack, pendingAbandonments.has(key) ? 'discard' : undefined);
					}
					if (removed) {
						clearScroll([`models/${modelNum}`]);
						if (
							pendingAbandonments.delete(key) &&
							$publicationPending.get()?.operationId === awaiting
						)
							$publicationPending.set(null);
					}
					return { ok: true, value: undefined };
				})
			);
		} finally {
			abandoning.delete(modelNum);
		}
	}

	async function destructive(
		datasetId: string,
		capturedTarget: string | null,
		newTarget: string | null
	): Promise<TrainingCommandResult> {
		if (exclusiveIntents.has(datasetId) || exclusiveIntents.has(projectResetIntent))
			return { ok: false, code: 'busy' };
		exclusiveIntents.add(datasetId);
		try {
			await cancelDataset(datasetId);
			return await withResource(INGESTION_LOCK, 'exclusive', true, async () => {
				const { ack, committed } = await checkpoint('discard', ({ state }) => {
					if (
						!state ||
						state.dataset?.id !== datasetId ||
						state.target !== capturedTarget
					)
						return conflict;
					const next =
						newTarget === null
							? reduceDatasetReplacement(state, null)
							: reduceTargetChange(state, newTarget, true);
					return next
						? {
								state: next,
								mutation: {
									type: newTarget === null ? 'delete-dataset' : 'delete-results',
									datasetId
								}
							}
						: conflict;
				});
				if (!ack.ok) return notice(ack, committed ? 'discard' : undefined);
				// A dataset discard also drops the preview offset; a target discard keeps it.
				clearScroll(
					Object.keys($scrollState.get().snapshots).filter((key) =>
						newTarget === null ? key !== 'data:select' : !key.startsWith('data:')
					)
				);
				return { ok: true, value: undefined };
			});
		} finally {
			exclusiveIntents.delete(datasetId);
		}
	}

	function retireProjectOperations(): void {
		stoppedRepairs.clear();
		committedStops.clear();
		pendingAbandonments.clear();
		pendingWizardSteps.clear();
		pendingDatasetCleanup = null;
		// The confirmation owns its reset retry token independently of this notice.
		$publicationPending.set(null);
	}

	function resetFailure(ack: PersistenceFailure, token?: ProjectResetToken): ProjectResetResult {
		if (!token && ack.reason === 'conflict' && !ack.projectReset)
			return { ok: false, code: 'conflict' };
		const disposition =
			ack.projectReset ?? (ack.reason === 'read-only' ? 'reload-required' : 'retry');
		return token
			? { ok: false, code: 'committed-pending', disposition, token }
			: { ok: false, code: 'saving-failed', disposition };
	}

	/** Validates reset identity, then settles local attempts before acquiring exclusive storage. */
	async function resetProject(
		capture: ProjectResetCapture,
		settleLocalLoad: () => Promise<void>
	): Promise<ProjectResetResult> {
		if (exclusiveIntents.size !== 0) return { ok: false, code: 'busy' };
		exclusiveIntents.add(projectResetIntent);
		try {
			const preflight = await withTrainingStateLock(async (context) => {
				const ready = checkProjectResetScroll(context.storage);
				if (!ready.ok) return ready;
				const snapshot = await readGuardedTrainingSnapshot(context, false);
				if (!snapshot.ok) return snapshot;
				const state =
					snapshot.state ?? (snapshot.generation === 0 ? INITIAL_APP_STATE : null);
				if (!state || !sameProject(capture, captureProjectReset(state))) return conflict;
				return checkProjectResetScroll(context.storage);
			}, persistence);
			if (!preflight.ok) return resetFailure(preflight);

			const attempts = [...active.values()].filter((attempt) =>
				sameProject(capture, attempt.project)
			);
			for (const attempt of attempts) cancel(attempt);
			await Promise.all([settleLocalLoad(), ...attempts.map((attempt) => attempt.done)]);

			const locked = await withResource<ProjectResetResult>(
				INGESTION_LOCK,
				'exclusive',
				true,
				async () => {
					const operationId = newId();
					let token: ProjectResetToken | undefined;
					const ack = await commitProtectedTrainingChange(
						(snapshot, context) => {
							const state =
								snapshot.state ??
								(snapshot.generation === 0 ? INITIAL_APP_STATE : null);
							if (!state || !sameProject(capture, captureProjectReset(state)))
								return conflict;
							const ready = checkProjectResetScroll(context.storage);
							if (!ready.ok) return ready;
							return {
								pending: {
									operationId,
									kind: 'reset-project',
									domain: protectedDomainSnapshot(
										reduceDatasetReplacement(state, null)
									),
									onboarding: $appState.get().onboarding
								},
								mutation: { type: 'reset-project' }
							};
						},
						{
							...persistence,
							onCommitted: (checkpoint) => {
								token = { operationId, generation: checkpoint.generation };
							}
						}
					);
					if (ack.ok) {
						retireProjectOperations();
						return { ok: true, value: { ok: true } };
					}
					if (token) $publicationPending.set({ kind: 'reset-project', operationId });
					else if (ack.reason !== 'conflict' && !ack.projectReset) {
						const ready = await withTrainingStateLock(
							async ({ storage }) => checkProjectResetScroll(storage),
							persistence
						);
						if (!ready.ok && ready.projectReset === 'reload-required')
							return { ok: true, value: resetFailure(ready) };
					}
					return { ok: true, value: resetFailure(ack, token) };
				}
			);
			if (locked.ok) return locked.value;
			if (locked.code === 'busy' || locked.code === 'remote-training')
				return { ok: false, code: 'busy' };
			return resetFailure({ ok: false, reason: locked.reason ?? 'unavailable' });
		} catch {
			return resetFailure({ ok: false, reason: 'unavailable' });
		} finally {
			exclusiveIntents.delete(projectResetIntent);
		}
	}

	/** Retries exactly one committed project reset or checks its acknowledgement. */
	async function retryProjectResetSave(token: ProjectResetToken): Promise<ProjectResetResult> {
		const ack = await retryProjectResetJournal(
			token.operationId,
			token.generation,
			persistence
		);
		if (ack.ok || ack.reason === 'conflict') {
			if ($publicationPending.get()?.operationId === token.operationId)
				$publicationPending.set(null);
			return ack.ok ? { ok: true } : { ok: false, code: 'conflict' };
		}
		return resetFailure(ack, token);
	}

	return {
		start: guardWork(start),
		resetProject: guardWork(resetProject),
		retryProjectResetSave: guardWork(retryProjectResetSave),
		saveWizardStep: guardWork(saveWizardStep),
		retryWizardStep: guardWork(retryWizardStep),
		abandonNewModel: guardWork(abandonNewModel),
		loadCompletedResult: guardWork(loadCompletedResult),
		activeIdentity(modelNum: number): TrainingRunIdentity | undefined {
			return active.get(modelNum)?.request.identity;
		},
		cancel: guardWork(async (modelNum: number): Promise<void> => {
			const attempt = active.get(modelNum);
			if (!attempt) return;
			cancel(attempt);
			await attempt.done;
		}),
		retry: guardWork(retry),
		observePublishedStops,
		recoverStoppedPublication: guardWork(recoverStoppedPublication),
		/** Reuses or allocates the current provisional model under the protected state lock. */
		openNewModel: guardWork(
			async (
				captured: ProvisionalModelContext,
				allowAllocation = true,
				expected?: ProvisionalModelIdentity
			): Promise<
				| { ok: true; value: ProvisionalModelIdentity }
				| (TrainingCommandFailure & { candidate?: ProvisionalModelIdentity })
			> => {
				let binding: ProvisionalModelIdentity | undefined;
				const { ack, committed } = await checkpoint(
					'recover',
					async ({ state }, { db }) => {
						if (
							state?.dataset?.id !== captured.datasetId ||
							state.target !== captured.target ||
							state.comparisonContextEpoch !== captured.comparisonContextEpoch
						)
							return conflict;
						if (
							expected &&
							(expected.datasetId !== captured.datasetId ||
								expected.target !== captured.target ||
								expected.comparisonContextEpoch !== captured.comparisonContextEpoch)
						)
							return conflict;
						const metadata = await getMetadata(db, captured.datasetId);
						if (
							!metadata?.columns.some(
								(column) =>
									column.name === captured.target &&
									isModelEligibleColumnType(column.type)
							)
						)
							return conflict;
						if (expected) {
							const finished = state.models.find(
								(model) =>
									model.num === expected.modelNum &&
									model.createdAt === expected.modelCreatedAt
							);
							if (
								finished?.status === 'trained' &&
								finished.provisionalCompletedRunId &&
								finished.provisionalCompletedRunId === finished.resultRevision
							) {
								binding = expected;
								publishNewerTrainingSnapshot(state);
								return null;
							}
						}
						const existing = provisionalModelIn(state.models, state.newModelNum);
						if (existing) {
							if (
								expected &&
								(existing.num !== expected.modelNum ||
									existing.createdAt !== expected.modelCreatedAt)
							)
								return conflict;
							binding = {
								...captured,
								modelNum: existing.num,
								modelCreatedAt: existing.createdAt
							};
							publishNewerTrainingSnapshot(state);
							return null;
						}
						if (!allowAllocation || expected) return conflict;
						const modelCreatedAt = now();
						const next = reduceCreateModel(state, modelCreatedAt);
						if (!next) return conflict;
						binding = { ...captured, modelNum: state.nextModelNum, modelCreatedAt };
						return {
							state: { ...next, newModelNum: binding.modelNum },
							mutation: { type: 'none' }
						};
					}
				);
				if (!ack.ok)
					return {
						...notice(ack, committed ? 'recover' : undefined),
						candidate: committed ? binding : undefined
					};
				return binding ? { ok: true, value: binding } : notice(conflict);
			}
		),
		createModel: guardWork(async (): Promise<TrainingCommandResult<number>> => {
			const captured = $appState.get();
			let num = 0;
			const { ack, committed } = await checkpoint('recover', ({ state }) => {
				if (
					!state ||
					state.dataset?.id !== captured.dataset?.id ||
					state.target !== captured.target
				)
					return conflict;
				const next = reduceCreateModel(state, now());
				if (!next) return conflict;
				num = state.nextModelNum;
				return { state: next, mutation: { type: 'none' } };
			});
			return ack.ok
				? { ok: true, value: num }
				: notice(ack, committed ? 'recover' : undefined);
		}),
		chooseTarget: guardWork(async (column: string): Promise<TrainingCommandResult> => {
			const captured = $appState.get();
			if (captured.target === column) return { ok: true, value: undefined };
			return withResource(INGESTION_LOCK, 'exclusive', true, async () => {
				const { ack, committed } = await checkpoint('discard', ({ state }) => {
					if (
						!state ||
						state.dataset?.id !== captured.dataset?.id ||
						state.target !== captured.target
					)
						return conflict;
					const next = reduceTargetChange(state, column, false);
					return next ? { state: next, mutation: { type: 'none' } } : conflict;
				});
				return ack.ok
					? { ok: true, value: undefined }
					: notice(ack, committed ? 'discard' : undefined);
			});
		}),
		discardTarget(datasetId: string, capturedTarget: string | null, target: string) {
			return protectedWork.run(() => destructive(datasetId, capturedTarget, target));
		},
		discardDataset(datasetId: string, capturedTarget: string | null) {
			return protectedWork.run(() => destructive(datasetId, capturedTarget, null));
		},
		publishDataset: guardWork(
			async (
				dataset: DatasetSummary,
				previousDataset: string | null,
				cleanup: () => Promise<void>,
				resetGeneration = $appState.get().lastProjectResetGeneration,
				signal?: AbortSignal
			): Promise<TrainingCommandResult> => {
				let entered = false;
				const outcome = await withResource(
					INGESTION_LOCK,
					'exclusive',
					false,
					async () => {
						entered = true;
						const result = await checkpoint('replace', ({ state, generation }) => {
							const previous = state ?? (generation === 0 ? INITIAL_APP_STATE : null);
							if (!previous) return conflict;
							if (
								signal?.aborted ||
								previous.lastProjectResetGeneration !== resetGeneration ||
								(previous.dataset?.id ?? null) !== previousDataset
							)
								return conflict;
							return {
								state: reduceDatasetReplacement(previous, dataset),
								mutation: { type: 'publish-replacement', datasetId: dataset.id }
							};
						});
						if (!result.ack.ok) {
							if (result.committed)
								pendingDatasetCleanup = { id: dataset.id, cleanup };
							else await discardStagedDataset(dataset.id);
							if (signal?.aborted && !result.committed)
								return { ok: false, code: 'cancelled' };
							return notice(result.ack, result.committed ? 'replace' : undefined);
						}
						if (previousDataset !== dataset.id)
							clearScroll(
								Object.keys($scrollState.get().snapshots).filter(
									(key) => key !== 'data:select'
								)
							);
						try {
							await cleanup();
						} catch {
							/* Startup cleanup can retry orphaned dataset records. */
						}
						return { ok: true, value: undefined };
					},
					signal
				);
				if (!entered && !outcome.ok && outcome.code === 'cancelled') {
					await withResource(INGESTION_LOCK, 'exclusive', true, async () => {
						await discardStagedDataset(dataset.id);
						return { ok: true, value: undefined };
					});
				}
				return outcome;
			}
		),
		viewResults: guardWork(
			async (identity: TrainingRunIdentity): Promise<TrainingCommandResult> => {
				return withResource(INGESTION_LOCK, 'shared', true, () =>
					withResource(
						`samata-ml:training:${identity.modelNum}`,
						'shared',
						true,
						async () => {
							const { ack, committed } = await checkpoint(
								'recover',
								async ({ state }, { db }) => {
									const model = state && modelIn(state, identity);
									if (
										!state ||
										model?.resultRevision !== identity.runId ||
										model.status !== 'trained' ||
										!(await readModelResult(
											db,
											identity.datasetId,
											identity.modelNum,
											identity
										))
									)
										return conflict;
									const next = reduceViewResults(state, identity.modelNum);
									if (next === state) return null;
									return next
										? { state: next, mutation: { type: 'none' } }
										: conflict;
								}
							);
							return ack.ok
								? { ok: true, value: undefined }
								: notice(ack, committed ? 'recover' : undefined);
						}
					)
				);
			}
		)
	};
}

/** Service type used by connected views and isolated stories. */
export type TrainingService = ReturnType<typeof createTrainingService>;

const defaultService = createTrainingService();
let serviceOverride: TrainingService | undefined;

/** Returns the app service without importing an actual worker into a connected component. */
export function getTrainingService(): TrainingService {
	return serviceOverride ?? defaultService;
}

/** Provides an isolated service seam for connected story fixtures. */
export function setTrainingServiceForTesting(service?: TrainingService): void {
	serviceOverride = service;
}
