import { z } from 'zod';

/**
 * @description Schema of every environment variable the API understands.
 * Parsing happens once at start-up so a misconfigured deployment fails fast
 * with a readable message instead of crashing later at runtime.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().url(),
  /** Optional: when missing the API falls back to an in-memory cache (tests, quick demos). */
  REDIS_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

/** Strongly typed view of the validated environment. */
export type Env = z.infer<typeof envSchema>;

/**
 * Validates `process.env` (or any record) against {@link envSchema}.
 *
 * @param source - Raw key/value pairs, `process.env` by default.
 * @returns The parsed and defaulted configuration object.
 * @throws {Error} When one or more variables are missing or invalid.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${details.join('\n')}`);
  }
  return parsed.data;
}
