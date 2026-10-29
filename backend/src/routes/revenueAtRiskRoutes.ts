import { Router } from 'express';
import { z } from 'zod';
import { getRevenueAtRiskCases } from '../controllers/revenueAtRiskController.js';
import { validateRequest } from '../utils/validateRequest.js';

export const revenueAtRiskRouter = Router();

const querySchema = z.object({
  merchantId: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().min(1).optional(),
  status: z
    .enum(['NEW', 'ANALYZING', 'ACTION_READY', 'WAITING_APPROVAL', 'RECOVERING', 'RECOVERED', 'FAILED', 'ESCALATED', 'STOPPED'])
    .optional(),
  issueType: z.enum(['PAYMENT_FAILURE', 'CHECKOUT_ABANDONMENT', 'SUBSCRIPTION_FAILURE', 'OVERDUE_RECEIVABLE']).optional(),
  minAmount: z.coerce.number().min(0).optional(),
  maxAmount: z.coerce.number().min(0).optional(),
  sortBy: z.enum(['amount', 'riskScore', 'recoveryProbability', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

revenueAtRiskRouter.get('/revenue-at-risk', validateRequest({ query: querySchema }), getRevenueAtRiskCases);
