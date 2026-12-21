import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./tests/globalSetup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://loome:loome@localhost:5432/loome_test',
      AUTH_SECRET: 'test-secret-test-secret-test-secret-123',
      STORAGE_LOCAL_DIR: './storage-test',
      PAYMENT_PROVIDER: 'mock',
      CACHE_TTL_SECONDS: '0', // the cache is tested on its own in scale.test.ts
      METRICS_TOKEN: 'test-metrics-token',
      REDIS_URL: '', // redis.test.ts opts in with TEST_REDIS_URL
      MFA_REQUIRED_ROLES: '', // mfa.test.ts switches enforcement on for admins
    },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
