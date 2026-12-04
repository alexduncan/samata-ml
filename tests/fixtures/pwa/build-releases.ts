import { join } from 'node:path';
import { buildProductionBundle } from '../../../scripts/build-assets';

const root = process.argv[2];
if (!root) throw new Error('Provide the PWA fixture output directory');

await buildProductionBundle({ outDir: join(root, 'a'), version: '1.0.0-beta.61' });
await buildProductionBundle({ outDir: join(root, 'b'), version: '1.0.0-beta.62' });
