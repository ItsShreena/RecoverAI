import type { Request, Response } from 'express';
import type { HealthResponse } from '../types/health.js';

export function getHealth(_req: Request, res: Response<HealthResponse>) {
  res.json({ status: 'ok', service: 'recoverai-api' });
}
