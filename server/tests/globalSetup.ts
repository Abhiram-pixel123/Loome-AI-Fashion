import { execSync } from 'node:child_process';

export default function setup() {
  const env = {
    ...process.env,
    DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://loome:loome@localhost:5432/loome_test',
    STORAGE_LOCAL_DIR: './storage-test',
  };
  execSync('npx prisma migrate deploy', { env, stdio: 'ignore' });
  execSync('npx tsx prisma/seed.ts', { env, stdio: 'ignore' });
}
