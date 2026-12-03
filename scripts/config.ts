import path from 'node:path';

/**
 * Shared project paths used by build and server scripts.
 */
export const ROOT_DIR = path.resolve(import.meta.dir, '..');
export const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
export const SRC_DIR = path.join(ROOT_DIR, 'src');
export const CSS_DIR = path.join(ROOT_DIR, 'css');
export const DEV_DIR = path.join(ROOT_DIR, 'dev');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');

/** Directory containing every normative mockup, draft and related resource. */
export const MOCKUPS_DIR = path.join(ROOT_DIR, 'specification', 'mockups');

/** Directory containing Markdown pages and datasets, rooted at this checkout. */
export const CONTENT_DIR = path.join(ROOT_DIR, 'content');

/**
 * Seconds the local app server keeps an idle connection open. Bun's default of 10 s is
 * too short: `web-ml` closes each fold's compute worker about 5 s after the fold, so a
 * slow `onModel` hook makes the next fold re-fetch its worker script over a keep-alive
 * connection Bun has just closed, and training fails with `worker-startup-failed`.
 * 255 is the largest value Bun accepts for HTTP servers.
 */
export const APP_SERVER_IDLE_TIMEOUT_SECONDS = 255;
