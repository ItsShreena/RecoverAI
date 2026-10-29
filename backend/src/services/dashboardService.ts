
import type { IssueType, Prisma, RecoveryCaseStatus } from '@prisma/client';
import { prisma } from './db.js';
import type {
  ActivityEvent,
  DashboardSummary,
  PriorityCase,
  RevenueChartPoint,
  RiskBreakdownItem,
} from '../types/dashboard.js';

/** Statuses that represent revenue still genuinely "at risk" (not yet won or lost). */
const AT_RISK_STATUSES: RecoveryCaseStatus[] = [
  'NEW',
  'ANALYZING',
  'ACTION_READY',
  'WAITING_APPROVAL',
  'RECOVERING',
  'ESCALATED',
];

/** Active cases specifically — at-risk statuses minus ESCALATED. */
const ACTIVE_STATUSES: RecoveryCaseStatus[] = [
  'NEW',
  'ANALYZING',
  'ACTION_READY',
  'WAITING_APPROVAL',
  'RECOVERING',
];

const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  PAYMENT_FAILURE: 'Payment failures',
  CHECKOUT_ABANDONMENT: 'Checkout abandonment',
  SUBSCRIPTION_FAILURE: 'Subscription failures',
  OVERDUE_RECEIVABLE: 'Overdue receivables',
};

/** Requested display order. */
const ISSUE_TYPE_ORDER: IssueType[] = [
  'PAYMENT_FAILURE',
  'CHECKOUT_ABANDONMENT',
  'SUBSCRIPTION_FAILURE',
  'OVERDUE_RECEIVABLE',
];

function toNumber(
  value: Prisma.Decimal | number | null | undefined,
): number {
  return value === null || value === undefined ? 0 : Number(value);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

// ---------------------------------------------------------------------
// 1. Summary
// ---------------------------------------------------------------------

export async function getDashboardSummary(
  merchantId: string,
): Promise<DashboardSummary> {
  const [
    atRiskAgg,
    recoveredAgg,
    failedAgg,
    stoppedAgg,
    activeCases,
    escalatedCases,
    totalTransactions,
  ] = await Promise.all([
    prisma.recoveryCase.aggregate({
      where: {
        merchantId,
        status: { in: AT_RISK_STATUSES },
      },
      _sum: {
        amount: true,
      },
    }),

    prisma.recoveryCase.aggregate({
      where: {
        merchantId,
        status: 'RECOVERED',
      },
      _sum: {
        amount: true,
      },
    }),

    prisma.recoveryCase.aggregate({
      where: {
        merchantId,
        status: 'FAILED',
      },
      _sum: {
        amount: true,
      },
    }),

    prisma.recoveryCase.aggregate({
      where: {
        merchantId,
        status: 'STOPPED',
      },
      _sum: {
        amount: true,
      },
    }),

    prisma.recoveryCase.count({
      where: {
        merchantId,
        status: { in: ACTIVE_STATUSES },
      },
    }),

    prisma.recoveryCase.count({
      where: {
        merchantId,
        status: 'ESCALATED',
      },
    }),

    prisma.transaction.count({
      where: {
        merchantId,
      },
    }),
  ]);

  const revenueAtRisk = toNumber(atRiskAgg._sum.amount);
  const recoveredRevenue = toNumber(recoveredAgg._sum.amount);
  const failedRevenue = toNumber(failedAgg._sum.amount);
  const stoppedRevenue = toNumber(stoppedAgg._sum.amount);

  // Every rupee that has entered the recovery pipeline.
  const totalCaseRevenue =
    revenueAtRisk +
    recoveredRevenue +
    failedRevenue +
    stoppedRevenue;

  const recoveryRate =
    totalCaseRevenue > 0
      ? round1((recoveredRevenue / totalCaseRevenue) * 100)
      : 0;

  return {
    revenueAtRisk,
    recoveredRevenue,
    recoveryRate,
    activeCases,
    escalatedCases,
    totalTransactions,
  };
}

// ---------------------------------------------------------------------
// 2. Revenue chart — last 7 days
// ---------------------------------------------------------------------

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function getRevenueChart(
  merchantId: string,
): Promise<RevenueChartPoint[]> {
  const today = new Date();

  today.setHours(0, 0, 0, 0);

  const start = new Date(today);

  // Today + previous 6 days = 7 days.
  start.setDate(start.getDate() - 6);

  const [newCases, recoveredCases] = await Promise.all([
    prisma.recoveryCase.findMany({
      where: {
        merchantId,
        createdAt: {
          gte: start,
        },
      },
      select: {
        amount: true,
        createdAt: true,
      },
    }),

    prisma.recoveryCase.findMany({
      where: {
        merchantId,
        status: 'RECOVERED',
        updatedAt: {
          gte: start,
        },
      },
      select: {
        amount: true,
        updatedAt: true,
      },
    }),
  ]);

  const atRiskByDay = new Map<string, number>();

  for (const recoveryCase of newCases) {
    const key = dateKey(recoveryCase.createdAt);

    atRiskByDay.set(
      key,
      (atRiskByDay.get(key) ?? 0) +
        toNumber(recoveryCase.amount),
    );
  }

  const recoveredByDay = new Map<string, number>();

  for (const recoveryCase of recoveredCases) {
    const key = dateKey(recoveryCase.updatedAt);

    recoveredByDay.set(
      key,
      (recoveredByDay.get(key) ?? 0) +
        toNumber(recoveryCase.amount),
    );
  }

  const points: RevenueChartPoint[] = [];

  for (let i = 0; i < 7; i += 1) {
    const day = new Date(start);

    day.setDate(day.getDate() + i);

    const key = dateKey(day);

    points.push({
      date: key,
      revenueAtRisk: atRiskByDay.get(key) ?? 0,
      revenueRecovered: recoveredByDay.get(key) ?? 0,
    });
  }

  return points;
}

// ---------------------------------------------------------------------
// 3. Risk breakdown
// ---------------------------------------------------------------------

export async function getRiskBreakdown(
  merchantId: string,
): Promise<RiskBreakdownItem[]> {
  const grouped = await prisma.recoveryCase.groupBy({
    by: ['issueType'],
    where: {
      merchantId,
      status: {
        in: AT_RISK_STATUSES,
      },
    },
    _sum: {
      amount: true,
    },
    _count: {
      _all: true,
    },
  });

  const byIssueType = new Map(
    grouped.map((row) => [row.issueType, row]),
  );

  const totalAmount = grouped.reduce(
    (sum, row) => sum + toNumber(row._sum.amount),
    0,
  );

  return ISSUE_TYPE_ORDER.map((issueType) => {
    const row = byIssueType.get(issueType);

    const amountAtRisk = toNumber(row?._sum.amount);

    return {
      issueType,
      label: ISSUE_TYPE_LABELS[issueType],
      caseCount: row?._count._all ?? 0,
      amountAtRisk,
      percentage:
        totalAmount > 0
          ? round1((amountAtRisk / totalAmount) * 100)
          : 0,
    };
  });
}

// ---------------------------------------------------------------------
// 4. Activity feed
// ---------------------------------------------------------------------

export async function getRecentActivity(
  merchantId: string,
  limit = 10,
): Promise<ActivityEvent[]> {
  const events = await prisma.auditLog.findMany({
    where: {
      recoveryCase: {
        merchantId,
      },
    },

    orderBy: {
      createdAt: 'desc',
    },

    take: limit,

    select: {
      createdAt: true,
      actor: true,
      action: true,
      amount: true,
      recoveryCaseId: true,
      result: true,
    },
  });

  return events.map((event) => ({
    timestamp: event.createdAt.toISOString(),
    actor: event.actor,
    action: event.action,
    amount:
      event.amount === null
        ? null
        : toNumber(event.amount),
    caseId: event.recoveryCaseId,
    result: event.result,
  }));
}

// ---------------------------------------------------------------------
// 5. Priority cases
// ---------------------------------------------------------------------

export async function getPriorityCases(
  merchantId: string,
  limit = 5,
): Promise<PriorityCase[]> {
  const cases = await prisma.recoveryCase.findMany({
    where: {
      merchantId,
      status: {
        in: AT_RISK_STATUSES,
      },
    },

    orderBy: [
      {
        riskScore: 'desc',
      },
      {
        amount: 'desc',
      },
    ],

    take: limit,

    include: {
      customer: {
        select: {
          name: true,
        },
      },
    },
  });

  return cases.map((recoveryCase) => ({
    id: recoveryCase.id,
    customer: recoveryCase.customer.name,
    amount: toNumber(recoveryCase.amount),
    issueType: recoveryCase.issueType,
    riskScore: recoveryCase.riskScore,
    recoveryProbability:
      recoveryCase.estimatedRecoveryProbability,
    recommendedAction:
      recoveryCase.recommendedAction,
    status: recoveryCase.status,
  }));
}