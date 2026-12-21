import type { Request, Response, NextFunction, RequestHandler } from 'express';

/** Wrap async handlers so thrown errors reach the error middleware. */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

export function paginate(q: { page?: unknown; pageSize?: unknown }, max = 50) {
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(max, Math.max(1, Number(q.pageSize) || 20));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
