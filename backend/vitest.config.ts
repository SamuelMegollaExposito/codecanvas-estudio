import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Load backend/.env (all keys, not only VITE_*) so TEST_DATABASE_URL is available locally.
    env: loadEnv(mode, process.cwd(), ''),
    globalSetup: ['tests/global-setup.ts'],
    // Integration suites share one database: run files one after another.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
}));
