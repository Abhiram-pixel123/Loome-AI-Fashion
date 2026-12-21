import { execSync } from 'node:child_process';

export default function setup() {
  const env = {
    ...process.env,
    DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://loome:loome@localhost:5432/loome_test',
    STORAGE_LOCAL_DIR: './storage-test',
    // The seed loads the app config, so it needs the same test settings as vitest.config.ts
    // (CI has no .env file).
    NODE_ENV: 'test',
    AUTH_SECRET: 'test-secret-test-secret-test-secret-123',
    PAYMENT_PROVIDER: 'mock',
    REDIS_URL: '',
  };
  // Output is shown, so a failing migration or seed explains itself in CI logs.
  execSync('npx prisma migrate deploy', { env, stdio: ['ignore', 'ignore', 'inherit'] });
  execSync('npx tsx prisma/seed.ts', { env, stdio: ['ignore', 'ignore', 'inherit'] });
}
