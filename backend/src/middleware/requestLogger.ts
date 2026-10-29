import type { NextFunction, Request, Response } from 'express';

/**
 * Logs one line per request after it finishes: method, path, status
 * code, and duration. Deliberately minimal — swap for a structured
 * logger (pino, winston) if/when this needs to ship real log
 * aggregation, without changing any call sites.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const startedAt = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms`);
  });

  next();
}
