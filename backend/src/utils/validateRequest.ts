import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodType } from 'zod';
import { ApiError } from './ApiError.js';

interface ValidationTargets {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

/**
 * Validates and (on success) replaces req.body/params/query with the
 * parsed, typed result of the given zod schemas. On failure, forwards
 * a 400 ApiError with the flattened zod issues as `details` to the
 * centralized error handler — no controller needs its own try/catch
 * for this.
 *
 * No routes use this yet (no business endpoints exist in this phase),
 * but it's ready for the first one that accepts user input, e.g.:
 *
 *   router.post('/cases/:id/actions', validateRequest({
 *     params: z.object({ id: z.string().cuid() }),
 *     body: z.object({ action: z.enum(['RETRY', 'ESCALATE']) }),
 *   }), createAction);
 */
export function validateRequest(targets: ValidationTargets) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      // req.body can be freely reassigned (body-parser does this itself).
      if (targets.body) req.body = targets.body.parse(req.body);

      // Express 5 exposes req.params/req.query as getter-only properties
      // in some configurations, so the parsed/coerced result is merged
      // into the existing object in place rather than reassigned.
      if (targets.params) Object.assign(req.params, targets.params.parse(req.params));
      if (targets.query) Object.assign(req.query as object, targets.query.parse(req.query));

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(ApiError.badRequest('Request validation failed', 'VALIDATION_ERROR', error.flatten()));
        return;
      }
      next(error);
    }
  };
}
