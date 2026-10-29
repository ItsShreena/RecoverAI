import type { IssueType, Prisma, RecoveryCaseStatus } from '@prisma/client';
import { prisma } from './db.js';

export type RevenueAtRiskSortBy = 'amount' | 'riskScore' | 'recoveryProbability' | 'createdAt';
export type SortOrder = 'asc' | 'desc';

export interface RevenueAtRiskQuery {
  merchantId: string;
  page: number;
  limit: number;
  search?: string;
  status?: RecoveryCaseStatus;
  issueType?: IssueType;
  minAmount?: number;
  maxAmount?: number;
  sortBy: RevenueAtRiskSortBy;
  sortOrder: SortOrder;
}

export interface RevenueAtRiskCase {
  id: string;
  customer: string;
  transactionId: string;
  amount: number;
  issueType: IssueType;
  riskScore: number;
  recoveryProbability: number;
  recommendedAction: string | null;
  status: RecoveryCaseStatus;
  createdAt: string;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function toNumber(value: Prisma.Decimal | number): number {
  return Number(value);
}

const SORT_COLUMN: Record<RevenueAtRiskSortBy, string> = {
  amount: 'amount',
  riskScore: 'riskScore',
  recoveryProbability: 'estimatedRecoveryProbability',
  createdAt: 'createdAt',
};

export async function queryRevenueAtRiskCases(
  query: RevenueAtRiskQuery,
): Promise<{ cases: RevenueAtRiskCase[]; pagination: Pagination }> {
  const where: Prisma.RecoveryCaseWhereInput = {
    merchantId: query.merchantId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.issueType ? { issueType: query.issueType } : {}),
    ...(query.minAmount !== undefined || query.maxAmount !== undefined
      ? {
          amount: {
            ...(query.minAmount !== undefined ? { gte: query.minAmount } : {}),
            ...(query.maxAmount !== undefined ? { lte: query.maxAmount } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { customer: { name: { contains: query.search, mode: 'insensitive' } } },
            { transactionId: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const orderBy = { [SORT_COLUMN[query.sortBy]]: query.sortOrder };
  const skip = (query.page - 1) * query.limit;

  const [rows, total] = (await Promise.all([
    prisma.recoveryCase.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      include: { customer: { select: { name: true } }, transaction: { select: { id: true } } },
    }),
    prisma.recoveryCase.count({ where }),
  ])) as [
    {
      id: string;
      amount: Prisma.Decimal;
      issueType: IssueType;
      riskScore: number;
      estimatedRecoveryProbability: number;
      recommendedAction: string | null;
      status: RecoveryCaseStatus;
      createdAt: Date;
      customer: { name: string };
      transaction: { id: string };
    }[],
    number,
  ];

  const cases: RevenueAtRiskCase[] = rows.map((row) => ({
    id: row.id,
    customer: row.customer.name,
    transactionId: row.transaction.id,
    amount: toNumber(row.amount),
    issueType: row.issueType,
    riskScore: row.riskScore,
    recoveryProbability: row.estimatedRecoveryProbability,
    recommendedAction: row.recommendedAction,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    cases,
    pagination: {
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}
