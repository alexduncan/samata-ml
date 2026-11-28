import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { APP_SERVER_IDLE_TIMEOUT_SECONDS, ROOT_DIR } from '../scripts/config';

describe('app server idle timeout', () => {
	test('outlasts slow fitted-model hooks and stays within Bun limits', () => {
		// Bun's default is 10 s; a 10 s onModel hook must not outlive the connection.
		expect(APP_SERVER_IDLE_TIMEOUT_SECONDS).toBeGreaterThanOrEqual(60);
		expect(APP_SERVER_IDLE_TIMEOUT_SECONDS).toBeLessThanOrEqual(255);
	});

	test('the app server passes it to Bun.serve', () => {
		const source = readFileSync(path.join(ROOT_DIR, 'scripts/server.ts'), 'utf8');
		expect(source).toMatch(/Bun\.serve\(\{\s*idleTimeout: APP_SERVER_IDLE_TIMEOUT_SECONDS,/);
	});
});
