import { RELEASE_TOKEN_PATTERN } from './manifest';
import type { ActivationReply, ReleaseReply, ReleaseRequest } from './protocol';

const WORKER_REPLY_MS = 4_000;
type ActivationOutcome = 'reload' | 'deferred' | 'failed';

/** Queries the exact worker addressed, with a bound on a missing or invalid reply. */
export function queryWorkerRelease(worker: ServiceWorker): Promise<string | null> {
	return new Promise((resolve) => {
		const channel = new MessageChannel();
		const timer = setTimeout(() => finish(null), WORKER_REPLY_MS);
		function finish(release: string | null): void {
			clearTimeout(timer);
			channel.port1.close();
			resolve(release);
		}
		channel.port1.onmessage = ({ data }: MessageEvent<Partial<ReleaseReply> | null>) => {
			const release = data?.release;
			finish(
				typeof release === 'string' && RELEASE_TOKEN_PATTERN.test(release) ? release : null
			);
		};
		try {
			worker.postMessage({ type: 'GET_RELEASE' } satisfies ReleaseRequest, [channel.port2]);
		} catch {
			channel.port2.close();
			finish(null);
		}
	});
}

/** Waits for the boot controller to complete activation before checking its release identity. */
export function waitForActivated(worker: ServiceWorker): Promise<boolean> {
	if (worker.state === 'activated') return Promise.resolve(true);
	if (worker.state === 'redundant') return Promise.resolve(false);
	return new Promise((resolve) => {
		const timer = setTimeout(() => finish(false), WORKER_REPLY_MS);
		function finish(activated: boolean): void {
			clearTimeout(timer);
			worker.removeEventListener('statechange', check);
			resolve(activated);
		}
		function check(): void {
			if (worker.state === 'activated') finish(true);
			else if (worker.state === 'redundant') finish(false);
		}
		worker.addEventListener('statechange', check);
		check();
	});
}

/** Requests activation and waits for the candidate to actually become the activated controller. */
export function requestWorkerActivation(
	workers: ServiceWorkerContainer,
	registration: ServiceWorkerRegistration,
	candidate: ServiceWorker,
	release: string,
	onSlow: () => void
): Promise<ActivationOutcome> {
	return new Promise((resolve) => {
		const channel = new MessageChannel();
		const timer = setTimeout(onSlow, WORKER_REPLY_MS);
		function finish(outcome: ActivationOutcome): void {
			clearTimeout(timer);
			channel.port1.close();
			workers.removeEventListener('controllerchange', check);
			candidate.removeEventListener('statechange', check);
			resolve(outcome);
		}
		function check(): void {
			if (candidate.state === 'activated' && workers.controller === candidate)
				finish('reload');
			else if (
				candidate.state === 'redundant' ||
				(candidate.state === 'activated' && registration.active !== candidate)
			) {
				finish('failed');
			}
		}
		channel.port1.onmessage = ({ data }: MessageEvent<Partial<ActivationReply> | null>) => {
			if (data?.result === 'deferred') finish('deferred');
		};
		workers.addEventListener('controllerchange', check);
		candidate.addEventListener('statechange', check);
		try {
			candidate.postMessage({ type: 'SKIP_WAITING', release } satisfies ReleaseRequest, [
				channel.port2
			]);
			check();
		} catch {
			channel.port2.close();
			finish('failed');
		}
	});
}
