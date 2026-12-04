import type { createWorkAdmission } from './work-admission';
import {
	queryWorkerRelease,
	requestWorkerActivation,
	waitForActivated
} from './worker-communication';

const WINDOW_LOCK = 'samata-ml-pwa-window';
const BOOT_RETRY_PREFIX = 'samata-ml:pwa-boot-retry:';

type Lease = { release: () => Promise<void> };
type Candidate = {
	worker: ServiceWorker;
	release: string;
	mode: 'waiting' | 'active';
};

/** States displayed in the existing application release banner. */
export type ReleaseNotice =
	| 'hidden'
	| 'available'
	| 'busy'
	| 'other-windows'
	| 'close-windows'
	| 'preparing'
	| 'applying'
	| 'applying-slowly'
	| 'recovery'
	| 'legacy';

/** Page capabilities and the local persistence/interaction boundaries for release hand-off. */
export interface PageUpdateEnvironment {
	/** Browser Service Worker support on this production document. */
	workers?: ServiceWorkerContainer;
	/** Browser lock manager, separate from the persistence worker locks. */
	locks?: LockManager;
	/** Release copied from the exact boot document. */
	documentRelease?: string;
	/** Session-scoped record of automatic recovery attempts. */
	session?: Pick<Storage, 'getItem' | 'setItem'>;
	/** Document's protected work admission gate. */
	admission: ReturnType<typeof createWorkAdmission>;
	/** Whether the shell is still attached and can apply an update. */
	connected: () => boolean;
	/** Whether a session, dataset operation or unresolved publication makes the page busy. */
	critical: () => boolean;
	/** Drains acknowledged snapshot writes from the existing persister. */
	drain: () => Promise<boolean>;
	/** Reloads the current workflow URL. */
	reload: () => void;
	/** Updates the visible notice and interaction fence. */
	changed: (notice: ReleaseNotice, fenced: boolean) => void;
}

async function acquireShared(locks: LockManager): Promise<Lease | null> {
	return new Promise<Lease | null>((resolve) => {
		let unlock: (() => void) | undefined;
		const held = new Promise<void>((end) => {
			unlock = end;
		});
		const completion = locks.request(WINDOW_LOCK, { mode: 'shared' }, (lock) => {
			if (!lock) {
				resolve(null);
				return;
			}
			resolve({
				async release() {
					unlock?.();
					await completion;
				}
			});
			return held;
		});
		void completion.catch(() => resolve(null));
	}).catch((): null => null);
}

/** Coordinates safe production boot, waiting-worker hand-off and guarded legacy reload. */
export function createPageUpdates(env: PageUpdateEnvironment) {
	const { workers, locks } = env;
	const releases = new WeakMap<ServiceWorker, string>();
	const queries = new WeakMap<ServiceWorker, Promise<void>>();
	const watched = new Set<ServiceWorker>();
	let lease: Lease | null = null;
	let registration: ServiceWorkerRegistration | undefined;
	let registering = Boolean(workers);
	let updateCheck: Promise<void> | undefined;
	let stale = false;
	let notice: ReleaseNotice = 'hidden';
	let fenced = false;
	let applying = false;
	let applyingSlowly = false;
	let otherWindows = false;
	let recovery = false;
	let navigating = false;

	function busy(): boolean {
		return env.admission.pending !== 0 || env.critical();
	}

	function candidate(): Candidate | undefined {
		if (!registration) return;
		const active = registration.active;
		if (!workers?.controller && active?.state === 'activated') {
			const release = releases.get(active);
			if (release && release !== env.documentRelease)
				return { worker: active, release, mode: 'active' };
		}
		const waiting = registration.waiting;
		if (waiting?.state === 'installed') {
			const release = releases.get(waiting);
			if (release && release !== env.documentRelease)
				return { worker: waiting, release, mode: 'waiting' };
		}
	}

	function ownsCurrentController(): boolean {
		return Boolean(workers?.controller && workers.controller === registration?.active);
	}

	function nextNotice(): ReleaseNotice {
		if (recovery) return 'recovery';
		if (applying) return applyingSlowly ? 'applying-slowly' : 'applying';
		const latest = candidate();
		if (latest) {
			if (latest.mode === 'waiting' && (!lease || !ownsCurrentController()))
				return 'close-windows';
			if (busy()) return 'busy';
			return otherWindows && latest.mode === 'waiting' ? 'other-windows' : 'available';
		}
		if (!stale) return 'hidden';
		if (registration || workers?.controller || registering) return 'preparing';
		return busy() ? 'busy' : 'legacy';
	}

	let reportedFence = false;
	function publish(): void {
		const next = nextNotice();
		if (notice === next && reportedFence === fenced) return;
		notice = next;
		reportedFence = fenced;
		env.changed(notice, fenced);
	}

	function navigate(): void {
		if (navigating) return;
		navigating = true;
		env.reload();
	}

	function tryRecoveryNavigation(release: string): void {
		if (!env.documentRelease || !env.session) return;
		const key = BOOT_RETRY_PREFIX + env.documentRelease + ':' + release;
		try {
			if (env.session.getItem(key) !== null) return;
			env.session.setItem(key, '1');
		} catch {
			return;
		}
		navigate();
	}

	async function verifyBoot(): Promise<boolean> {
		if (locks && workers && !lease) lease = await acquireShared(locks);
		let controller = workers?.controller;
		while (controller && !navigating) {
			const ready = await waitForActivated(controller);
			let release = ready ? await queryWorkerRelease(controller).catch(() => null) : null;
			// Retry an unavailable reply once while the same controller is still active.
			if (ready && !release && workers?.controller === controller) {
				release = await queryWorkerRelease(controller).catch(() => null);
			}
			if (workers?.controller !== controller) {
				controller = workers?.controller;
				continue;
			}
			if (release && release === env.documentRelease) return true;
			fenced = true;
			env.admission.tryCloseIfIdle();
			if (release) tryRecoveryNavigation(release);
			if (!navigating) {
				recovery = true;
				publish();
			}
			return false;
		}
		return !navigating;
	}

	function observeRegistration(): void {
		const current = new Set([
			registration?.installing,
			registration?.waiting,
			registration?.active,
			workers?.controller
		]);
		for (const worker of watched) {
			if (current.has(worker)) continue;
			worker.removeEventListener('statechange', observeRegistration);
			watched.delete(worker);
		}
		for (const worker of current) {
			if (!worker) continue;
			if (!watched.has(worker)) {
				watched.add(worker);
				worker.addEventListener('statechange', observeRegistration);
			}
			if (
				(worker.state === 'installed' || worker.state === 'activated') &&
				!releases.has(worker) &&
				!queries.has(worker)
			) {
				const result = queryWorkerRelease(worker)
					.then((release) => {
						if (release) releases.set(worker, release);
					})
					.catch(() => undefined)
					.finally(() => {
						queries.delete(worker);
						publish();
					});
				queries.set(worker, result);
			}
		}
		publish();
	}

	async function register(): Promise<void> {
		if (!workers) return;
		try {
			registration = await workers.register('/sw.js', { scope: '/', updateViaCache: 'none' });
		} catch {
			registration = await Promise.resolve()
				.then(() => workers.getRegistration('/'))
				.catch(() => undefined);
		} finally {
			registering = false;
		}
		workers.addEventListener('controllerchange', observeRegistration);
		registration?.addEventListener('updatefound', observeRegistration);
		observeRegistration();
		if (stale) void check();
	}

	function check(): Promise<void> {
		observeRegistration();
		if (!registration || !env.connected()) return Promise.resolve();
		if (!updateCheck) {
			const current = registration;
			updateCheck = Promise.resolve()
				.then(() => current.update())
				.catch(() => undefined)
				.then(() => observeRegistration())
				.finally(() => {
					updateCheck = undefined;
				});
		}
		return updateCheck;
	}

	async function drainAndClose(stillCurrent: () => boolean): Promise<boolean> {
		if (!(await env.drain()) || !env.connected() || !stillCurrent() || busy()) return false;
		return env.admission.tryCloseIfIdle();
	}

	async function applyWaiting(latest: Candidate): Promise<void> {
		const current = registration;
		if (!current || !workers || !locks || !lease) return;
		const previousLease = lease;
		lease = null;
		try {
			await previousLease.release();
			await locks.request(
				WINDOW_LOCK,
				{ mode: 'exclusive', ifAvailable: true },
				async (lock) => {
					if (!lock) {
						otherWindows = true;
						return;
					}
					const stillWaiting = () =>
						ownsCurrentController() &&
						current.waiting === latest.worker &&
						latest.worker.state === 'installed';
					if (!stillWaiting() || !(await drainAndClose(stillWaiting)) || !stillWaiting())
						return;
					const outcome = await requestWorkerActivation(
						workers,
						current,
						latest.worker,
						latest.release,
						() => {
							applyingSlowly = true;
							publish();
						}
					);
					if (outcome === 'reload') {
						navigate();
						// The browser releases the exclusive window lock when this document leaves.
						await new Promise<void>(() => {});
					} else if (outcome === 'deferred') {
						otherWindows = current.waiting === latest.worker;
					}
				}
			);
		} finally {
			if (!navigating && !lease) {
				lease = await acquireShared(locks);
				if (!lease) recovery = true;
			}
		}
	}

	async function apply(): Promise<void> {
		if (navigating || applying || !env.connected()) return;
		if (recovery) {
			navigate();
			return;
		}
		const initial = nextNotice();
		if (initial !== 'available' && initial !== 'other-windows' && initial !== 'legacy') return;
		const latest = candidate();
		fenced = applying = true;
		otherWindows = false;
		publish();
		try {
			if (latest?.mode === 'waiting') {
				await applyWaiting(latest);
			} else {
				const stillCurrent = () =>
					latest
						? !workers?.controller &&
							registration?.active === latest.worker &&
							latest.worker.state === 'activated'
						: !registration && !workers?.controller;
				if ((await drainAndClose(stillCurrent)) && stillCurrent()) navigate();
			}
		} catch {
			// A denied lock or failed drain leaves the current document intact.
		} finally {
			if (!navigating) {
				if (!recovery) env.admission.open();
				applying = applyingSlowly = false;
				fenced = recovery;
				observeRegistration();
			}
		}
	}

	return {
		verifyBoot,
		register,
		check,
		apply,
		publish,
		reportStale(): void {
			stale = true;
			publish();
			void check();
		},
		suspend(): void {
			if (applying || navigating) return;
			fenced = true;
			env.admission.tryCloseIfIdle();
			publish();
		},
		async resume(): Promise<void> {
			if (applying || navigating || recovery) return;
			fenced = true;
			publish();
			if (lease && env.admission.tryCloseIfIdle()) {
				await lease.release().catch(() => undefined);
				lease = null;
			}
			if (await verifyBoot()) {
				env.admission.open();
				fenced = false;
				void check();
			}
			publish();
		}
	};
}
