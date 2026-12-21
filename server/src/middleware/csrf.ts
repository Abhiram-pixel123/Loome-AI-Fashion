import type { Request, Response, NextFunction } from 'express';
import { randomToken, safeEqual } from '../lib/crypto.js';
import { secureCookies } from '../config/env.js';
import { forbidden } from '../lib/errors.js';

export const CSRF_COOKIE = 'loome_csrf';
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-submit cookie CSRF protection. Auth cookies are SameSite=Lax; in
 * addition, every state-changing request must echo the readable CSRF cookie
 * in the X-CSRF-Token header. Bearer-token clients (no cookies) are exempt.
 */
export function csrf(req: Request, res: Response, next: NextFunction) {
  let token = req.cookies?.[CSRF_COOKIE];
  if (!token) {
    token = randomToken(24);
    res.cookie(CSRF_COOKIE, token, { sameSite: 'lax', secure: secureCookies, httpOnly: false, path: '/' });
  }
  if (SAFE.has(req.method)) return next();
  if (req.headers.authorization?.startsWith('Bearer ')) return next();
  const header = req.get('x-csrf-token');
  if (!header || !req.cookies?.[CSRF_COOKIE] || !safeEqual(header, req.cookies[CSRF_COOKIE])) {
    return next(forbidden('Security check failed. Please refresh the page and try again.'));
  }
  next();
}
