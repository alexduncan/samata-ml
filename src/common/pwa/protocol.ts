/** Messages sent to a specific release worker with a reply port. */
export type ReleaseRequest = { type: 'GET_RELEASE' } | { type: 'SKIP_WAITING'; release: string };

/** Token returned by the worker receiving a release query. */
export type ReleaseReply = { release: string };

/** Acknowledgement from the exact waiting worker addressed by an activation request. */
export type ActivationReply = { result: 'accepted' | 'deferred' };

/** Decodes the two exact message shapes understood by the release worker. */
export function readReleaseRequest(value: unknown): ReleaseRequest | null {
	if (!value || typeof value !== 'object' || !('type' in value)) return null;
	const keys = Object.keys(value);
	if (value.type === 'GET_RELEASE' && keys.length === 1) return { type: value.type };
	if (
		value.type === 'SKIP_WAITING' &&
		keys.length === 2 &&
		'release' in value &&
		typeof value.release === 'string'
	) {
		return { type: value.type, release: value.release };
	}
	return null;
}
