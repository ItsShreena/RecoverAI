import type { Response } from 'express';
import type { ApiErrorResponse, ApiSuccessResponse } from '../types/api.js';

/**
 * Sends the standard success envelope: { success: true, data }.
 * Used by every business endpoint (none exist yet — this phase only
 * builds the foundation).
 */
export function sendSuccess<T>(res: Response, data: T, statusCode = 200): Response<ApiSuccessResponse<T>> {
  return res.status(statusCode).json({ success: true, data });
}

/**
 * Sends the standard error envelope: { success: false, error: { message, code } }.
 * Prefer throwing an ApiError from controllers/services and letting the
 * centralized error handler call this — call it directly only from
 * middleware that runs outside the error-handling chain (e.g. notFound).
 */
export function sendErrorResponse(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): Response<ApiErrorResponse> {
  return res.status(statusCode).json({
    success: false,
    error: { message, code, ...(details !== undefined ? { details } : {}) },
  });
}
