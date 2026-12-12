import { defineConfig } from 'vitest/config';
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
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
