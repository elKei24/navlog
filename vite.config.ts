import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Served from https://elkei24.github.io/navlog/, so assets need the repo name as base.
export default defineConfig({
  base: '/navlog/',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
