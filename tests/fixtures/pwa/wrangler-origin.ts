import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { CHECKOUT_ROOT } from '../../../scripts/ports';

const loopback = '127.0.0.1';

async function unusedPort(): Promise<number> {
	const socket = createServer();
	const listening = once(socket, 'listening');
	socket.listen(0, loopback);
	await listening;
	const address = socket.address();
	await new Promise<void>((resolve, reject) => {
		socket.close((error) => (error ? reject(error) : resolve()));
	});
	if (!address || typeof address === 'string') throw new Error('Missing local Wrangler port');
	return address.port;
}

/** Starts the locked Wrangler CLI against this checkout's generated production assets. */
export async function launchWranglerOrigin() {
	const port = await unusedPort();
	const output = await mkdtemp(path.join(tmpdir(), 'samata-pwa-wrangler-'));
	const cli = path.join(CHECKOUT_ROOT, 'node_modules/wrangler/bin/wrangler.js');
	const child = spawn(
		process.execPath,
		[
			cli,
			'dev',
			'--config',
			path.join(CHECKOUT_ROOT, 'wrangler.jsonc'),
			'--ip',
			loopback,
			'--port',
			String(port),
			'--inspector-port',
			'0',
			'--persist-to',
			output
		],
		{
			cwd: CHECKOUT_ROOT,
			env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
			stdio: ['ignore', 'pipe', 'pipe']
		}
	);
	let logs = '';
	for (const stream of [child.stdout, child.stderr]) {
		stream.on('data', (data: Buffer) => {
			logs += data.toString();
		});
	}
	let exited = false;
	const complete = once(child, 'close')
		.catch((error: unknown) => {
			logs += String(error);
		})
		.finally(() => {
			exited = true;
		});
	async function close(): Promise<void> {
		if (!exited) {
			child.kill();
			await Promise.race([complete, delay(2_000, undefined, { ref: false })]);
			if (!exited) child.kill('SIGKILL');
			await complete;
		}
		await rm(output, { recursive: true, force: true });
	}

	const url = `http://${loopback}:${port}`;
	const deadline = Date.now() + 30_000;
	while (!exited && Date.now() < deadline) {
		const response = await fetch(url + '/manifest.webmanifest', {
			signal: AbortSignal.timeout(1_000)
		}).catch(() => undefined);
		if (response?.ok) {
			await response.body?.cancel();
			return { url, close };
		}
		await delay(100);
	}
	await close();
	throw new Error(`Wrangler did not serve its production manifest:\n${logs}`);
}
