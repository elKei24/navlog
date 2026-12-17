import { defineConfig } from 'vitest/config';
import { loadEnv, transformWithOxc, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { relative, sep } from 'node:path';

// Shown next to the GitHub link in the top bar. Releases are cut by semantic-release from the
// Conventional Commits history (see .releaserc.json), so package.json carries no real version:
// the release workflow passes the released version in as APP_VERSION. Everything else is a
// development build and is labelled with the commit it was built from.
function appVersion(): string {
  if (process.env.APP_VERSION) return `v${process.env.APP_VERSION}`;
  try {
    return `dev-${execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()}`;
  } catch {
    return 'dev';
  }
}

// Emits sw.js, the service worker that keeps the app available offline, from src/sw.ts: compiled
// on its own (it is not part of the page's bundle) with the build filled in: the page itself and
// the list of every other file, so that the worker caches all of them on install. The page goes
// into the worker as text rather than being fetched: GitHub Pages lets the browser keep a page
// for ten minutes, so a worker that fetched it during an update could get the previous page from
// the HTTP cache, with script names that no longer exist on the server, and the app would then
// be blank until the next release. The cache is named after a hash of the page and the list, so
// a new build gets a new cache and the browser, which compares the worker byte by byte, sees a
// new worker. Only the production build has a worker: the dev server has no list of files, and
// a worker would get in the way of hot reloading.
function serviceWorker(): Plugin {
  let base = '/';
  let publicDir = '';
  return {
    name: 'navlog:service-worker',
    apply: 'build',
    enforce: 'post', // after Vite's own plugins, so that index.html is in the bundle
    configResolved(config) {
      base = config.base;
      publicDir = config.publicDir;
    },
    async generateBundle(_options, bundle) {
      // The files of public/ are copied as they are and are not in the bundle.
      // The chunks and stylesheets are named after their content; the files of public/ are not.
      const assets = Object.keys(bundle)
        .filter((f) => f !== 'index.html' && !f.endsWith('.map'))
        .sort()
        .map((f) => base + f);
      const statics = (await readdir(publicDir, { recursive: true, withFileTypes: true }))
        .filter((d) => d.isFile())
        .map((d) => relative(publicDir, `${d.parentPath}${sep}${d.name}`).split(sep).join('/'))
        .sort()
        .map((f) => base + f);
      const index = bundle['index.html'];
      if (index?.type !== 'asset') throw new Error('index.html is not in the bundle');
      const page = index.source.toString();
      const hash = createHash('sha256')
        .update(JSON.stringify({ base, page, assets, statics }))
        .digest('hex')
        .slice(0, 12);
      const source = await readFile(new URL('./src/sw.ts', import.meta.url), 'utf8');
      const { code } = await transformWithOxc(source, 'sw.ts');
      // The `declare const` lines of the source are gone after the transform; these take their place.
      const constants =
        `const __BASE__ = ${JSON.stringify(base)};\n` +
        `const __PAGE__ = ${JSON.stringify(page)};\n` +
        `const __ASSETS__ = ${JSON.stringify(assets)};\n` +
        `const __STATICS__ = ${JSON.stringify(statics)};\n` +
        `const __CACHE__ = ${JSON.stringify(`navlog-${hash}`)};\n`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: constants + code });
    },
  };
}

// Served from https://elkei24.github.io/navlog/, so assets need the repo name as base.
export default defineConfig({
  base: '/navlog/',
  plugins: [react(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  build: {
    // The MapLibre chunk below is over Vite's default 500 kB; everything else is far under it.
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        codeSplitting: {
          // MapLibre is about 1.1 MB minified, most of the bundle, and changes only when the
          // dependency is bumped. In its own chunk it keeps its hash across app releases, so
          // returning users download only the small app chunk.
          groups: [{ name: 'maplibre', test: /[\\/]node_modules[\\/]maplibre-gl[\\/]/ }],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // The live OpenAIP test takes the key from OPENAIP_TOKEN: the environment (CI has it as a secret) or
    // a .env file at the root, which is ignored by git.
    env: loadEnv('test', process.cwd(), 'OPENAIP_'),
  },
});
