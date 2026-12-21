import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env, isProd, mfaRequiredRoles, secureCookies } from '../config/env.js';
import QRCode from 'qrcode';
import { decryptSecret, encryptSecret, hashBackupCode, newBackupCodes, newSecret, otpauthUri, verifyTotp } from '../services/mfa.js';
import { prisma } from '../lib/prisma.js';
import { ah } from '../lib/http.js';
import { badRequest, conflict, forbidden, unauthorized } from '../lib/errors.js';
import { randomToken, sha256 } from '../lib/crypto.js';
import { uniqueSlug } from '../lib/slug.js';
import { audit } from '../lib/audit.js';
import { validate } from '../middleware/validate.js';
import { ACCESS_COOKIE, requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { email } from '../services/email/index.js';

export const router = Router();

const REFRESH_COOKIE = 'loome_rt';
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/[0-9]/, 'Include a number');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email: z.email('Enter a valid email').transform((e) => e.toLowerCase()),
  phone: z.string().trim().regex(/^\+?[0-9]{10,13}$/, 'Enter a valid phone number').optional().or(z.literal('').transform(() => undefined)),
  password,
  role: z.enum(['CUSTOMER', 'SELLER']).default('CUSTOMER'),
  businessName: z.string().trim().min(2).max(100).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  state: z.string().trim().min(2).max(60).optional(),
}).refine((d) => d.role !== 'SELLER' || (d.businessName && d.city && d.state), {
  message: 'Business name, city and state are required for sellers', path: ['businessName'],
});

const loginSchema = z.object({
  email: z.email().transform((e) => e.toLowerCase()),
  password: z.string().min(1).max(128),
});

function cookieOpts(maxAgeMs: number, path = '/') {
  return { httpOnly: true, secure: secureCookies, sameSite: 'lax' as const, maxAge: maxAgeMs, path };
}

async function issueSession(req: Request, res: Response, userId: string, role: string) {
  const access = jwt.sign({ sub: userId, role }, env.AUTH_SECRET, {
    expiresIn: `${env.ACCESS_TOKEN_TTL_MIN}m`, audience: 'loome-api', issuer: 'loome',
  });
  const refresh = randomToken(48);
  await prisma.session.create({
    data: {
      userId,
      refreshTokenHash: sha256(refresh),
      userAgent: req.get('user-agent')?.slice(0, 200),
      ip: req.ip,
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
    },
  });
  res.cookie(ACCESS_COOKIE, access, cookieOpts(env.ACCESS_TOKEN_TTL_MIN * 60_000));
  res.cookie(REFRESH_COOKIE, refresh, cookieOpts(env.REFRESH_TOKEN_TTL_DAYS * 86_400_000, '/api/auth'));
  return access;
}

async function sendVerification(userId: string, to: string) {
  const token = randomToken(32);
  await prisma.verificationToken.create({
    data: { userId, type: 'EMAIL_VERIFY', tokenHash: sha256(token), expiresAt: new Date(Date.now() + 24 * 3_600_000) },
  });
  const url = `${env.CLIENT_ORIGIN}/verify-email?token=${token}`;
  await email.send({ to, subject: 'Verify your LOOME email', text: `Welcome to LOOME. Verify your email: ${url}` });
  return url;
}

export async function publicUser(id: string) {
  const u = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: {
      id: true, name: true, email: true, phone: true, role: true, avatarUrl: true, emailVerifiedAt: true, mfaEnabled: true, createdAt: true,
      sellerProfile: { select: { id: true, slug: true, businessName: true, status: true, isVerified: true } },
    },
  });
  return { ...u, emailVerified: !!u.emailVerifiedAt, mfaSetupRequired: mfaRequiredRoles.includes(u.role) && !u.mfaEnabled };
}

router.post('/register', authLimiter, validate(registerSchema), ah(async (req, res) => {
  const d = req.body as z.infer<typeof registerSchema>;
  const exists = await prisma.user.findFirst({ where: { OR: [{ email: d.email }, ...(d.phone ? [{ phone: d.phone }] : [])] } });
  if (exists) throw conflict('An account with that email or phone already exists.');

  const passwordHash = await bcrypt.hash(d.password, 12);
  const user = await prisma.user.create({
    data: {
      name: d.name, email: d.email, phone: d.phone, passwordHash, role: d.role,
      ...(d.role === 'CUSTOMER'
        ? { customerProfile: { create: {} } }
        : {
            sellerProfile: {
              create: {
                businessName: d.businessName!, slug: uniqueSlug(d.businessName!), city: d.city!, state: d.state!,
                contactEmail: d.email, capacity: { create: {} },
              },
            },
          }),
    },
  });
  const verifyUrl = await sendVerification(user.id, user.email);
  await audit(user.id, 'USER_REGISTERED', 'user', user.id, { role: d.role }, req.ip);
  await issueSession(req, res, user.id, user.role);
  res.status(201).json({
    user: await publicUser(user.id),
    // Development convenience only: lets you verify without a real mailbox.
    ...(isProd ? {} : { devVerificationUrl: verifyUrl }),
  });
}));

router.post('/login', authLimiter, validate(loginSchema), ah(async (req, res) => {
  const { email: mail, password: pw } = req.body as z.infer<typeof loginSchema>;
  const user = await prisma.user.findFirst({ where: { email: mail, deletedAt: null } });
  const log = (success: boolean, reason?: string) =>
    prisma.loginEvent.create({ data: { userId: user?.id, email: mail, ip: req.ip, userAgent: req.get('user-agent')?.slice(0, 200), success, reason } });

  if (!user) {
    await bcrypt.compare(pw, '$2a$12$C6UzMDM.H6dfI/f/IKcEeO4bD7Yz2xGkWm0QxPq1tq9UoZ5nT1q0a'); // equalise timing
    await log(false, 'unknown_email');
    throw unauthorized('Incorrect email or password.');
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await log(false, 'locked');
    throw unauthorized('Too many failed attempts. Try again in a few minutes.');
  }
  const ok = await bcrypt.compare(pw, user.passwordHash);
  if (!ok) {
    const failed = user.failedLoginCount + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null },
    });
    await log(false, 'bad_password');
    throw unauthorized('Incorrect email or password.');
  }
  if (user.status === 'SUSPENDED') {
    await log(false, 'suspended');
    throw unauthorized('This account is suspended. Contact support.');
  }
  if (user.mfaEnabled) {
    // Password was right; the session is only issued after the second step.
    const mfaToken = jwt.sign({ sub: user.id, purpose: 'mfa' }, env.AUTH_SECRET, { expiresIn: '5m', audience: 'loome-mfa', issuer: 'loome' });
    return res.json({ mfaRequired: true, mfaToken });
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await log(true);
  const accessToken = await issueSession(req, res, user.id, user.role);
  res.json({ user: await publicUser(user.id), ...(req.get('x-client') === 'api' ? { accessToken } : {}) });
}));

// ───────────── Two-step sign-in (authenticator app) ─────────────

type MfaUser = { id: string; mfaSecretEnc: string | null; mfaLastStep: number | null; mfaBackupCodes: string[] };

/** Checks an authenticator code (with replay protection) or a one-time backup code, and records its use. */
async function checkSecondFactor(user: MfaUser, input: { code?: string; backupCode?: string }) {
  if (input.code && user.mfaSecretEnc) {
    const step = verifyTotp(decryptSecret(user.mfaSecretEnc), input.code.replace(/\s/g, ''));
    if (step === null || (user.mfaLastStep !== null && step <= user.mfaLastStep)) return false;
    // Conditional update: two requests racing with the same code cannot both succeed.
    const r = await prisma.user.updateMany({ where: { id: user.id, OR: [{ mfaLastStep: null }, { mfaLastStep: { lt: step } }] }, data: { mfaLastStep: step } });
    return r.count === 1;
  }
  if (input.backupCode) {
    const h = hashBackupCode(input.backupCode);
    if (!user.mfaBackupCodes.includes(h)) return false;
    const r = await prisma.user.updateMany({ where: { id: user.id, mfaBackupCodes: { has: h } }, data: { mfaBackupCodes: user.mfaBackupCodes.filter((c) => c !== h) } });
    return r.count === 1;
  }
  return false;
}

const secondFactor = {
  code: z.string().trim().regex(/^\d{3}\s?\d{3}$/, 'Enter the 6-digit code').optional(),
  backupCode: z.string().trim().min(8).max(20).optional(),
};

router.post('/login/mfa', authLimiter, validate(z.object({ mfaToken: z.string().min(10), ...secondFactor })), ah(async (req, res) => {
  let sub: string;
  try {
    sub = (jwt.verify(req.body.mfaToken, env.AUTH_SECRET, { audience: 'loome-mfa', issuer: 'loome' }) as { sub: string }).sub;
  } catch {
    throw unauthorized('This sign-in attempt expired. Please enter your password again.');
  }
  const user = await prisma.user.findFirst({ where: { id: sub, deletedAt: null } });
  if (!user || !user.mfaEnabled) throw unauthorized('Please sign in again.');
  const log = (success: boolean, reason?: string) =>
    prisma.loginEvent.create({ data: { userId: user.id, email: user.email, ip: req.ip, userAgent: req.get('user-agent')?.slice(0, 200), success, reason } });
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await log(false, 'locked');
    throw unauthorized('Too many failed attempts. Try again in a few minutes.');
  }
  if (user.status === 'SUSPENDED') throw unauthorized('This account is suspended. Contact support.');
  if (!(await checkSecondFactor(user, req.body))) {
    const failed = user.failedLoginCount + 1;
    await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null } });
    await log(false, 'mfa_failed');
    throw unauthorized(req.body.backupCode ? 'That backup code is not valid or was already used.' : 'That code is not right. Check the time on your phone and try the newest code.');
  }
  await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  await log(true, req.body.backupCode ? 'mfa_backup_code' : 'mfa');
  if (req.body.backupCode) await audit(user.id, 'MFA_BACKUP_CODE_USED', 'user', user.id, {}, req.ip);
  const accessToken = await issueSession(req, res, user.id, user.role);
  res.json({ user: await publicUser(user.id), ...(req.get('x-client') === 'api' ? { accessToken } : {}) });
}));

const mfaUser = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

router.get('/mfa', requireAuth, ah(async (req, res) => {
  const u = await mfaUser(req.user!.id);
  res.json({ enabled: u.mfaEnabled, enabledAt: u.mfaEnabledAt, backupCodesLeft: u.mfaBackupCodes.length, required: mfaRequiredRoles.includes(u.role) });
}));

router.post('/mfa/setup', requireAuth, authLimiter, validate(z.object({ password: z.string().min(1).max(128) })), ah(async (req, res) => {
  const u = await mfaUser(req.user!.id);
  if (u.mfaEnabled) throw conflict('Two-step sign-in is already on.');
  if (!(await bcrypt.compare(req.body.password, u.passwordHash))) throw badRequest('Your password is not correct.');
  const secret = newSecret();
  await prisma.user.update({ where: { id: u.id }, data: { mfaPendingSecretEnc: encryptSecret(secret) } });
  const otpauthUrl = otpauthUri(secret, u.email);
  res.json({ secret: secret.match(/.{1,4}/g)!.join(' '), otpauthUrl, qrDataUrl: await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 220 }) });
}));

router.post('/mfa/enable', requireAuth, authLimiter, validate(z.object({ code: z.string().trim().regex(/^\d{3}\s?\d{3}$/, 'Enter the 6-digit code') })), ah(async (req, res) => {
  const u = await mfaUser(req.user!.id);
  if (u.mfaEnabled) throw conflict('Two-step sign-in is already on.');
  if (!u.mfaPendingSecretEnc) throw badRequest('Start the setup again.');
  const step = verifyTotp(decryptSecret(u.mfaPendingSecretEnc), req.body.code.replace(/\s/g, ''));
  if (step === null) throw badRequest('That code is not right. Check the time on your phone and try the newest code.');
  const codes = newBackupCodes();
  await prisma.user.update({
    where: { id: u.id },
    data: { mfaEnabled: true, mfaEnabledAt: new Date(), mfaSecretEnc: u.mfaPendingSecretEnc, mfaPendingSecretEnc: null, mfaLastStep: step, mfaBackupCodes: codes.map(hashBackupCode) },
  });
  await audit(u.id, 'MFA_ENABLED', 'user', u.id, {}, req.ip);
  await email.send({ to: u.email, subject: 'Two-step sign-in is on', text: 'Two-step sign-in was turned on for your LOOME account. If this was not you, reset your password and contact support.' });
  res.json({ ok: true, backupCodes: codes });
}));

router.post('/mfa/disable', requireAuth, authLimiter, validate(z.object({ password: z.string().min(1).max(128), ...secondFactor })), ah(async (req, res) => {
  const u = await mfaUser(req.user!.id);
  if (!u.mfaEnabled) return res.json({ ok: true });
  if (mfaRequiredRoles.includes(u.role)) throw forbidden('Two-step sign-in is required for your account and cannot be turned off.');
  if (!(await bcrypt.compare(req.body.password, u.passwordHash))) throw badRequest('Your password is not correct.');
  if (!(await checkSecondFactor(u, req.body))) throw badRequest('That code is not right.');
  await prisma.user.update({ where: { id: u.id }, data: { mfaEnabled: false, mfaEnabledAt: null, mfaSecretEnc: null, mfaPendingSecretEnc: null, mfaLastStep: null, mfaBackupCodes: [] } });
  await audit(u.id, 'MFA_DISABLED', 'user', u.id, {}, req.ip);
  await email.send({ to: u.email, subject: 'Two-step sign-in is off', text: 'Two-step sign-in was turned off for your LOOME account. If this was not you, reset your password and contact support.' });
  res.json({ ok: true });
}));

router.post('/mfa/backup-codes', requireAuth, authLimiter, validate(z.object({ code: secondFactor.code.unwrap() })), ah(async (req, res) => {
  const u = await mfaUser(req.user!.id);
  if (!u.mfaEnabled) throw badRequest('Turn on two-step sign-in first.');
  if (!(await checkSecondFactor(u, { code: req.body.code }))) throw badRequest('That code is not right.');
  const codes = newBackupCodes();
  await prisma.user.update({ where: { id: u.id }, data: { mfaBackupCodes: codes.map(hashBackupCode) } });
  await audit(u.id, 'MFA_BACKUP_CODES_REGENERATED', 'user', u.id, {}, req.ip);
  res.json({ backupCodes: codes });
}));

router.post('/refresh', ah(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) return res.json({ user: null }); // anonymous visitor: nothing to refresh
  const session = await prisma.session.findUnique({ where: { refreshTokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.revokedAt || session.expiresAt < new Date() || session.user.status !== 'ACTIVE' || session.user.deletedAt) {
    throw unauthorized('Your session has expired. Please sign in again.');
  }
  // Rotate refresh token on every use.
  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  await issueSession(req, res, session.userId, session.user.role);
  res.json({ user: await publicUser(session.userId) });
}));

router.post('/logout', ah(async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) await prisma.session.updateMany({ where: { refreshTokenHash: sha256(token) }, data: { revokedAt: new Date() } });
  res.clearCookie(ACCESS_COOKIE, { path: '/' });
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
  res.json({ ok: true });
}));

/** Anonymous-friendly session probe used by the SPA on load. */
router.get('/session', ah(async (req, res) => {
  res.json({ user: req.user ? await publicUser(req.user.id) : null });
}));

router.get('/me', requireAuth, ah(async (req, res) => {
  res.json({ user: await publicUser(req.user!.id) });
}));

router.post('/verify-email', validate(z.object({ token: z.string().min(10).max(200) })), ah(async (req, res) => {
  const t = await prisma.verificationToken.findUnique({ where: { tokenHash: sha256(req.body.token) } });
  if (!t || t.type !== 'EMAIL_VERIFY' || t.usedAt || t.expiresAt < new Date()) throw badRequest('This verification link is invalid or has expired.');
  await prisma.$transaction([
    prisma.verificationToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: t.userId }, data: { emailVerifiedAt: new Date() } }),
  ]);
  res.json({ ok: true });
}));

router.post('/resend-verification', requireAuth, authLimiter, ah(async (req, res) => {
  if (req.user!.emailVerified) return res.json({ ok: true });
  const url = await sendVerification(req.user!.id, req.user!.email);
  res.json({ ok: true, ...(isProd ? {} : { devVerificationUrl: url }) });
}));

router.post('/forgot-password', authLimiter, validate(z.object({ email: z.email() })), ah(async (req, res) => {
  const user = await prisma.user.findFirst({ where: { email: req.body.email.toLowerCase(), deletedAt: null } });
  let devUrl: string | undefined;
  if (user) {
    const token = randomToken(32);
    await prisma.verificationToken.create({
      data: { userId: user.id, type: 'PASSWORD_RESET', tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3_600_000) },
    });
    devUrl = `${env.CLIENT_ORIGIN}/reset-password?token=${token}`;
    await email.send({ to: user.email, subject: 'Reset your LOOME password', text: `Reset your password: ${devUrl}` });
  }
  // Same response either way to avoid account enumeration.
  res.json({ ok: true, ...(isProd || !devUrl ? {} : { devResetUrl: devUrl }) });
}));

router.post('/reset-password', authLimiter, validate(z.object({ token: z.string().min(10), password })), ah(async (req, res) => {
  const t = await prisma.verificationToken.findUnique({ where: { tokenHash: sha256(req.body.token) } });
  if (!t || t.type !== 'PASSWORD_RESET' || t.usedAt || t.expiresAt < new Date()) throw badRequest('This reset link is invalid or has expired.');
  await prisma.$transaction([
    prisma.verificationToken.update({ where: { id: t.id }, data: { usedAt: new Date() } }),
    prisma.user.update({ where: { id: t.userId }, data: { passwordHash: await bcrypt.hash(req.body.password, 12), failedLoginCount: 0, lockedUntil: null } }),
    prisma.session.updateMany({ where: { userId: t.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  await audit(t.userId, 'PASSWORD_RESET', 'user', t.userId, {}, req.ip);
  res.json({ ok: true });
}));

router.post('/change-password', requireAuth, validate(z.object({ currentPassword: z.string(), newPassword: password })), ah(async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) throw badRequest('Current password is incorrect.');
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(req.body.newPassword, 12) } });
  await audit(user.id, 'PASSWORD_CHANGED', 'user', user.id, {}, req.ip);
  res.json({ ok: true });
}));

router.get('/sessions', requireAuth, ah(async (req, res) => {
  const sessions = await prisma.session.findMany({
    where: { userId: req.user!.id, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, userAgent: true, ip: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 20,
  });
  res.json({ sessions });
}));

router.post('/sessions/revoke-all', requireAuth, ah(async (req, res) => {
  await prisma.session.updateMany({ where: { userId: req.user!.id, revokedAt: null }, data: { revokedAt: new Date() } });
  res.json({ ok: true });
}));
