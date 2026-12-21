import type { Request, Response, NextFunction } from 'express';
import type { ZodType } from 'zod';
import { badRequest } from '../lib/errors.js';

type Part = 'body' | 'query' | 'params';

/** Validates and replaces req[part] with the parsed (coerced, stripped) value. */
export const validate =
  (schema: ZodType, part: Part = 'body') =>
  (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) fields[issue.path.join('.') || '_'] = issue.message;
      return next(badRequest('Please check the highlighted fields.', fields));
    }
    if (part === 'query') {
      // Express 5 req.query is a getter; store parsed copy instead
      (req as Request & { validatedQuery: unknown }).validatedQuery = result.data;
    } else {
      (req as unknown as Record<string, unknown>)[part] = result.data;
    }
    next();
  };

export const q = <T>(req: Request) => (req as Request & { validatedQuery: T }).validatedQuery;
