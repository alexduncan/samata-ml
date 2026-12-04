/** Creates the document's transient admission gate for operations that can change saved work. */
export function createWorkAdmission() {
	let pending = 0;
	let paused: Promise<void> | undefined;
	let resume: (() => void) | undefined;
	const listeners = new Set<() => void>();

	function notify(): void {
		for (const listener of listeners) listener();
	}

	return {
		get pending() {
			return pending;
		},
		listen(listener: () => void): () => void {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		tryCloseIfIdle(): boolean {
			if (pending !== 0) return false;
			paused ??= new Promise<void>((resolve) => {
				resume = resolve;
			});
			return true;
		},
		open(): void {
			const wake = resume;
			paused = undefined;
			resume = undefined;
			wake?.();
		},
		async run<T>(operation: () => T | Promise<T>): Promise<T> {
			// Keep the open path synchronous through entry. A running operation, including
			// nested saves, prevents admission from closing until its final acknowledgement.
			while (paused) await paused;
			pending++;
			try {
				notify();
				return await operation();
			} finally {
				pending--;
				notify();
			}
		}
	};
}

/** Admission for this live document, outside the persisted state. */
export const protectedWork = createWorkAdmission();

/** Guards a command from entry through its final acknowledgement without changing its signature. */
export function guardWork<Args extends unknown[], Value>(
	operation: (...args: Args) => Promise<Value>
): (...args: Args) => Promise<Value> {
	return (...args) => protectedWork.run(() => operation(...args));
}
