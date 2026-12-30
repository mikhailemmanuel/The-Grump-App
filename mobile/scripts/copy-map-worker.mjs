// The web map runs its parsing code in a worker that has to be served as its own file.
// Copy it from the installed package so it always matches the library version.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const worker = createRequire(import.meta.url).resolve('maplibre-gl/dist/maplibre-gl-csp-worker.js');
const publicDir = new URL('../public/', import.meta.url);
mkdirSync(publicDir, { recursive: true });
copyFileSync(worker, new URL('maplibre-gl-csp-worker.js', publicDir));
