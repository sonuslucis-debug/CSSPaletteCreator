import { build } from 'esbuild';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outdir = path.join(root, 'dist-electron');

await rm(outdir, { recursive: true, force: true });

const shared = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: false,
  logLevel: 'info',
  external: ['electron'],
};

await Promise.all([
  build({
    ...shared,
    entryPoints: [path.join(root, 'src/main/index.ts')],
    outfile: path.join(outdir, 'main.cjs'),
  }),
  build({
    ...shared,
    entryPoints: [path.join(root, 'src/preload/index.ts')],
    outfile: path.join(outdir, 'preload.cjs'),
  }),
]);
