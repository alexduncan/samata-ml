import { expect, test } from 'bun:test';
import {
	createPageUpdates,
	type PageUpdateEnvironment,
	type ReleaseNotice
} from '../src/common/pwa/page-updates';
import type { ActivationReply, ReleaseRequest } from '../src/common/pwa/protocol';
import { createWorkAdmission } from '../src/common/pwa/work-admission';
import { createTrainingTestLocks } from './helpers/training-locks';

const windowLock = 'samata-ml-pwa-window';
const releaseA = 'a'.repeat(64);
const releaseB = 'b'.repeat(64);
const releaseC = 'c'.repeat(64);

class FixtureWorker extends EventTarget {
	readonly messages: ReleaseRequest[] = [];
	private replyPort?: MessagePort;
	rejectActivation = false;
	failNextQuery = false;

	constructor(
		readonly token: string,
		public state: ServiceWorkerState
	) {
		super();
	}

	postMessage(message: ReleaseRequest, [reply]: MessagePort[]) {
		this.messages.push(message);
		if (!reply) throw new Error('Missing reply port');
		if (message.type === 'GET_RELEASE') {
			reply.postMessage({ release: this.failNextQuery ? null : this.token });
			this.failNextQuery = false;
			reply.close();
		} else {
			if (this.rejectActivation) throw new Error('postMessage failed');
			this.replyPort = reply;
		}
	}

	reply(result: ActivationReply['result']) {
		this.replyPort?.postMessage({ result });
		this.replyPort?.close();
		this.replyPort = undefined;
	}

	setState(state: ServiceWorkerState) {
		this.state = state;
		this.dispatchEvent(new Event('statechange'));
	}

	get activationMessages() {
		return this.messages.filter((message) => message.type === 'SKIP_WAITING');
	}
}

class FixtureRegistration extends EventTarget {
	active: FixtureWorker | null = null;
	waiting: FixtureWorker | null = null;
	installing: FixtureWorker | null = null;
	updateChecks = 0;
	rejectUpdate = false;

	async update() {
		this.updateChecks++;
		if (this.rejectUpdate) throw new Error('offline');
		return this;
	}
}

class FixtureWorkerContainer extends EventTarget {
	controller: FixtureWorker | null = null;
	readonly registration = new FixtureRegistration();
	registerCalls: [string, RegistrationOptions | undefined][] = [];
	rejectRegistration = false;

	async register(path: string, options?: RegistrationOptions) {
		this.registerCalls.push([path, options]);
		if (this.rejectRegistration) throw new Error('registration blocked');
		return this.registration;
	}

	async getRegistration() {
		if (this.rejectRegistration) throw new Error('registration unavailable');
		return this.registration;
	}

	control(worker: FixtureWorker) {
		this.controller = worker;
		this.dispatchEvent(new Event('controllerchange'));
	}
}

function fixture(options: Partial<PageUpdateEnvironment> = {}) {
	const scope = new FixtureWorkerContainer();
	const locks = createTrainingTestLocks();
	const gate = createWorkAdmission();
	const storage = new Map<string, string>();
	const active = new FixtureWorker(releaseA, 'activated');
	scope.registration.active = active;
	scope.controller = active;
	const notices: [ReleaseNotice, boolean][] = [['hidden', false]];
	let reloads = 0;
	let critical = false;
	let drain: () => Promise<boolean> = async () => true;
	const props = {
		workers: scope as unknown as ServiceWorkerContainer,
		locks,
		documentRelease: releaseA,
		session: {
			getItem: (key: string) => storage.get(key) ?? null,
			setItem: (key: string, value: string) => storage.set(key, value)
		},
		admission: gate,
		connected: () => true,
		critical: () => critical,
		drain: () => drain(),
		reload: () => reloads++,
		changed: (notice: ReleaseNotice, fence: boolean) => notices.push([notice, fence]),
		...options
	};
	const updater = createPageUpdates(props);
	return {
		active,
		gate,
		locks,
		scope,
		props,
		updater,
		notices,
		notice: () => notices.at(-1),
		reloads: () => reloads,
		async start() {
			expect(await updater.verifyBoot()).toBe(true);
			await updater.register();
		},
		setBusy(busy: boolean) {
			critical = busy;
			updater.publish();
		},
		setDrain(next: typeof drain) {
			drain = next;
		},
		install(token = releaseB) {
			const worker = new FixtureWorker(token, 'installing');
			scope.registration.installing = worker;
			scope.registration.dispatchEvent(new Event('updatefound'));
			return worker;
		},
		waiting(worker = new FixtureWorker(releaseB, 'installing')) {
			scope.registration.installing = null;
			scope.registration.waiting = worker;
			worker.setState('installed');
			return worker;
		}
	};
}

async function until(check: () => unknown, timeout = 1000): Promise<void> {
	const deadline = Date.now() + timeout;
	while (!check()) {
		if (Date.now() >= deadline) throw new Error('Timed out waiting for the release transition');
		await Bun.sleep(5);
	}
}

test('PWA-UPDATE-1: the first activation stays quiet, and a later ready release waits for local work', async () => {
	const tab = fixture();
	tab.scope.controller = null;
	tab.scope.registration.active = null;
	const first = tab.install(releaseA);
	await tab.start();
	expect(tab.scope.registerCalls).toEqual([['/sw.js', { scope: '/', updateViaCache: 'none' }]]);
	expect(await tab.locks.query()).toMatchObject({ held: [{ name: windowLock, mode: 'shared' }] });
	tab.scope.registration.installing = null;
	tab.scope.registration.active = first;
	first.setState('activated');
	await until(() => first.messages.length > 0);
	expect(tab.notices).toEqual([['hidden', false]]);
	expect(tab.scope.controller).toBeNull();

	tab.scope.control(first);
	tab.setBusy(true);
	const next = tab.waiting(tab.install());
	await until(() => tab.notice()?.[0] === 'busy');
	await tab.updater.apply();
	expect(next.activationMessages).toEqual([]);
	tab.setBusy(false);
	expect(tab.notice()).toEqual(['available', false]);
});

test('PWA-UPDATE-1: an uncontrolled page reloads only when its verified successor is fully active', async () => {
	const tab = fixture();
	tab.scope.controller = null;
	await tab.start();
	const next = tab.install();
	tab.waiting(next);
	await until(() => tab.notice()?.[0] === 'close-windows');
	await tab.updater.apply();
	expect(next.activationMessages).toEqual([]);

	tab.scope.registration.waiting = null;
	tab.scope.registration.active = next;
	next.setState('activating');
	await tab.updater.apply();
	expect(tab.reloads()).toBe(0);
	next.setState('activated');
	await until(() => tab.notice()?.[0] === 'available');
	const drain = Promise.withResolvers<boolean>();
	tab.setDrain(() => drain.promise);
	const applying = tab.updater.apply();
	expect(tab.reloads()).toBe(0);
	drain.resolve(true);
	await applying;
	expect(tab.reloads()).toBe(1);
	expect(tab.scope.controller).toBeNull();
	expect(next.activationMessages).toEqual([]);
});

test('PWA-UPDATE-1: unavailable coordination uses close/reopen guidance, and rejected registration preserves legacy recovery', async () => {
	const unsupported = fixture({ locks: undefined });
	const next = unsupported.waiting();
	await unsupported.start();
	await until(() => unsupported.notice()?.[0] === 'close-windows');
	await unsupported.updater.apply();
	expect(next.activationMessages).toEqual([]);

	const rejected = fixture();
	rejected.scope.controller = null;
	rejected.scope.rejectRegistration = true;
	await rejected.start();
	rejected.updater.reportStale();
	expect(rejected.notice()).toEqual(['legacy', false]);
});

test('PWA-UPDATE-2: a second window blocks exclusivity and the original window regains interaction', async () => {
	const tab = fixture();
	await tab.start();
	const next = tab.waiting(tab.install());
	await until(() => tab.notice()?.[0] === 'available');
	const peer = Promise.withResolvers<void>();
	const peerHeld = tab.locks.request(windowLock, { mode: 'shared' }, () => peer.promise);
	tab.setDrain(async () => {
		throw new Error('The competing window should stop hand-off before the drain');
	});
	await tab.updater.apply();
	expect(tab.notice()).toEqual(['other-windows', false]);
	expect(next.activationMessages).toEqual([]);
	expect((await tab.locks.query()).held).toHaveLength(2);
	peer.resolve();
	await peerHeld;
});

test('PWA-UPDATE-2: an ordinary save failure or new protected work during the drain cancels the attempt', async () => {
	const tab = fixture();
	await tab.start();
	const next = tab.waiting(tab.install());
	await until(() => tab.notice()?.[0] === 'available');
	tab.setDrain(async () => false);
	await tab.updater.apply();
	expect(tab.notice()).toEqual(['available', false]);
	expect(next.activationMessages).toEqual([]);

	const drain = Promise.withResolvers<boolean>();
	const work = Promise.withResolvers<void>();
	tab.setDrain(() => drain.promise);
	const applying = tab.updater.apply();
	await until(() => tab.notice()?.[0] === 'applying');
	const protectedOperation = tab.gate.run(() => work.promise);
	drain.resolve(true);
	await applying;
	expect(next.activationMessages).toEqual([]);
	expect(tab.notice()).toEqual(['busy', false]);
	work.resolve();
	await protectedOperation;
	tab.updater.publish();
	expect(tab.notice()).toEqual(['available', false]);
});

test('PWA-UPDATE-2: a closed gate defers mutation and explicit deferral reopens only with a shared lease', async () => {
	const tab = fixture();
	await tab.start();
	const next = tab.waiting(tab.install());
	await until(() => tab.notice()?.[0] === 'available');
	const applying = tab.updater.apply();
	await until(() => next.activationMessages.length === 1);
	expect(next.activationMessages).toEqual([{ type: 'SKIP_WAITING', release: releaseB }]);
	let entered = false;
	const background = tab.gate.run(async () => {
		entered = true;
		expect((await tab.locks.query()).held).toEqual([
			{ name: windowLock, mode: 'shared', clientId: 'fixture' }
		]);
	});
	expect(entered).toBe(false);
	next.reply('deferred');
	await applying;
	await background;
	expect(entered).toBe(true);
	expect(tab.notice()).toEqual(['other-windows', false]);
	expect(tab.reloads()).toBe(0);
});

test.each(['failed message', 'redundant', 'failed exclusive acquisition'] as const)(
	'PWA-UPDATE-2: %s restores interaction without navigating',
	async (failure) => {
		const locks = createTrainingTestLocks();
		const failing = new Proxy(locks, {
			get(target, property, receiver) {
				if (property !== 'request') return Reflect.get(target, property, receiver);
				return (
					name: string,
					options: LockOptions,
					callback: LockGrantedCallback<unknown>
				) =>
					options.mode === 'exclusive' && failure === 'failed exclusive acquisition'
						? Promise.reject(new Error('lock denied'))
						: target.request(name, options, callback);
			}
		});
		const tab = fixture({ locks: failing });
		await tab.start();
		const next = tab.waiting(tab.install());
		next.rejectActivation = failure === 'failed message';
		await until(() => tab.notice()?.[0] === 'available');
		const applying = tab.updater.apply();
		if (failure === 'redundant') {
			await until(() => next.activationMessages.length === 1);
			tab.scope.registration.waiting = null;
			next.setState('redundant');
			next.reply('accepted');
		}
		await applying;
		expect(tab.notice()?.[1]).toBe(false);
		expect(tab.notice()?.[0]).toBe(failure === 'redundant' ? 'hidden' : 'available');
		expect(tab.reloads()).toBe(0);
		expect((await locks.query()).held).toEqual([
			{ name: windowLock, mode: 'shared', clientId: 'fixture' }
		]);
	}
);

test('PWA-UPDATE-2: late acknowledgement cannot reload before activation or reload twice', async () => {
	const tab = fixture();
	await tab.start();
	const next = tab.waiting(tab.install());
	await until(() => tab.notice()?.[0] === 'available');
	void tab.updater.apply();
	await until(() => next.activationMessages.length === 1);
	tab.scope.registration.waiting = null;
	tab.scope.registration.active = next;
	next.setState('activating');
	tab.scope.control(next);
	await until(() => tab.notice()?.[0] === 'applying-slowly', 5500);
	expect(tab.reloads()).toBe(0);
	expect((await tab.locks.query()).held).toEqual([
		{ name: windowLock, mode: 'exclusive', clientId: 'fixture' }
	]);
	next.setState('activated');
	await until(() => tab.reloads() === 1);
	next.reply('accepted');
	tab.scope.control(next);
	await tab.updater.apply();
	expect(tab.reloads()).toBe(1);
	expect((await tab.locks.query()).held?.[0]?.mode).toBe('exclusive');
}, 7000);

test('PWA-UPDATE-2: a new window waits for the lease and a mismatched shell reloads only once per release pair', async () => {
	const tab = fixture();
	const exclusive = Promise.withResolvers<void>();
	const priorWindow = tab.locks.request(
		windowLock,
		{ mode: 'exclusive' },
		() => exclusive.promise
	);
	const successor = new FixtureWorker(releaseB, 'activating');
	tab.scope.controller = successor;
	const boot = tab.updater.verifyBoot();
	let admitted = false;
	void boot.then(() => {
		admitted = true;
	});
	expect(admitted).toBe(false);
	expect(successor.messages).toEqual([]);
	exclusive.resolve();
	await priorWindow;
	expect(successor.messages).toEqual([]);
	successor.setState('activated');
	expect(await boot).toBe(false);
	expect(tab.reloads()).toBe(1);

	const retry = fixture({ session: tab.props.session });
	retry.scope.controller = successor;
	expect(await retry.updater.verifyBoot()).toBe(false);
	expect(retry.notice()).toEqual(['recovery', true]);
	expect(retry.reloads()).toBe(0);
});

test('PWA-UPDATE-2: a restored cached document revalidates the controller before resuming protected work', async () => {
	const tab = fixture();
	await tab.start();
	tab.updater.suspend();
	let entered = false;
	void tab.gate.run(() => {
		entered = true;
	});
	tab.scope.control(new FixtureWorker(releaseB, 'activated'));
	await tab.updater.resume();
	expect(entered).toBe(false);
	expect(tab.reloads()).toBe(1);
});

test('PWA-UPDATE-2: a temporarily unavailable controller reply is retried before showing recovery', async () => {
	const tab = fixture();
	tab.active.failNextQuery = true;
	expect(await tab.updater.verifyBoot()).toBe(true);
	expect(tab.active.messages).toEqual([{ type: 'GET_RELEASE' }, { type: 'GET_RELEASE' }]);
	expect(tab.notices).toEqual([['hidden', false]]);
	expect(tab.reloads()).toBe(0);
});

test('PWA-UPDATE-3: a controlled stale signal checks for updates without reloading the same release', async () => {
	const tab = fixture();
	await tab.start();
	tab.scope.registration.rejectUpdate = true;
	tab.updater.reportStale();
	await tab.updater.check();
	expect(tab.scope.registration.updateChecks).toBe(1);
	expect(tab.notice()).toEqual(['preparing', false]);
	await tab.updater.apply();
	expect(tab.reloads()).toBe(0);
	const next = tab.waiting(tab.install(releaseC));
	await until(() => tab.notice()?.[0] === 'available');
	expect(next.activationMessages).toEqual([]);
});

test('PWA-UPDATE-3: a legacy Reload defers through a failed drain and retries once safe', async () => {
	const tab = fixture({ workers: undefined });
	await tab.start();
	tab.updater.reportStale();
	tab.setBusy(true);
	await tab.updater.apply();
	expect(tab.reloads()).toBe(0);
	tab.setBusy(false);
	tab.setDrain(async () => false);
	await tab.updater.apply();
	expect(tab.notice()).toEqual(['legacy', false]);
	tab.setDrain(async () => true);
	await tab.updater.apply();
	expect(tab.reloads()).toBe(1);
});

test('PWA-UPDATE-2: nested saved work keeps the admission gate open until the outer operation completes', async () => {
	const gate = createWorkAdmission();
	const holding = Promise.withResolvers<void>();
	const seen: number[] = [];
	gate.listen(() => seen.push(gate.pending));
	const work = gate.run(async () => {
		await holding.promise;
		await gate.run(async () => true);
	});
	expect(gate.tryCloseIfIdle()).toBe(false);
	holding.resolve();
	await work;
	expect(seen).toEqual([1, 2, 1, 0]);
	expect(gate.tryCloseIfIdle()).toBe(true);
});
