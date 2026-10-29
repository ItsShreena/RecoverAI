import { Router } from 'express';
import { z } from 'zod';
import {
  getActivityHandler,
  getPriorityCasesHandler,
  getRevenueChartHandler,
  getRiskBreakdownHandler,
  getSummary,
} from '../controllers/dashboardController.js';
import { validateRequest } from '../utils/validateRequest.js';

export const dashboardRouter = Router();

const merchantQuerySchema = z.object({
  merchantId: z.string().min(1).optional(),
});

const priorityCasesQuerySchema = merchantQuerySchema.extend({
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

dashboardRouter.get('/dashboard/summary', validateRequest({ query: merchantQuerySchema }), getSummary);

dashboardRouter.get(
  '/dashboard/revenue-chart',
  validateRequest({ query: merchantQuerySchema }),
  getRevenueChartHandler,
);

dashboardRouter.get(
  '/dashboard/risk-breakdown',
  validateRequest({ query: merchantQuerySchema }),
  getRiskBreakdownHandler,
);

dashboardRouter.get('/dashboard/activity', validateRequest({ query: merchantQuerySchema }), getActivityHandler);

dashboardRouter.get(
  '/dashboard/priority-cases',
  validateRequest({ query: priorityCasesQuerySchema }),
  getPriorityCasesHandler,
);
