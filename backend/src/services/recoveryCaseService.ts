import { prisma } from './db.js';
import type {
  CaseDetailAction,
  CaseDetailAuditEvent,
  CaseDetailDecision,
  CaseDetailResponse,
} from '../types/recoveryCase.js';

function toNumber(value: unknown): number {
  return value === null || value === undefined ? 0 : Number(value);
}

export async function getRecoveryCaseDetail(id: string): Promise<CaseDetailResponse | null> {
  const recoveryCase = (await prisma.recoveryCase.findUnique({
    where: { id },
    include: {
      customer: true,
      transaction: true,
      actions: true,
      agentDecisions: true,
      auditLogs: true,
    },
  })) as {
    id: string;
    amount: unknown;
    issueType: string;
    riskScore: number;
    estimatedRecoveryProbability: number;
    recommendedAction: string | null;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    customer: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
      segment: string;
      totalPayments: number;
      successfulPayments: number;
      failedPayments: number;
      averageOrderValue: unknown;
      createdAt: Date;
    };
    transaction: {
      id: string;
      amount: unknown;
      currency: string;
      status: string;
      issueType: string | null;
      razorpayPaymentId: string | null;
      razorpayOrderId: string | null;
      failureReason: string | null;
      retryCount: number;
      createdAt: Date;
    };
    actions: { id: string; actionType: string; status: string; reason: string | null; executedAt: Date | null }[];
    agentDecisions: { id: string; recommendation: string; confidence: number; reasoning: string; createdAt: Date }[];
    auditLogs: {
      id: string;
      actor: string;
      action: string;
      result: string;
      amount: unknown;
      metadata: unknown;
      createdAt: Date;
    }[];
  } | null;

  if (!recoveryCase) return null;

  const previousActions: CaseDetailAction[] = recoveryCase.actions.map((a) => ({
    id: a.id,
    actionType: a.actionType,
    status: a.status,
    reason: a.reason,
    executedAt: a.executedAt ? a.executedAt.toISOString() : null,
  }));

  const agentDecisions: CaseDetailDecision[] = recoveryCase.agentDecisions
    .slice()
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((d) => ({
      id: d.id,
      recommendation: d.recommendation,
      confidence: d.confidence,
      reasoning: d.reasoning,
      createdAt: d.createdAt.toISOString(),
    }));

  const auditTimeline: CaseDetailAuditEvent[] = recoveryCase.auditLogs
    .slice()
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((log) => ({
      id: log.id,
      actor: log.actor,
      action: log.action,
      result: log.result,
      amount: log.amount === null ? null : toNumber(log.amount),
      metadata: log.metadata,
      createdAt: log.createdAt.toISOString(),
    }));

  return {
    case: {
      id: recoveryCase.id,
      amount: toNumber(recoveryCase.amount),
      issueType: recoveryCase.issueType,
      riskScore: recoveryCase.riskScore,
      recoveryProbability: recoveryCase.estimatedRecoveryProbability,
      recommendedAction: recoveryCase.recommendedAction,
      status: recoveryCase.status,
      createdAt: recoveryCase.createdAt.toISOString(),
      updatedAt: recoveryCase.updatedAt.toISOString(),
    },
    customer: {
      id: recoveryCase.customer.id,
      name: recoveryCase.customer.name,
      email: recoveryCase.customer.email,
      phone: recoveryCase.customer.phone,
      segment: recoveryCase.customer.segment,
      totalPayments: recoveryCase.customer.totalPayments,
      successfulPayments: recoveryCase.customer.successfulPayments,
      failedPayments: recoveryCase.customer.failedPayments,
      averageOrderValue: toNumber(recoveryCase.customer.averageOrderValue),
      createdAt: recoveryCase.customer.createdAt.toISOString(),
    },
    transaction: {
      id: recoveryCase.transaction.id,
      amount: toNumber(recoveryCase.transaction.amount),
      currency: recoveryCase.transaction.currency,
      status: recoveryCase.transaction.status,
      issueType: recoveryCase.transaction.issueType,
      razorpayPaymentId: recoveryCase.transaction.razorpayPaymentId,
      razorpayOrderId: recoveryCase.transaction.razorpayOrderId,
      failureReason: recoveryCase.transaction.failureReason,
      retryCount: recoveryCase.transaction.retryCount,
      createdAt: recoveryCase.transaction.createdAt.toISOString(),
    },
    previousActions,
    agentDecisions,
    auditTimeline,
  };
}
