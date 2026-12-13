import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';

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

// Served from https://elkei24.github.io/navlog/, so assets need the repo name as base.
export default defineConfig({
  base: '/navlog/',
  plugins: [react()],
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
