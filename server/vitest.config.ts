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
    },
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
