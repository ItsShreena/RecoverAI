import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../db.js', () => {
  return {
    prisma: {
      agentPolicy: { findUnique: vi.fn() },
      recoveryCase: { findMany: vi.fn() },
      auditLog: { createMany: vi.fn() },
    },
  };
});

import { prisma } from '../db.js';
import { runBatchSimulation } from '../simulationService.js';

const mockedPrisma = prisma as unknown as {
  agentPolicy: { findUnique: ReturnType<typeof vi.fn> };
  recoveryCase: { findMany: ReturnType<typeof vi.fn> };
  auditLog: { createMany: ReturnType<typeof vi.fn> };
};

const POLICY = {
  id: 'policy_1',
  merchantId: 'merchant_1',
  maxRetries: 2,
  maxReminders: 2,
  maxAutoRecoveryAmount: 5000,
  approvalThreshold: 5000,
  stopAfterFailures: 2,
  humanApprovalRequired: true, // deliberately true — simulation should still vary outcomes
};

function buildRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: `case_${Math.random().toString(36).slice(2, 8)}`,
    amount: 1000,
    status: 'ACTION_READY',
    riskScore: 40,
    estimatedRecoveryProbability: 70,
    recommendedAction: 'RETRY_PAYMENT',
    issueType: 'PAYMENT_FAILURE',
    createdAt: new Date(),
    customer: { name: 'Test Customer' },
    transaction: { id: 'txn_1', status: 'FAILED' },
    actions: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedPrisma.agentPolicy.findUnique.mockResolvedValue({ ...POLICY });
  mockedPrisma.auditLog.createMany.mockResolvedValue({ count: 0 });
});

describe('runBatchSimulation', () => {
  it('processes eligible cases and produces non-hardcoded metrics', async () => {
    const rows = [
      buildRow({ id: 'c1', amount: 500, estimatedRecoveryProbability: 90 }), // likely recovers
      buildRow({ id: 'c2', amount: 25000, recommendedAction: 'SEND_PAYMENT_LINK' }), // above approval threshold -> REQUIRES_APPROVAL
      buildRow({ id: 'c3', amount: 800, recommendedAction: 'ESCALATE' }),
      buildRow({ id: 'c4', amount: 1200, status: 'RECOVERED' }), // ineligible
    ];
    mockedPrisma.recoveryCase.findMany.mockResolvedValue(rows);

    const result = await runBatchSimulation('merchant_1', 500);

    expect(result.mode).toBe('SYNTHETIC_TEST_MODE');
    expect(result.metrics.totalCases).toBe(4);
    expect(result.metrics.totalRevenueAtRisk).toBe(500 + 25000 + 800 + 1200);
    expect(result.metrics.eligibleCases).toBe(3); // c4 excluded
    expect(result.metrics.escalatedCases).toBe(1); // c3
    expect(mockedPrisma.auditLog.createMany).toHaveBeenCalledTimes(1);
    expect(mockedPrisma.auditLog.createMany.mock.calls[0][0].data).toHaveLength(4);
  });

  it('is deterministic — running twice on the same data yields identical outcomes', async () => {
    const rows = Array.from({ length: 20 }, (_, i) =>
      buildRow({ id: `case_${i}`, amount: 100 * (i + 1), estimatedRecoveryProbability: (i * 7) % 100 }),
    );
    mockedPrisma.recoveryCase.findMany.mockResolvedValue(rows);

    const first = await runBatchSimulation('merchant_1', 500);
    const second = await runBatchSimulation('merchant_1', 500);

    expect(second.metrics.recoveredRevenue).toBe(first.metrics.recoveredRevenue);
    expect(second.cases.map((c) => c.outcome)).toEqual(first.cases.map((c) => c.outcome));
  });

  it('a case requiring approval is not attempted and appears as an exception with the expected reason', async () => {
    mockedPrisma.recoveryCase.findMany.mockResolvedValue([
      buildRow({ id: 'big', amount: 25000, recommendedAction: 'RETRY_PAYMENT' }),
    ]);

    const result = await runBatchSimulation('merchant_1', 500);

    expect(result.metrics.interventionsAttempted).toBe(0);
    expect(result.exceptions).toHaveLength(1);
    expect(result.exceptions[0]).toMatchObject({
      amount: 25000,
      reason: 'Automatic recovery blocked because merchant approval is required.',
    });
  });

  it('respects the retry limit as a BLOCKED policy outcome', async () => {
    mockedPrisma.recoveryCase.findMany.mockResolvedValue([
      buildRow({
        id: 'maxed-out',
        amount: 300,
        recommendedAction: 'RETRY_PAYMENT',
        actions: [
          { actionType: 'RETRY', status: 'FAILED' },
          { actionType: 'RETRY', status: 'FAILED' },
        ],
      }),
    ]);

    const result = await runBatchSimulation('merchant_1', 500);

    const c = result.cases[0];
    expect(c.eligible).toBe(true);
    expect(['BLOCKED', 'STOPPED']).toContain(c.outcome);
  });

  it('returns empty metrics and does not write audit rows when no policy is configured', async () => {
    mockedPrisma.agentPolicy.findUnique.mockResolvedValue(null);
    mockedPrisma.recoveryCase.findMany.mockResolvedValue([buildRow()]);

    const result = await runBatchSimulation('merchant_without_policy', 500);

    expect(result.metrics.totalCases).toBe(0);
    expect(mockedPrisma.auditLog.createMany).not.toHaveBeenCalled();
  });

  it('caps the requested limit at the maximum and defaults to 500', async () => {
    mockedPrisma.recoveryCase.findMany.mockResolvedValue([]);

    await runBatchSimulation('merchant_1', 999999);
    expect(mockedPrisma.recoveryCase.findMany.mock.calls[0][0].take).toBe(2000);

    await runBatchSimulation('merchant_1', 0);
    expect(mockedPrisma.recoveryCase.findMany.mock.calls[1][0].take).toBe(500);
  });
});
