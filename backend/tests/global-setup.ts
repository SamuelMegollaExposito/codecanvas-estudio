import { execSync } from 'node:child_process';
import { loadEnv } from 'vite';

/**
 * Runs once before the whole suite: applies migrations to the *test* database
 * (`prisma migrate deploy` creates the database when it does not exist yet).
 * When `TEST_DATABASE_URL` is missing, integration suites skip themselves.
 */
export default function setup(): void {
  const url = process.env.TEST_DATABASE_URL ?? loadEnv('test', process.cwd(), '').TEST_DATABASE_URL;
  if (!url) {
    console.warn('[tests] TEST_DATABASE_URL not set: integration tests will be skipped.');
    return;
  }
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  });
}
