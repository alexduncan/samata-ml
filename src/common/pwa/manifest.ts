/** Name of the release identity meta tag in production documents. */
export const RELEASE_META_NAME = 'samata-pwa-release';

/** Format of a release's SHA-256 token. */
export const RELEASE_TOKEN_PATTERN = /^[a-f0-9]{64}$/;

/** One published build file and the exact additional request keys that resolve to it. */
export interface PrecacheEntry {
	/** Unqueried root-relative URL under which the file is downloaded and stored. */
	readonly path: string;
	/** SHA-256 integrity metadata for the exact published bytes. */
	readonly integrity: string;
	/** Versioned root-relative URLs already emitted by the app's build. */
	readonly aliases: readonly string[];
}

/** Production release data prepended to the compiled classic Service Worker. */
export interface PrecacheManifest {
	/** Digest of the production output, serving policy and compiled worker template. */
	readonly token: string;
	/** All files required offline, sorted by physical URL. */
	readonly entries: readonly PrecacheEntry[];
	/** Exact hashed entry script used by the app shell. */
	readonly shellScript: string;
	/** Exact hashed style sheet used by the app shell. */
	readonly shellStyle: string;
	/** Expected Content Security Policy on served documents and scripts. */
	readonly csp: string;
}
