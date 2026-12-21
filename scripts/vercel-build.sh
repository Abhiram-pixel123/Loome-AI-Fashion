#!/usr/bin/env bash
# Build step for Vercel (also runnable locally). Steps:
#   1. generate the Prisma client
#   2. apply database migrations (uses the direct/unpooled URL when the provider gives one)
#   3. optionally load fictional demo data, only if the database is empty
#   4. compile the API and build the web app
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

MIGRATE_URL="${DATABASE_URL_UNPOOLED:-${POSTGRES_URL_NON_POOLING:-${DATABASE_URL:-}}}"
if [ -z "$MIGRATE_URL" ]; then
  echo "DATABASE_URL is not set. Add a Postgres database to the Vercel project first (see DEPLOY.md)." >&2
  exit 1
fi

cd "$ROOT/server"
npx prisma generate
DATABASE_URL="$MIGRATE_URL" npx prisma migrate deploy
if [ "${SEED_DEMO_DATA:-false}" = "true" ]; then
  DATABASE_URL="$MIGRATE_URL" npx tsx prisma/seed.ts --if-empty
fi
npx tsc

cd "$ROOT/client"
npm run build
