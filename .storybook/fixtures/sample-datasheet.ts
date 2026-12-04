import { $online, observeConnectivity } from '../../src/common/pwa/connectivity';
import { resetSampleDatasetCache } from '../../src/features/data/sample-datasets';

/** Provides isolated resources and a connectivity hint for either real datasheet invoker. */
export function seedSampleDatasheet(options: {
	origin: 'bundled' | 'remote';
	name?: string;
	offline?: boolean;
	rtl?: boolean;
	invalid?: boolean;
}): () => void {
	const previous = globalThis.fetch;
	const direction = document.documentElement.dir;
	const previousOnline = $online.get();
	const networkHint = Object.assign(new EventTarget(), {
		navigator: { onLine: !options.offline }
	});
	const restoreConnectivity = observeConnectivity(networkHint);
	resetSampleDatasetCache();
	const fixture = {
		version: 1,
		entries: [
			{
				id: 'example',
				name: options.name ?? 'Example sample',
				tagline: 'An educational sample with four columns.',
				domain: 'biology',
				difficulty: 'beginner',
				tags: [],
				taskTypes: ['binary-classification'],
				license: 'CC0-1.0',
				csvOrigin: options.origin,
				stats: {
					rowCount: 150,
					columnCount: 4,
					fileSizeBytes: 20,
					sha256: '0'.repeat(64),
					hasMissingValues: false
				},
				descriptorUrl: '/datasets/example/descriptor.json?v=123456789abc'
			}
		]
	};
	const descriptor = {
		id: 'example',
		files: {
			csvOrigin: options.origin,
			csv: options.invalid
				? 'https://reader@source.example.org/records.csv'
				: 'https://source.example.org/records.csv',
			datasheet: '/datasets/example/datasheet.html'
		}
	};
	globalThis.fetch = Object.assign(
		async (input: RequestInfo | URL, init?: RequestInit) => {
			const inputUrl = input instanceof Request ? input.url : String(input);
			switch (new URL(inputUrl, location.href).pathname) {
				case '/datasets/index.json':
					return Response.json(fixture);
				case '/datasets/example/descriptor.json':
					return Response.json(descriptor);
				case '/datasets/example/datasheet.html':
					return new Response('<p>Information about the example sample.</p>', {
						headers: { 'content-type': 'text/html' }
					});
				default:
					return previous(input, init);
			}
		},
		{ preconnect: previous.preconnect }
	) as typeof fetch;
	if (options.rtl) document.documentElement.dir = 'rtl';
	return () => {
		restoreConnectivity();
		networkHint.navigator.onLine = previousOnline;
		observeConnectivity(networkHint)();
		document.documentElement.dir = direction;
		globalThis.fetch = previous;
		resetSampleDatasetCache();
	};
}
