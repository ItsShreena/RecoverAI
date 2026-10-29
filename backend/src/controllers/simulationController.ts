import type { Request, Response } from 'express';
import { resolveMerchantId } from '../services/merchantService.js';
import { runBatchSimulation } from '../services/simulationService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function runSimulationHandler(req: Request, res: Response) {
  const body = req.body as { limit?: number; merchantId?: string };
  const merchantId = await resolveMerchantId(body.merchantId);
  const result = await runBatchSimulation(merchantId, body.limit ?? 500);
  sendSuccess(res, result);
}
