import type { Request, Response } from 'express';
import {
  getDashboardSummary,
  getPriorityCases,
  getRecentActivity,
  getRevenueChart,
  getRiskBreakdown,
} from '../services/dashboardService.js';
import { resolveMerchantId } from '../services/merchantService.js';
import { sendSuccess } from '../utils/apiResponse.js';

// req.query is validated/typed by validateRequest + the zod schemas in
// routes/dashboardRoutes.ts before any of these run.

export async function getSummary(req: Request, res: Response) {
  const merchantId = await resolveMerchantId(req.query.merchantId as string | undefined);
  const summary = await getDashboardSummary(merchantId);
  sendSuccess(res, summary);
}

export async function getRevenueChartHandler(req: Request, res: Response) {
  const merchantId = await resolveMerchantId(req.query.merchantId as string | undefined);
  const points = await getRevenueChart(merchantId);
  sendSuccess(res, points);
}

export async function getRiskBreakdownHandler(req: Request, res: Response) {
  const merchantId = await resolveMerchantId(req.query.merchantId as string | undefined);
  const breakdown = await getRiskBreakdown(merchantId);
  sendSuccess(res, breakdown);
}

export async function getActivityHandler(req: Request, res: Response) {
  const merchantId = await resolveMerchantId(req.query.merchantId as string | undefined);
  const events = await getRecentActivity(merchantId, 10);
  sendSuccess(res, events);
}

export async function getPriorityCasesHandler(req: Request, res: Response) {
  const merchantId = await resolveMerchantId(req.query.merchantId as string | undefined);
  const limit = req.query.limit ? Number(req.query.limit) : 5;
  const cases = await getPriorityCases(merchantId, limit);
  sendSuccess(res, cases);
}
