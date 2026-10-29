import { Router } from 'express';
import { z } from 'zod';
import {
  analyzeCase,
  approveCase,
  executeCase,
  getRecoveryCase,
  listRecoveryCases,
} from '../controllers/recoveryCaseController.js';
import { validateRequest } from '../utils/validateRequest.js';

export const recoveryCaseRouter = Router();

const listQuerySchema = z.object({
  merchantId: z.string().min(1).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z
    .enum(['NEW', 'ANALYZING', 'ACTION_READY', 'WAITING_APPROVAL', 'RECOVERING', 'RECOVERED', 'FAILED', 'ESCALATED', 'STOPPED'])
    .optional(),
  issueType: z.enum(['PAYMENT_FAILURE', 'CHECKOUT_ABANDONMENT', 'SUBSCRIPTION_FAILURE', 'OVERDUE_RECEIVABLE']).optional(),
});

const detailParamsSchema = z.object({
  id: z.string().min(1),
});

// List route registered before the dynamic :id route so "recovery-cases" as
// a literal path segment never gets swallowed by the :id param.
recoveryCaseRouter.get('/recovery-cases', validateRequest({ query: listQuerySchema }), listRecoveryCases);
recoveryCaseRouter.get('/recovery-cases/:id', validateRequest({ params: detailParamsSchema }), getRecoveryCase);
recoveryCaseRouter.post('/recovery-cases/:id/analyze', validateRequest({ params: detailParamsSchema }), analyzeCase);
recoveryCaseRouter.post('/recovery-cases/:id/approve', validateRequest({ params: detailParamsSchema }), approveCase);
recoveryCaseRouter.post('/recovery-cases/:id/execute', validateRequest({ params: detailParamsSchema }), executeCase);
