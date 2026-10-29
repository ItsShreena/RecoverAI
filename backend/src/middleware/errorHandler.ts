import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError.js';
import { sendErrorResponse } from '../utils/apiResponse.js';

/**
 * Centralized error handler. Express recognizes this as error-handling
 * middleware purely by its four-parameter signature, and it only runs
 * when something calls next(err) or a route/middleware throws — so it
 * must be registered after every route and other middleware.
 */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    sendErrorResponse(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  // express.json() throws a SyntaxError with status 400 for malformed
  // request bodies, before any route handler runs.
  if (err instanceof SyntaxError && (err as { status?: number }).status === 400) {
    sendErrorResponse(res, 400, 'INVALID_JSON', 'Request body is not valid JSON');
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') {
      sendErrorResponse(res, 404, 'NOT_FOUND', 'Resource not found');
      return;
    }
    if (err.code === 'P2002') {
      sendErrorResponse(res, 409, 'CONFLICT', 'A record with this value already exists');
      return;
    }
    console.error(`Unhandled Prisma error on ${req.method} ${req.originalUrl}:`, err);
    sendErrorResponse(res, 500, 'DATABASE_ERROR', 'A database error occurred');
    return;
  }

  console.error(`Unhandled error on ${req.method} ${req.originalUrl}:`, err);
  const message = err instanceof Error ? err.message : 'Internal server error';
  sendErrorResponse(
    res,
    500,
    'INTERNAL_ERROR',
    process.env.NODE_ENV === 'production' ? 'Internal server error' : message,
  );
}
