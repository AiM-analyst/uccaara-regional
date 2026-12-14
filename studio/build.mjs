import { build } from 'esbuild';

await Promise.all([
  build({entryPoints: ['studio/client.mjs'], bundle: true, minify: true, outfile: 'dist/assets/studio.js', format: 'esm', platform: 'browser'}),
  build({entryPoints: ['studio/site-worker.mjs'], bundle: true, minify: true, outfile: 'dist/_worker.js', format: 'esm', platform: 'browser'}),
]);
