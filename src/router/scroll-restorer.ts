import { $scrollState, recordScroll } from '../stores/scroll.store';
import { $appState } from '../stores/app.store';
import type { ParsedRoute } from '../types/routes';
import type { ScrollSnapshot } from '../types/state';
import { getEffectiveModelNum, getEffectiveWorkflowRoute } from './router';

let liveScrollTop = 0;
let isRestoringScroll = false;
let restorerInitialized = false;
let cleanupRestorer: (() => void) | undefined;
let activeKey: string | null = null;
let savingEnabled = false;
let activeGeneration = 0;
let restoration = 0;
let programmaticOffset: { top: number; left: number } | undefined;
let skipEmptyZero = false;

/** Retires the active route's scroll key and any restore awaiting layout. */
export function disarmScrollRestoration(): void {
	restoration++;
	activeKey = null;
	savingEnabled = false;
	isRestoringScroll = false;
	programmaticOffset = undefined;
}

/**
 * Returns the canonical scroll memory key for a given parsed route.
 * Follows specification/app-state-and-navigation.md §8.2.
 *
 * @param route - Parsed route object.
 * @param dataMode - Sub-mode for /data ('select' | 'preview').
 * @returns The snapshot key string, or null for routes without scroll memory.
 */
export function getScrollKeyForRoute(
	route: ParsedRoute,
	dataMode: 'select' | 'preview' = 'select'
): string | null {
	if (route.kind === 'reserved' && route.underlayPath) route = getEffectiveWorkflowRoute(route);
	if (route.kind !== 'workflow') {
		return null;
	}

	switch (route.path) {
		case '/data':
			return dataMode === 'preview' ? 'data:preview' : 'data:select';
		case '/target':
			return 'target';
		case '/models':
			return 'models';
		case '/results':
			return 'results';
		default:
			const modelNum = getEffectiveModelNum(route);
			return modelNum === undefined ? null : `models/${modelNum}`;
	}
}

/**
 * Records the current document and optional region scroll offsets under the given route key.
 * Saving is disabled while a route scroll restoration is actively in progress (§8.4).
 *
 * @param routeKey - Snapshot key.
 * @param regions - Optional map of named inner scroller offsets.
 */
export function recordCurrentScroll(
	routeKey: string,
	regions?: Record<string, { top: number; left: number }>
): void {
	if (isRestoringScroll) {
		return;
	}
	if (activeGeneration !== $appState.get().lastProjectResetGeneration) return;

	const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
	const top =
		typeof window !== 'undefined'
			? window.scrollY || document.documentElement?.scrollTop || liveScrollTop
			: liveScrollTop;

	const left = typeof window !== 'undefined' ? window.scrollX : 0;
	if (skipEmptyZero && activeKey === routeKey && top === 0 && left === 0 && !regions) return;
	skipEmptyZero = false;

	const snapshot: ScrollSnapshot = {
		viewportWidth,
		top,
		left,
		regions,
		savedAt: Date.now()
	};

	recordScroll(routeKey, snapshot);
}

/**
 * Restores document scroll for a route key.
 *
 * Follows specification/app-state-and-navigation.md §8.4:
 * 1. Checks snapshot; if viewportWidth differs, aborts and scrolls to top.
 * 2. Awaits viewSettled promise if provided.
 * 3. Scrolls instantly via `window.scrollTo({ top, behavior: 'instant' })`.
 * 4. Aborts immediately upon user scroll input.
 *
 * @param routeKey - Snapshot key to restore.
 * @param whenSettled - Optional promise resolving when view layout height is stable.
 * @returns Promise resolving to true if restored, false if ignored, aborted, or absent.
 */
export async function restoreScroll(
	routeKey: string,
	whenSettled?: Promise<void>
): Promise<boolean> {
	const request = ++restoration;
	const generation = $appState.get().lastProjectResetGeneration;
	const current = () =>
		request === restoration && generation === $appState.get().lastProjectResetGeneration;
	activeKey = routeKey;
	activeGeneration = generation;
	savingEnabled = false;
	isRestoringScroll = false;
	programmaticOffset = undefined;

	try {
		if (typeof window === 'undefined') {
			return false;
		}

		const snapshot = $scrollState.get().snapshots[routeKey];
		skipEmptyZero = generation > 0 && !snapshot;
		const jump = (top: number, left?: number) => {
			window.scrollTo({ top, ...(left !== undefined && { left }), behavior: 'instant' });
			liveScrollTop = window.scrollY;
			if (generation > 0) programmaticOffset = { top: window.scrollY, left: window.scrollX };
		};
		if (!snapshot) {
			jump(0);
			return false;
		}

		// Viewport-width rule (§8.3): ignore snapshot if window.innerWidth differs
		if (snapshot.viewportWidth !== window.innerWidth) {
			jump(0);
			return false;
		}

		let userInterrupted = false;

		const onUserScrollInput = (event: Event) => {
			// Detect user interaction that cancels restoration
			if (event.type === 'keydown') {
				const keyEvent = event as KeyboardEvent;
				const scrollKeys = [
					'ArrowUp',
					'ArrowDown',
					'PageUp',
					'PageDown',
					'Home',
					'End',
					'Space',
					' '
				];
				if (!scrollKeys.includes(keyEvent.key)) {
					return;
				}
			}
			userInterrupted = true;
		};

		const abortEvents: (keyof WindowEventMap)[] = ['wheel', 'touchstart', 'keydown'];
		for (const evt of abortEvents) {
			window.addEventListener(evt, onUserScrollInput, { passive: true });
		}

		isRestoringScroll = true;

		try {
			if (whenSettled) {
				await whenSettled;
			}

			if (userInterrupted || !current()) {
				return false;
			}

			// Perform instant restoration
			jump(snapshot.top, snapshot.left ?? 0);
			return true;
		} finally {
			if (current()) isRestoringScroll = false;
			for (const evt of abortEvents) {
				window.removeEventListener(evt, onUserScrollInput);
			}
		}
	} finally {
		if (current()) savingEnabled = true;
	}
}

/**
 * Returns whether scroll restoration is currently active.
 */
export function getIsRestoringScroll(): boolean {
	return isRestoringScroll;
}

/**
 * Returns the currently active scroll key.
 */
export function getActiveKey(): string | null {
	return activeKey;
}

/**
 * Returns whether scroll position saving is currently enabled.
 */
export function getSavingEnabled(): boolean {
	return savingEnabled;
}

/**
 * Initialises global scroll position tracking listeners.
 */
export function initScrollRestorer(): () => void {
	if (restorerInitialized) {
		return cleanupRestorer ?? (() => {});
	}

	if (typeof window === 'undefined') {
		return () => {};
	}

	restorerInitialized = true;

	const onScroll = () => {
		liveScrollTop = window.scrollY || document.documentElement?.scrollTop || 0;
		const expected = programmaticOffset;
		programmaticOffset = undefined;
		if (expected?.top === liveScrollTop && expected.left === window.scrollX) return;
		if (activeKey !== null && savingEnabled && !isRestoringScroll) {
			recordCurrentScroll(activeKey);
		}
	};

	window.addEventListener('scroll', onScroll, { passive: true });

	cleanupRestorer = () => {
		window.removeEventListener('scroll', onScroll);
		restorerInitialized = false;
		cleanupRestorer = undefined;
	};

	return cleanupRestorer;
}

/**
 * Stops scroll tracking listeners.
 */
export function stopScrollRestorer(): void {
	if (cleanupRestorer) {
		cleanupRestorer();
	}
	restorerInitialized = false;
	liveScrollTop = 0;
	disarmScrollRestoration();
	activeGeneration = $appState.get().lastProjectResetGeneration;
	skipEmptyZero = false;
}
