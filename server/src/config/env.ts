import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  // On Vercel the web app and API share one origin; CLIENT_ORIGIN only matters for cross-origin setups.
  CLIENT_ORIGIN: z.string().default(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:5173'),
  AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters'),
  // Two-step sign-in: roles that must turn it on before using their area (comma separated; empty = optional for all).
  MFA_REQUIRED_ROLES: z.string().default('ADMIN'),
  // Key for encrypting authenticator secrets at rest (defaults to one derived from AUTH_SECRET).
  MFA_ENCRYPTION_KEY: z.string().default(''),
  ACCESS_TOKEN_TTL_MIN: z.coerce.number().default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().default(7),
  // Payments
  PAYMENT_PROVIDER: z.enum(['mock', 'razorpay']).default('mock'),
  // Allows the simulated gateway on a production build (demo deployments only). No real money moves.
  ALLOW_DEMO_PAYMENTS: z.enum(['true', 'false']).default('false'),
  PAYMENT_API_KEY: z.string().default(''),
  PAYMENT_SECRET: z.string().default(''),
  PAYMENT_WEBHOOK_SECRET: z.string().default(''),
  // AI
  GEMINI_API_KEY: z.string().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  // Storage
  STORAGE_DRIVER: z.enum(['local', 's3', 'vercel-blob']).default('local'),
  // S3-compatible storage (AWS S3, Cloudflare R2, MinIO). The bucket stays private; files are served through the API.
  S3_BUCKET: z.string().default(''),
  S3_REGION: z.string().default('auto'),
  S3_ENDPOINT: z.string().default(''),
  S3_ACCESS_KEY_ID: z.string().default(''),
  S3_SECRET_ACCESS_KEY: z.string().default(''),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('false'),
  STORAGE_LOCAL_DIR: z.string().default('./storage'),
  // Vercel Functions accept request bodies up to 4.5 MB.
  MAX_UPLOAD_MB: z.coerce.number().default(process.env.VERCEL ? 4 : 5),
  // Email
  EMAIL_DRIVER: z.enum(['console', 'smtp']).default('console'),
  SMTP_URL: z.string().default(''), // e.g. smtps://user:pass@smtp.example.com:465
  // Scaling: Redis holds shared rate limits, the response cache and the job queue.
  // Leave empty for single-process development (in-memory fallbacks, jobs run inline).
  REDIS_URL: z.string().default(''),
  // Role of this process: api (HTTP only), worker (background jobs only) or all (both, for development).
  PROCESS_ROLE: z.enum(['api', 'worker', 'all']).default('all'),
  // Requests per client IP. Raise behind a CDN/proxy that already filters abuse, or for load tests.
  RATE_LIMIT_API_PER_MIN: z.coerce.number().int().min(1).default(300),
  RATE_LIMIT_AUTH_PER_15MIN: z.coerce.number().int().min(1).default(20),
  RATE_LIMIT_AI_PER_MIN: z.coerce.number().int().min(1).default(15),
  CACHE_TTL_SECONDS: z.coerce.number().int().min(0).default(60),
  // Bearer token for GET /metrics (Prometheus). Empty = metrics endpoint disabled.
  METRICS_TOKEN: z.string().default(''),
  // Secure (HTTPS-only) cookies. Defaults to on in production; turn off only for plain-HTTP local testing.
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
  DATABASE_POOL_SIZE: z.coerce.number().int().min(1).optional(),
  EMAIL_FROM: z.string().default('LOOME <no-reply@loome.local>'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration: ' + Object.keys(parsed.error.flatten().fieldErrors).join(', '));
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const mfaRequiredRoles = env.MFA_REQUIRED_ROLES.split(',').map((r) => r.trim().toUpperCase()).filter(Boolean);
export const secureCookies = env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : isProd;

export const demoPaymentsAllowed = !isProd || env.ALLOW_DEMO_PAYMENTS === 'true';
if (env.PAYMENT_PROVIDER === 'mock' && !demoPaymentsAllowed) {
  throw new Error('PAYMENT_PROVIDER=mock is not allowed in production unless ALLOW_DEMO_PAYMENTS=true (demo deployments only).');
}
