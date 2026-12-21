import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  // On Vercel the web app and API share one origin; CLIENT_ORIGIN only matters for cross-origin setups.
  CLIENT_ORIGIN: z.string().default(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:5173'),
  AUTH_SECRET: z.string().min(32, 'AUTH_SECRET must be at least 32 characters'),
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
  STORAGE_DRIVER: z.enum(['local', 'vercel-blob']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('./storage'),
  // Vercel Functions accept request bodies up to 4.5 MB.
  MAX_UPLOAD_MB: z.coerce.number().default(process.env.VERCEL ? 4 : 5),
  // Email
  EMAIL_DRIVER: z.enum(['console']).default('console'),
  EMAIL_FROM: z.string().default('LOOME <no-reply@loome.local>'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration: ' + Object.keys(parsed.error.flatten().fieldErrors).join(', '));
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';

export const demoPaymentsAllowed = !isProd || env.ALLOW_DEMO_PAYMENTS === 'true';
if (env.PAYMENT_PROVIDER === 'mock' && !demoPaymentsAllowed) {
  throw new Error('PAYMENT_PROVIDER=mock is not allowed in production unless ALLOW_DEMO_PAYMENTS=true (demo deployments only).');
}
