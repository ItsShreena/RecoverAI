import type { IssueType, RecoveryCaseStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { getRecoveryCaseDetail } from '../services/recoveryCaseService.js';
import { resolveMerchantId } from '../services/merchantService.js';
import { analyzeRecoveryCase } from '../services/recoveryAnalysisService.js';
import { approveRecoveryCase, executeRecoveryCase } from '../services/recoveryExecutionService.js';
import { queryRevenueAtRiskCases } from '../services/revenueAtRiskService.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getRecoveryCase(req: Request, res: Response) {
  const id = String(req.params.id);
  const detail = await getRecoveryCaseDetail(id);
  if (!detail) {
    throw ApiError.notFound(`No recovery case found with id "${id}"`, 'RECOVERY_CASE_NOT_FOUND');
  }
  sendSuccess(res, detail);
}

export async function analyzeCase(req: Request, res: Response) {
  const id = String(req.params.id);
  const result = await analyzeRecoveryCase(id);
  sendSuccess(res, result);
}

export async function approveCase(req: Request, res: Response) {
  const id = String(req.params.id);
  const result = await approveRecoveryCase(id);
  sendSuccess(res, result);
}

export async function executeCase(req: Request, res: Response) {
  const id = String(req.params.id);
  const result = await executeRecoveryCase(id);
  sendSuccess(res, result);
}

export async function listRecoveryCases(req: Request, res: Response) {
  const q = req.query as Record<string, string | undefined>;
  const merchantId = await resolveMerchantId(q.merchantId);

  const result = await queryRevenueAtRiskCases({
    merchantId,
    page: q.page ? Number(q.page) : 1,
    limit: q.limit ? Number(q.limit) : 10,
    status: q.status as RecoveryCaseStatus | undefined,
    issueType: q.issueType as IssueType | undefined,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  sendSuccess(res, result);
}
