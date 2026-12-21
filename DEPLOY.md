# Deploying LOOME to Vercel

The whole app runs on one Vercel project:

- The **web app** (`client/`) is built into static files and served from Vercel's CDN.
- The **API** (`server/`) runs as a single Vercel Function (`api/index.js`). `vercel.json` routes `/api/*` and `/files/*` to it.
- **PostgreSQL** comes from a Vercel Marketplace database (Neon is the simplest).
- **Uploaded files** go to a **private** Vercel Blob store. Nothing in the store is publicly readable. Public images are served through `/files/...`, and KYC documents only to their owner or an admin.

Each deploy applies database migrations automatically. It can also load the fictional demo data, but only into an empty database.

## One-time setup

1. **Import the repository.** In Vercel, choose *Add New → Project* and import `Loome-AI-Fashion`. If a project already exists for this repo, open it instead.
   - Keep **Root Directory** at the repository root.
   - Build, install and output settings come from `vercel.json`, so leave those fields on their defaults.
2. **Add a database.** In the project's *Storage* tab, choose *Create Database → Neon (Postgres)* and connect it to all environments. This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. **Add file storage.** Still in *Storage*, choose *Create → Blob*, set access to **Private**, and connect it to the project.
4. **Set environment variables** (*Settings → Environment Variables*):

   | Name | Value |
   |---|---|
   | `AUTH_SECRET` | a long random string (for example the output of `openssl rand -hex 32`) |
   | `STORAGE_DRIVER` | `vercel-blob` |
   | `ALLOW_DEMO_PAYMENTS` | `true` (keeps the simulated gateway; no real money moves) |
   | `SEED_DEMO_DATA` | `true` for a demo (loads fictional data on the first deploy only) |
   | `GEMINI_API_KEY` | optional; without it the assistant uses rule-based answers |

   For real payments, set `PAYMENT_PROVIDER=razorpay`, `PAYMENT_API_KEY`, `PAYMENT_SECRET` and `PAYMENT_WEBHOOK_SECRET`, and remove `ALLOW_DEMO_PAYMENTS`. Then set the Razorpay webhook URL to `https://<your-domain>/api/payments/webhook`.

5. **Deploy.** Choose *Deployments → Redeploy*, or push to `main`. The build log shows the migrations, then either "Done: 9 fictional sellers…" or "Database already has data; skipping demo seed."

After that, every push to `main` deploys automatically.

## Demo logins (fictional)

admin@loome.dev / LoomeAdmin1 · priya@example.com / LoomeDemo1 · ananya.studio@example.com / LoomeDemo1

## Good to know

- **Emails are not sent yet** (console driver). On Vercel, verification and reset links appear in the function logs (*Logs* tab). The demo accounts are already verified.
- **Uploads are limited to 4 MB**, because Vercel Functions accept request bodies up to 4.5 MB.
- **Rate limits are kept per function instance.** That is fine for a demo; a shared store (for example Redis) is planned for production traffic.
- **Preview deployments share the same database** unless you connect a separate one for the Preview environment.
- **Resetting demo data:** run `npm --prefix server run db:seed` locally with `DATABASE_URL` set to the Neon connection string. This deletes all data and reloads the fictional set.

## Test a production build locally

```bash
npm i -g vercel
vercel link             # once, to connect the folder to your Vercel project
vercel build          # runs the same install and build steps as Vercel
```
