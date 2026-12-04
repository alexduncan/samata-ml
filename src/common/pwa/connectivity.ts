import { atom, type ReadableAtom } from 'nanostores';

const online = atom(true);

/** The browser's current connectivity hint, used for offline copy only. */
export const $online: ReadableAtom<boolean> = online;

/** Seeds the connectivity hint before the workflow renders and follows native network events. */
export function observeConnectivity(
	browser: EventTarget & { navigator: Pick<Navigator, 'onLine'> }
): () => void {
	const update = () => online.set(browser.navigator.onLine);
	update();
	browser.addEventListener('online', update);
	browser.addEventListener('offline', update);
	return () => {
		browser.removeEventListener('online', update);
		browser.removeEventListener('offline', update);
	};
}
