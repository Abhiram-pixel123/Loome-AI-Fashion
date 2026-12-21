# LOOME

**Where Local Craft Meets Intelligent Fashion.** Discover creators. Customize your style. Visualize it. Wear it.

LOOME is a fashion marketplace MVP with three roles: customers, verified sellers (designers, tailors, boutiques) and admins. It includes a customization studio, AI-assisted discovery, capacity-aware order production and a full admin portal.

> **Development build.** All designers, products, orders, reviews and figures in the seed data are fictional. Payments use a simulated gateway unless you configure Razorpay keys.

- Architecture (Phase 0): [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Feature status and roadmap: [docs/ROADMAP.md](docs/ROADMAP.md)
- Scaling and production stack (Docker, Redis, workers, load test): [docs/SCALING.md](docs/SCALING.md)
- Deploying to Vercel (optional): [DEPLOY.md](DEPLOY.md)
- Android and iPhone apps: [MOBILE.md](MOBILE.md)

## Requirements

- Node.js 20 or newer
- PostgreSQL 14 or newer (or Docker, using the included `docker-compose.yml`)

## Setup

```bash
# 1. Start Postgres (skip if you already have one running)
docker compose up -d        # creates databases loome and loome_test

# 2. Install dependencies
npm run install:all

# 3. Configure the API
cp .env.example server/.env
#    then set AUTH_SECRET to a long random value (openssl rand -hex 32)
#    and check DATABASE_URL

# 4. Create tables and load fictional demo data
npm run db:setup

# 5. Run (two terminals)
npm run dev:api             # API on http://localhost:4000
npm run dev:web             # Web on http://localhost:5173
```

Not using Docker? Create the databases yourself: `createdb loome` and `createdb loome_test` (the test database is only needed for the API tests).

## Demo accounts (fictional, development only)

| Role | Email | Password |
|---|---|---|
| Admin | admin@loome.dev | LoomeAdmin1 |
| Customer | priya@example.com | LoomeDemo1 |
| Seller (verified) | ananya.studio@example.com | LoomeDemo1 |
| Seller (pending review) | lakshmi.chennai@example.com | LoomeDemo1 |

The login page has one-click demo buttons in development. Verification and password-reset emails are printed in the API terminal.

## Tests

```bash
npm test             # API tests (uses database loome_test) + client tests
npm run typecheck
```

The API tests run against a real Postgres database (`loome_test`). They apply migrations and reseed it before each run.

## Configuration

All settings live in `server/.env`. See `.env.example` for the full list. Notes:

- `PAYMENT_PROVIDER=mock` uses a simulated checkout page. Set `razorpay` and fill `PAYMENT_API_KEY`, `PAYMENT_SECRET` and `PAYMENT_WEBHOOK_SECRET` to use Razorpay (UPI, cards, net banking). The mock provider refuses to start in production.
- `GEMINI_API_KEY` is optional. Without it the assistant uses rule-based answers, and each answer says which it is. The key is only ever read by the server.
- `STORAGE_DRIVER=local` keeps files under `server/storage/public` and `server/storage/private`. Private files (KYC) are never served statically.
- `EMAIL_DRIVER=console` prints emails to the log.

Business rules (commission rate, shipping fee and time, return and alteration windows, capacity warning threshold) are set by an admin under **Admin → Settings**, not in code.

## Production stack (Docker)

```bash
cp .env.production.example .env.production   # fill in secrets
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
# http://localhost:8080 · scale with --scale api=6
```

nginx load-balances three API servers. A worker handles background jobs, and PostgreSQL, Redis and S3-compatible storage (MinIO) hold the shared state. See [docs/SCALING.md](docs/SCALING.md) for the architecture and load-test results.

## Deploy to Vercel (optional)

See [DEPLOY.md](DEPLOY.md): one Vercel project with a Neon Postgres database and a private Blob store. Migrations run on every deploy.

## Production build (other hosts)

```bash
npm --prefix server run build && npm --prefix server start
npm --prefix client run build      # static files in client/dist
```

Serve `client/dist` from a static host and proxy `/api` and `/files` to the API, or put both behind one reverse proxy. Set `NODE_ENV=production`, `CLIENT_ORIGIN` and real secrets. Cookies are `Secure` in production, so serve over HTTPS.

## What is simulated or not built yet

See the full table in [docs/ROADMAP.md](docs/ROADMAP.md). In short:

- Payments are simulated by default. The Razorpay adapter has not been tested with live keys.
- Emails go to the console unless `EMAIL_DRIVER=smtp`. Two-step sign-in with an authenticator app is built (required for admins). Phone OTP is planned.
- The Studio preview is a 2D illustration, not 3D. 3D is planned.
- Seller payouts are recorded manually by an admin.
- Files are stored on local disk in development and in a private Vercel Blob store on Vercel. S3-compatible storage is supported. Chat photo attachments are built. Image optimization is planned.
