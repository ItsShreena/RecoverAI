import type { IssueType, RecoveryCaseStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { queryRevenueAtRiskCases, type RevenueAtRiskSortBy, type SortOrder } from '../services/revenueAtRiskService.js';
import { resolveMerchantId } from '../services/merchantService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getRevenueAtRiskCases(req: Request, res: Response) {
  const q = req.query as Record<string, string | undefined>;
  const merchantId = await resolveMerchantId(q.merchantId);

  const result = await queryRevenueAtRiskCases({
    merchantId,
    page: q.page ? Number(q.page) : 1,
    limit: q.limit ? Number(q.limit) : 10,
    search: q.search,
    status: q.status as RecoveryCaseStatus | undefined,
    issueType: q.issueType as IssueType | undefined,
    minAmount: q.minAmount ? Number(q.minAmount) : undefined,
    maxAmount: q.maxAmount ? Number(q.maxAmount) : undefined,
    sortBy: (q.sortBy as RevenueAtRiskSortBy | undefined) ?? 'createdAt',
    sortOrder: (q.sortOrder as SortOrder | undefined) ?? 'desc',
  });

  sendSuccess(res, result);
}
