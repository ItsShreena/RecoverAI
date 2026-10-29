import type { Request, Response } from 'express';
import { sendErrorResponse } from '../utils/apiResponse.js';

/**
 * Catches any request that didn't match a route. Registered after all
 * routes but before the error handler — this isn't itself an error
 * handler (it has the normal 2-arg signature), it's just the last
 * regular middleware in the chain.
 */
export function notFound(req: Request, res: Response) {
  sendErrorResponse(res, 404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`);
}
