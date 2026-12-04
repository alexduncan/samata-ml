import { html, nothing, render } from 'lit';
import './features/models/app-model-card';
import './features/data/app-data-view';
import './features/models/app-model-builder-view';
import './features/models/app-models-view';
import './features/shell/app-content-modal';
import './features/shell/app-sidebar';
import './features/shell/app-welcome-modal';
import './features/target/app-target-view';
import './features/results/app-results-view';
import { parseRoute } from './router/route-parser';
import {
	$leaveConfirmation,
	$route,
	getEffectiveModelNum,
	getEffectiveWorkflowRoute,
	getWorkflowEntryId,
	initRouter,
	isCurrentProvisionalContext,
	provisionalRouteModel,
	retryProvisionalRoute,
	takeFocusRequest
} from './router/router';
import {
	disarmScrollRestoration,
	getScrollKeyForRoute,
	initScrollRestorer,
	restoreScroll
} from './router/scroll-restorer';
import { $appState } from './stores/app.store';
import { $datasetLoad, $datasetResources, resetProject } from './stores/dataset.store';
import { blockedReason } from './stores/predicates';
import {
	$storageSaveNotice,
	adoptStoredBetaAcceptance,
	drainOrdinaryWrites,
	initPersister,
	probeProjectReset,
	refreshTrainingSnapshot
} from './stores/persister';
import type { PersistenceFailure } from './common/storage/training-domain';
import { reconcileProtectedStartup } from './stores/reconciler';
import { observeStickyHeader } from './common/sticky-header';
import { initGlobalStyles } from './styles/global';
import { $staleAssetDetected, installStaleReleaseDetection } from './common/release/stale-release';
import { $online, observeConnectivity } from './common/pwa/connectivity';
import { RELEASE_META_NAME } from './common/pwa/manifest';
import { createPageUpdates, type ReleaseNotice } from './common/pwa/page-updates';
import { guardWork, protectedWork } from './common/pwa/work-admission';
import { onWorkerFailure } from './common/release/worker-failures';
import {
	initBetaTelemetry,
	reportBetaException,
	syncBetaRoute
} from './common/telemetry/telemetry-client';
import { i18n } from './i18n';
import { STATE_STORAGE_KEY } from './types/state';
import {
	$publicationPending,
	captureProjectReset,
	getTrainingService
} from './features/models/training/training-service';
import type { ParsedRoute } from './types/routes';
import { $trainingSession } from './stores/training.store';

let lastRestoredScrollKey: string | null = null;
let lastRestoredResetGeneration = 0;
let pendingHeadingFocus: AbortController | undefined;
type ResetFocusOrigin = { control: Element; shadowHosts: ReadonlySet<Element> };
let resetFocusOrigin: ResetFocusOrigin | undefined;
let startupRecovery: PersistenceFailure | null = null;
let liveResetRecovery: PersistenceFailure | null = null;
let retryLiveReset: (() => Promise<void>) | undefined;
let retryingStartup = false;
let retryingDatasetPublication = false;
let releaseUpdates: ReturnType<typeof createPageUpdates> | undefined;
let releaseNotice: ReleaseNotice = 'hidden';
let releaseFence = false;
const storageMessages = i18n('app-shell-storage', {
	title: 'Restore saved work',
	startup: 'Your saved work could not be restored. Retry saving.',
	compatible:
		'Reload to continue. If this problem remains, use a version of samatā.ml compatible with your saved data.',
	reload: 'Reload',
	retry: 'Retry saving',
	retrying: 'Saving…',
	bestEffort: 'Your changes could not be saved. They are available in this tab.',
	datasetPending: 'The dataset is saved, but finishing is pending. Retry saving.'
});
const releaseMessages = i18n('app-shell-release', {
	legacy: 'A newer version of samatā.ml is available. Reload to continue with your saved progress.',
	available: 'A new version of samatā.ml is ready. Reload to use it.',
	busy: 'A new version of samatā.ml is available. Finish your current work before reloading.',
	otherWindows: 'Close other samatā.ml tabs or windows, then reload here to use the new version.',
	closeWindows:
		'A new version is ready. Close all samatā.ml tabs and windows, then reopen the app.',
	preparing: 'Checking for an update. If this continues, close and reopen samatā.ml.',
	applying: 'Preparing to reload samatā.ml…',
	applyingSlowly: 'Still preparing to reload samatā.ml. Keep this window open.',
	recovery: 'This version of samatā.ml could not be opened. Reload to try again.',
	reload: 'Reload'
});
const provisionalMessages = i18n('app-shell-provisional', {
	title: 'Train New Model',
	loading: 'Opening your model…',
	retry: 'Retry saving',
	pending: 'Your model could not be opened. Retry saving to restore it.',
	unavailable: 'This model is unavailable from this entry.',
	models: 'Back to Models',
	dataset: 'Load a dataset',
	target: 'Choose a target',
	datasetRequired: 'Load a dataset before training a model.',
	targetRequired: 'Choose a target before training a model.'
});

const retryStartup = guardWork(async (container: HTMLElement): Promise<void> => {
	if (retryingStartup) return;
	retryingStartup = true;
	renderAppShell(container);
	if (liveResetRecovery) await retryLiveReset?.();
	else {
		const ack = await reconcileProtectedStartup();
		if (ack.ok) rememberResetFocus();
		startupRecovery = ack.ok ? null : ack;
	}
	retryingStartup = false;
	renderAppShell(container);
});

function focusedControl(shadowHosts?: Set<Element>): Element | undefined {
	let active = document.activeElement;
	while (active?.shadowRoot?.activeElement) {
		shadowHosts?.add(active);
		active = active.shadowRoot.activeElement;
	}
	return active && active !== document.body && active !== document.documentElement
		? active
		: undefined;
}

function rememberResetFocus(): void {
	if (resetFocusOrigin) return;
	const shadowHosts = new Set<Element>();
	const control = focusedControl(shadowHosts);
	if (control) resetFocusOrigin = { control, shadowHosts };
}

function clearResetFocus(origin: ResetFocusOrigin | undefined): void {
	if (resetFocusOrigin === origin) resetFocusOrigin = undefined;
}

type WorkflowFocusView = HTMLElementTagNameMap[
	| 'app-data-view'
	| 'app-target-view'
	| 'app-models-view'
	| 'app-model-builder-view'
	| 'app-results-view'];

declare global {
	interface Window {
		__appState?: typeof $appState;
		__datasetResources?: typeof $datasetResources;
		__resetProject?: () => ReturnType<typeof resetProject>;
	}
}

if (typeof window !== 'undefined') {
	window.__appState = $appState;
	window.__datasetResources = $datasetResources;
	if (DEBUG) window.__resetProject = () => resetProject(captureProjectReset());
}

/**
 * Returns the template for a workflow route view.
 */
function renderWorkflowView(route: ParsedRoute) {
	if (route.kind !== 'workflow') {
		return html``;
	}

	switch (route.path) {
		case '/data':
			return html` <app-data-view ?inert=${releaseFence}></app-data-view> `;
		case '/target':
			return html` <app-target-view ?inert=${releaseFence}></app-target-view> `;
		case '/models':
			return html` <app-models-view ?inert=${releaseFence}></app-models-view> `;
		case '/models/new': {
			const provisional = route.provisional;
			const departure = $leaveConfirmation.get();
			if (
				provisional?.kind === 'bound' &&
				(provisionalRouteModel(provisional.identity) ||
					(departure && departure.sourceEntryId === getWorkflowEntryId()))
			) {
				return html`
					<app-model-builder-view
						?inert=${releaseFence}
						model-num=${provisional.identity.modelNum}></app-model-builder-view>
				`;
			}
			return renderProvisionalPlaceholder(provisional);
		}
		case '/results':
			return html`<app-results-view ?inert=${releaseFence}></app-results-view>`;
		default:
			if (route.modelNum !== undefined) {
				return html`
					<app-model-builder-view
						?inert=${releaseFence}
						model-num=${route.modelNum}></app-model-builder-view>
				`;
			}
			return html``;
	}
}

/** The shell-rendered page header currently observed for its sticky block size, if any. */
let shellHeaderObservation: { header: Element; dispose: () => void } | null = null;

/**
 * Observes the light-DOM page header the shell renders itself (the unbound `/models/new`
 * placeholder and the startup-recovery page), releasing the previous observation when the
 * header element changes or disappears. Route views observe their own headers through
 * `StickyHeaderController`.
 */
function syncShellHeaderObservation(container: HTMLElement): void {
	const header = container.querySelector('#content > .page-header');
	if (header === (shellHeaderObservation?.header ?? null)) return;
	shellHeaderObservation?.dispose();
	shellHeaderObservation = header ? { header, dispose: observeStickyHeader(header) } : null;
}

/** Renders the pending, prerequisite or recovery view for the new-model entry. */
function renderProvisionalPlaceholder(
	provisional: Extract<ParsedRoute, { kind: 'workflow' }>['provisional']
) {
	const text = provisionalMessages.get();
	const blocked = blockedReason('/models/new', $appState.get());
	const loading =
		provisional?.kind === 'loading' && isCurrentProvisionalContext(provisional.context);
	const retry =
		provisional?.kind === 'pending' && isCurrentProvisionalContext(provisional.context);
	const datasetMissing = blocked === 'DATASET_REQUIRED';
	const prerequisite = !provisional && blocked;
	return html`
		<header class="page-header">
			<h1 tabindex="-1" data-provisional-entry=${getWorkflowEntryId() ?? ''}>
				${text.title}
			</h1>
		</header>
		<section class="page-body" data-testid="provisional-route" ?inert=${releaseFence}>
			${loading
				? html`<p role="status">${text.loading}</p>`
				: html`<p class="notification notification-alert" role="status">
							${prerequisite
								? datasetMissing
									? text.datasetRequired
									: text.targetRequired
								: retry
									? text.pending
									: text.unavailable}
						</p>
						${retry
							? html`<button
									type="button"
									class="btn"
									@click=${retryProvisionalRoute}>
									${text.retry}
								</button>`
							: nothing}
						${prerequisite
							? html`<a href=${datasetMissing ? '/data' : '/target'}
									>${datasetMissing ? text.dataset : text.target}</a
								>`
							: html`<a href="/models">${text.models}</a>`}`}
		</section>
	`;
}

function focusReservedPointerInvoker(event: MouseEvent): void {
	if (
		event.defaultPrevented ||
		!event.isTrusted ||
		event.detail === 0 ||
		event.button !== 0 ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey ||
		$route.get().kind !== 'workflow'
	) {
		return;
	}

	const anchor = event.composedPath().find((node) => node instanceof HTMLAnchorElement);
	const href = anchor?.getAttribute('href');
	if (
		!anchor ||
		!href ||
		href.startsWith('#') ||
		(anchor.target && anchor.target !== '_self') ||
		anchor.hasAttribute('download') ||
		anchor.origin !== window.location.origin ||
		parseRoute(anchor.pathname).kind !== 'reserved'
	) {
		return;
	}

	// Set the native dialog's focus origin before the document router opens it.
	anchor.focus({ preventScroll: true });
}

const retryDatasetPublication = guardWork(async (container: HTMLElement): Promise<void> => {
	if (retryingDatasetPublication) return;
	retryingDatasetPublication = true;
	renderAppShell(container);
	await getTrainingService().retry();
	retryingDatasetPublication = false;
	renderAppShell(container);
});

function renderReleaseNotice(reloadFocused = false) {
	const text = releaseMessages.get();
	const messages = {
		hidden: '',
		legacy: text.legacy,
		available: text.available,
		busy: text.busy,
		'other-windows': text.otherWindows,
		'close-windows': text.closeWindows,
		preparing: text.preparing,
		applying: text.applying,
		'applying-slowly': text.applyingSlowly,
		recovery: text.recovery
	};
	const pending = releaseNotice === 'applying' || releaseNotice === 'applying-slowly';
	const busy = releaseNotice === 'busy';
	const disabled = pending || busy;
	const action =
		pending ||
		(busy && reloadFocused) ||
		releaseNotice === 'legacy' ||
		releaseNotice === 'available' ||
		releaseNotice === 'other-windows' ||
		releaseNotice === 'recovery';
	const legacy = releaseNotice === 'legacy';
	return html`
		<div
			class=${releaseNotice === 'hidden' ? nothing : 'notification notification-alert'}
			role=${legacy ? 'alert' : nothing}>
			<span class="notification-text" role=${legacy ? nothing : 'status'}
				>${messages[releaseNotice]}</span
			>
			${action
				? html`<button
						id="release-reload"
						type="button"
						class="btn"
						aria-disabled=${disabled ? 'true' : nothing}
						tabindex=${busy ? -1 : nothing}
						@click=${() => {
							if (!disabled) void releaseUpdates?.apply();
						}}>
						${text.reload}
					</button>`
				: nothing}
		</div>
	`;
}

function browserCapability<T>(read: () => T): T | undefined {
	try {
		return read();
	} catch {
		return undefined;
	}
}

/**
 * Renders the application shell into the container.
 */
export function renderAppShell(container: HTMLElement): void {
	pendingHeadingFocus?.abort();
	pendingHeadingFocus = undefined;
	const currentRoute = $route.get();
	const activeWorkflowRoute = getEffectiveWorkflowRoute(currentRoute);
	const active = document.activeElement;
	const transferProvisionalFocus =
		currentRoute.kind === 'workflow' &&
		currentRoute.path === '/models/new' &&
		currentRoute.provisional?.kind === 'bound' &&
		active?.getAttribute('data-provisional-entry') === getWorkflowEntryId();
	const messages = storageMessages.get();
	const recovery = startupRecovery ?? liveResetRecovery;
	const reloadRequired = recovery?.projectReset === 'reload-required';
	const projectRecoveryPending = Boolean(
		liveResetRecovery ||
		startupRecovery?.projectReset ||
		$publicationPending.get()?.kind === 'reset-project'
	);

	const template = html`
		<app-sidebar
			?inert=${releaseFence}
			.projectRecoveryPending=${projectRecoveryPending}></app-sidebar>
		<main id="content">
			${renderReleaseNotice(active?.id === 'release-reload')}
			${recovery
				? html`
						<header class="page-header">
							<h1 tabindex="-1">${messages.title}</h1>
						</header>
						<section class="page-body" ?inert=${releaseFence}>
							<p class="notification notification-alert" role="alert">
								${reloadRequired ? messages.compatible : messages.startup}
							</p>
							<button
								class="btn btn-primary"
								type="button"
								?disabled=${retryingStartup && !reloadRequired}
								@click=${reloadRequired
									? () => window.location.reload()
									: () => void retryStartup(container)}>
								${reloadRequired
									? messages.reload
									: retryingStartup
										? messages.retrying
										: messages.retry}
							</button>
						</section>
					`
				: html`
						${$publicationPending.get()?.kind === 'replace'
							? html`<aside ?inert=${releaseFence}>
									<p class="notification notification-alert" role="alert">
										${messages.datasetPending}
									</p>
									<button
										type="button"
										class="btn"
										?disabled=${retryingDatasetPublication}
										@click=${() => void retryDatasetPublication(container)}>
										${messages.retry}
									</button>
								</aside>`
							: nothing}
						${$storageSaveNotice.get()
							? html`<p class="notification notification-alert" role="status">
									${messages.bestEffort}
								</p>`
							: nothing}
						${renderWorkflowView(activeWorkflowRoute)}
					`}
		</main>
		${startupRecovery
			? nothing
			: html`<app-welcome-modal ?inert=${releaseFence}></app-welcome-modal>`}
		<app-content-modal ?inert=${releaseFence}></app-content-modal>
	`;

	render(template, container);
	syncShellHeaderObservation(container);

	// Focus handling on user workflow navigation per §5.6
	const requestedFocus = takeFocusRequest();
	const focusOrigin = resetFocusOrigin;
	if (
		(requestedFocus || transferProvisionalFocus || focusOrigin) &&
		currentRoute.kind === 'workflow'
	) {
		const controller = new AbortController();
		pendingHeadingFocus = controller;
		const view = container.querySelector<WorkflowFocusView>(
			'#content > app-data-view, #content > app-target-view, #content > app-models-view, #content > app-model-builder-view, #content > app-results-view'
		);
		const focus = async () => {
			if (focusOrigin && !requestedFocus && !transferProvisionalFocus) {
				// Let the route and sidebar controllers observe the state change before waiting for render.
				await Promise.resolve();
				await Promise.all([
					view?.updateComplete,
					container.querySelector('app-sidebar')?.updateComplete
				]);
				if (controller.signal.aborted) return;
				const current = focusedControl();
				// Firefox can retain a shadow host as active when its focused child is removed.
				if (
					focusOrigin.control.isConnected ||
					(current && !focusOrigin.shadowHosts.has(current))
				) {
					clearResetFocus(focusOrigin);
					return;
				}
			}
			if (view) {
				await view.focusHeading(controller.signal);
				// Firefox can leave focus on the document after the first call on the replacement heading.
				if (
					focusOrigin &&
					!requestedFocus &&
					!transferProvisionalFocus &&
					!controller.signal.aborted &&
					!focusedControl()
				)
					await view.focusHeading(controller.signal);
			} else
				container.querySelector<HTMLElement>('#content > .page-header > h1')?.focus({
					preventScroll: true
				});
			// A subsequent shell render retries an aborted reset hand-off.
			const current = focusedControl();
			if (!controller.signal.aborted && current && !focusOrigin?.shadowHosts.has(current))
				clearResetFocus(focusOrigin);
		};
		void focus().finally(() => {
			if (pendingHeadingFocus === controller) pendingHeadingFocus = undefined;
		});
	} else if (currentRoute.kind !== 'workflow') {
		resetFocusOrigin = undefined;
	}

	// Trigger scroll restoration only when scroll key changes (D13)
	if (currentRoute.kind === 'workflow') {
		const state = $appState.get();
		const { lastProjectResetGeneration: generation } = state;
		if (lastRestoredResetGeneration !== generation) {
			lastRestoredResetGeneration = generation;
			lastRestoredScrollKey = null;
			disarmScrollRestoration();
		}
		if (recovery || (generation > 0 && blockedReason(currentRoute.path, state))) {
			lastRestoredScrollKey = null;
			disarmScrollRestoration();
			return;
		}
		const scrollKey = getScrollKeyForRoute(currentRoute, state.data.mode);
		if (currentRoute.path === '/models/new' && getEffectiveModelNum(currentRoute) === undefined)
			lastRestoredScrollKey = null;
		if (scrollKey && scrollKey !== lastRestoredScrollKey) {
			lastRestoredScrollKey = scrollKey;
			const viewEl = container.querySelector<
				HTMLElementTagNameMap[
					| 'app-data-view'
					| 'app-model-builder-view'
					| 'app-results-view']
			>(
				'#content > app-data-view, #content > app-model-builder-view, #content > app-results-view'
			);
			const settled = viewEl?.whenSettled();
			restoreScroll(scrollKey, settled);
		}
	}
}

function connectProjectResetMonitor(root: HTMLElement): void {
	let running: Promise<void> | undefined;
	let refreshRequested = false;
	let disconnected = false;
	function refresh(force = false): Promise<void> {
		if (disconnected) return Promise.resolve();
		if (running) {
			refreshRequested ||= force;
			return running;
		}
		running = protectedWork
			.run(async () => {
				if (disconnected || !root.isConnected) return;
				if (!force && !liveResetRecovery && !(await probeProjectReset())) return;
				if (!root.isConnected) return;
				const ack = await refreshTrainingSnapshot();
				if (!root.isConnected) return;
				if (ack.ok) {
					if (liveResetRecovery || startupRecovery?.projectReset) {
						rememberResetFocus();
						if (startupRecovery?.projectReset) startupRecovery = null;
						liveResetRecovery = null;
						renderAppShell(root);
					}
					adoptStoredBetaAcceptance();
					initBetaTelemetry(() => $appState.get().onboarding.betaTelemetryAccepted);
				} else if (ack.projectReset) {
					if (liveResetRecovery?.projectReset !== ack.projectReset) {
						rememberResetFocus();
						liveResetRecovery = ack;
						renderAppShell(root);
					}
				} else if (force && !liveResetRecovery) {
					startupRecovery = ack;
					renderAppShell(root);
				}
			})
			.catch(() => {
				// A failed probe is a wake-up hint only. A later probe may succeed.
			})
			.finally(() => {
				running = undefined;
				if (refreshRequested) {
					refreshRequested = false;
					void refresh(true);
				}
			});
		return running;
	}
	const onStorage = (event: StorageEvent) => {
		if (event.key === STATE_STORAGE_KEY || event.key === null) void refresh(true);
	};
	const whenVisible = () => {
		if (document.visibilityState === 'visible') void refresh();
	};
	const observer = new MutationObserver(() => {
		if (!root.isConnected) disconnect();
	});
	const timer = window.setInterval(() => {
		if (!root.isConnected) disconnect();
		else whenVisible();
	}, 5000);
	function disconnect(): void {
		disconnected = true;
		window.clearInterval(timer);
		window.removeEventListener('storage', onStorage);
		window.removeEventListener('focus', whenVisible);
		document.removeEventListener('visibilitychange', whenVisible);
		observer.disconnect();
		resetFocusOrigin = undefined;
		retryLiveReset = undefined;
	}
	observer.observe(document.body, { childList: true });
	window.addEventListener('storage', onStorage);
	window.addEventListener('focus', whenVisible);
	document.addEventListener('visibilitychange', whenVisible);
	retryLiveReset = () => refresh(true);
}

function initModalScrollLock(): void {
	const root = document.documentElement;
	const modals = new Set<HTMLDialogElement>();
	const lock = new CSSStyleSheet();
	const observedRoots = new WeakSet<ShadowRoot>();
	const options: MutationObserverInit = {
		subtree: true,
		childList: true,
		attributes: true,
		attributeFilter: ['open']
	};
	const observer = new MutationObserver((changes) => {
		for (const change of changes) {
			if (change.type === 'attributes') {
				const dialog = change.target;
				if (dialog instanceof HTMLDialogElement && dialog.matches(':modal')) {
					modals.add(dialog);
				}
			} else {
				for (const node of change.addedNodes) {
					if (node instanceof Element && node.isConnected) scan(node);
				}
			}
		}
		syncLock();
	});

	function scan(container: Element | ShadowRoot): void {
		// Lit creates each open shadow root when its host connects. Observe
		// that root separately because document observation stops at the host.
		const elements =
			container instanceof Element
				? [container, ...container.querySelectorAll('*')]
				: container.querySelectorAll('*');
		for (const element of elements) {
			if (element instanceof HTMLDialogElement && element.matches(':modal')) {
				modals.add(element);
			}
			const shadow = element.shadowRoot;
			if (shadow && !observedRoots.has(shadow)) {
				observedRoots.add(shadow);
				observer.observe(shadow, options);
				scan(shadow);
			}
		}
	}

	function syncLock(): void {
		for (const dialog of modals) {
			if (!dialog.isConnected || !dialog.matches(':modal')) modals.delete(dialog);
		}
		const sheets = document.adoptedStyleSheets;
		if (modals.size && !sheets.includes(lock)) {
			const reserveGutter = root.clientWidth < window.innerWidth;
			lock.replaceSync(
				`:root { overflow: hidden; ${reserveGutter ? 'scrollbar-gutter: stable;' : ''} }`
			);
			document.adoptedStyleSheets = [...sheets, lock];
		} else if (!modals.size && sheets.includes(lock)) {
			document.adoptedStyleSheets = sheets.filter((sheet) => sheet !== lock);
		}
	}

	observer.observe(root, options);
	scan(root);
	syncLock();
}

/**
 * Bootstraps the full application runtime.
 */
export async function bootstrapApp(): Promise<void> {
	const root = document.getElementById('app');
	initGlobalStyles();
	let mounted = false;
	const updater = createPageUpdates({
		workers: PWA_ENABLED ? browserCapability(() => window.navigator.serviceWorker) : undefined,
		locks: PWA_ENABLED ? browserCapability(() => window.navigator.locks) : undefined,
		documentRelease: document.querySelector<HTMLMetaElement>(
			`meta[name="${RELEASE_META_NAME}"]`
		)?.content,
		session: {
			getItem: (key) => window.sessionStorage.getItem(key),
			setItem: (key, value) => window.sessionStorage.setItem(key, value)
		},
		admission: protectedWork,
		connected: () => root?.isConnected ?? false,
		critical: () =>
			$datasetLoad.get().busy ||
			Boolean($publicationPending.get()) ||
			Boolean(liveResetRecovery || startupRecovery?.projectReset) ||
			[...$trainingSession.get().values()].some(
				({ status }) =>
					status !== 'complete' && status !== 'cancelled' && status !== 'failed'
			),
		drain: drainOrdinaryWrites,
		reload: () => window.location.reload(),
		changed: (notice, fence) => {
			releaseNotice = notice;
			releaseFence = fence;
			if (mounted && root?.isConnected) renderAppShell(root);
		}
	});
	releaseUpdates = updater;
	if (!(await updater.verifyBoot())) {
		if (root && releaseNotice === 'recovery') {
			render(html`<main id="content">${renderReleaseNotice()}</main>`, root);
		}
		return;
	}

	observeConnectivity(window);
	initModalScrollLock();

	// 1. Reconcile storage and IndexedDB
	const startup = await protectedWork.run(reconcileProtectedStartup);
	startupRecovery = startup.ok ? null : startup;

	// 2. Initialize persistence persister
	initPersister(undefined, { trainingPersistence: {} });

	// 3. Initialize scroll restorer
	initScrollRestorer();

	// 4. Initialize router
	initRouter();

	// 4b. Initialize beta telemetry and global error hooks
	initBetaTelemetry(() => $appState.get().onboarding.betaTelemetryAccepted);
	window.addEventListener('error', () => {
		reportBetaException('window-error');
	});
	window.addEventListener('unhandledrejection', () => {
		reportBetaException('unhandled-rejection');
	});
	onWorkerFailure((code) => {
		reportBetaException(code);
	});
	$route.subscribe((route) => {
		syncBetaRoute(route);
	});

	// 5. Mount root shell
	if (root) {
		mounted = true;
		root.addEventListener('click', focusReservedPointerInvoker);
		renderAppShell(root);
		// Subscribe to route changes to re-render views dynamically
		$route.subscribe(() => {
			renderAppShell(root);
		});
		$storageSaveNotice.listen(() => renderAppShell(root));
		$publicationPending.listen((pending) => {
			if (pending?.kind === 'reset-project') rememberResetFocus();
			updater.publish();
			renderAppShell(root);
		});
		$appState.listen((state, previous) => {
			if (state.lastProjectResetGeneration > previous.lastProjectResetGeneration) {
				rememberResetFocus();
				renderAppShell(root);
				return;
			}
			const route = getEffectiveWorkflowRoute($route.get());
			if (route.kind !== 'workflow' || route.path !== '/models/new' || !previous) return;
			const binding = route.provisional?.kind === 'bound' && route.provisional.identity;
			if (
				state.dataset?.id !== previous.dataset?.id ||
				state.target !== previous.target ||
				state.comparisonContextEpoch !== previous.comparisonContextEpoch ||
				(binding &&
					Boolean(provisionalRouteModel(binding, state)) !==
						Boolean(provisionalRouteModel(binding, previous)))
			)
				renderAppShell(root);
		});
		$staleAssetDetected.subscribe((stale) => {
			if (stale) updater.reportStale();
		});
		protectedWork.listen(updater.publish);
		$datasetLoad.listen(updater.publish);
		$trainingSession.listen(updater.publish);
		installStaleReleaseDetection();
		getTrainingService().observePublishedStops();
		storageMessages.listen(() => renderAppShell(root));
		releaseMessages.listen(() => renderAppShell(root));
		provisionalMessages.listen(() => renderAppShell(root));
		connectProjectResetMonitor(root);
		let prevMode = $appState.get().data.mode;
		$appState.subscribe((state) => {
			if (state.data.mode !== prevMode) {
				prevMode = state.data.mode;
				renderAppShell(root);
			}
		});
		if (PWA_ENABLED) {
			window.addEventListener(
				'pagehide',
				(event) => {
					if (event.persisted) updater.suspend();
				},
				{ capture: true }
			);
			window.addEventListener('pageshow', (event) => {
				if (event.persisted) void updater.resume();
			});
			document.addEventListener('visibilitychange', () => {
				if (document.visibilityState === 'visible') void updater.check();
			});
			$online.listen((online) => {
				if (online) void updater.check();
			});
			window.setTimeout(() => {
				void updater.register();
				void Promise.resolve()
					.then(() => window.navigator.storage?.persist?.())
					.catch(() => undefined);
			}, 0);
		}
	}
}

// Auto-bootstrap in browser environment
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
	const root = document.getElementById('app');
	if (root) {
		bootstrapApp();
	}
}
