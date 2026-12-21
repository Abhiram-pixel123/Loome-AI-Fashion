import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { env, mfaRequiredRoles } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AppError, forbidden, unauthorized } from '../lib/errors.js';

export interface AuthUser {
  id: string;
  role: Role;
  email: string;
  name: string;
  emailVerified: boolean;
  sellerId?: string | null;
  mfaEnabled?: boolean;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const ACCESS_COOKIE = 'loome_at';

function readToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[ACCESS_COOKIE];
}

/**
 * Resolves the user on every request from the database (never trusts role
 * claims alone), so suspensions and role changes apply immediately.
 */
export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, env.AUTH_SECRET, { audience: 'loome-api', issuer: 'loome' }) as { sub: string };
    const user = await prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null, status: 'ACTIVE' },
      select: { id: true, role: true, email: true, name: true, emailVerifiedAt: true, mfaEnabled: true, sellerProfile: { select: { id: true } } },
    });
    if (user) {
      req.user = {
        id: user.id,
        role: user.role,
        email: user.email,
        name: user.name,
        emailVerified: !!user.emailVerifiedAt,
        sellerId: user.sellerProfile?.id ?? null,
        mfaEnabled: user.mfaEnabled,
      };
    }
  } catch {
    // invalid/expired token: treated as anonymous; client refreshes
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  next();
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    // Roles listed in MFA_REQUIRED_ROLES must finish two-step sign-in setup before using their area.
    if (mfaRequiredRoles.includes(req.user.role) && !req.user.mfaEnabled)
      return next(new AppError(403, 'Turn on two-step sign-in to continue.', 'MFA_SETUP_REQUIRED'));
    next();
  };

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(unauthorized());
  if (!req.user.emailVerified) return next(forbidden('Please verify your email address first.'));
  next();
}
