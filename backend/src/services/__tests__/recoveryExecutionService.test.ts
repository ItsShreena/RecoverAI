import { beforeEach, describe, expect, it, vi } from 'vitest';

// --- Mocks -----------------------------------------------------------
// recoveryExecutionService.ts is tested in isolation: the Prisma client
// and the Razorpay service are both mocked so these tests exercise the
// approval-gate / pre-execution-check logic without a real database or
// a real network call to Razorpay (this sandbox has no route to
// api.razorpay.com or a Postgres instance).

vi.mock('../db.js', () => {
  return {
    prisma: {
      recoveryCase: { findUnique: vi.fn(), update: vi.fn() },
      agentPolicy: { findUnique: vi.fn() },
      recoveryAction: { create: vi.fn(), update: vi.fn() },
      auditLog: { create: vi.fn(), findFirst: vi.fn() },
      transaction: { update: vi.fn() },
      $transaction: vi.fn(async (ops: unknown[]) => Promise.all(ops)),
    },
  };
});

vi.mock('../razorpayService.js', () => ({
  retryPayment: vi.fn(),
  sendPaymentLink: vi.fn(),
}));

import { prisma } from '../db.js';
import { retryPayment } from '../razorpayService.js';
import { approveRecoveryCase, executeRecoveryCase } from '../recoveryExecutionService.js';
import { ApiError } from '../../utils/ApiError.js';

const mockedPrisma = prisma as unknown as {
  recoveryCase: { findUnique: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  agentPolicy: { findUnique: ReturnType<typeof vi.fn> };
  recoveryAction: { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
  auditLog: { create: ReturnType<typeof vi.fn>; findFirst: ReturnType<typeof vi.fn> };
  transaction: { update: ReturnType<typeof vi.fn> };
};

const mockedRetryPayment = retryPayment as ReturnType<typeof vi.fn>;

const BASE_POLICY = {
  id: 'policy_1',
  merchantId: 'merchant_1',
  maxRetries: 2,
  maxReminders: 2,
  maxAutoRecoveryAmount: 5000,
  approvalThreshold: 5000,
  stopAfterFailures: 2,
  humanApprovalRequired: false,
};

function buildCase(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'case_1',
    merchantId: 'merchant_1',
    transactionId: 'txn_1',
    amount: 1000,
    status: 'ACTION_READY',
    recommendedAction: 'RETRY_PAYMENT',
    actions: [] as { id: string; actionType: string; status: string }[],
    customer: { name: 'Test Customer', email: 'test@example.com', phone: '+919999999999' },
    transaction: { currency: 'INR', status: 'FAILED' },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedPrisma.recoveryAction.create.mockResolvedValue({ id: 'action_1' });
  mockedPrisma.recoveryAction.update.mockResolvedValue({});
  mockedPrisma.recoveryCase.update.mockResolvedValue({});
  mockedPrisma.auditLog.create.mockResolvedValue({});
  mockedPrisma.auditLog.findFirst.mockResolvedValue(null);
  mockedPrisma.transaction.update.mockResolvedValue({});
  mockedPrisma.agentPolicy.findUnique.mockResolvedValue({ ...BASE_POLICY });
});

describe('executeRecoveryCase', () => {
  it('1. approved recovery succeeds', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(buildCase());
    mockedRetryPayment.mockResolvedValue({ ok: true, orderId: 'order_test_1', status: 'created' });

    const result = await executeRecoveryCase('case_1');

    expect(result.outcome).toBe('RECOVERED');
    expect(mockedRetryPayment).toHaveBeenCalledTimes(1);
    expect(mockedPrisma.recoveryAction.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'SUCCESS' }) }),
    );
    expect(mockedPrisma.recoveryCase.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'RECOVERED' } }),
    );
    expect(mockedPrisma.transaction.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'SUCCESS' }) }),
    );
  });

  it('2. approval-required recovery cannot execute without approval', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(
      buildCase({ status: 'WAITING_APPROVAL' }),
    );
    mockedPrisma.agentPolicy.findUnique.mockResolvedValue({ ...BASE_POLICY, humanApprovalRequired: true });
    mockedPrisma.auditLog.findFirst.mockResolvedValue(null); // no prior APPROVED audit log

    await expect(executeRecoveryCase('case_1')).rejects.toMatchObject({
      code: 'APPROVAL_REQUIRED',
    });
    expect(mockedRetryPayment).not.toHaveBeenCalled();
  });

  it('2b. approval-required recovery executes once approval exists', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(
      buildCase({ status: 'WAITING_APPROVAL' }),
    );
    mockedPrisma.agentPolicy.findUnique.mockResolvedValue({ ...BASE_POLICY, humanApprovalRequired: true });
    mockedPrisma.auditLog.findFirst.mockResolvedValue({ id: 'audit_approved', action: 'APPROVED' });
    mockedRetryPayment.mockResolvedValue({ ok: true, orderId: 'order_test_2', status: 'created' });

    const result = await executeRecoveryCase('case_1');
    expect(result.outcome).toBe('RECOVERED');
  });

  it('3. blocked recovery cannot execute', async () => {
    // Two prior FAILED actions already meet the stop-after-failures limit —
    // policy re-evaluation at execute time must BLOCK regardless of the
    // case's stored status.
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(
      buildCase({
        actions: [
          { id: 'a1', actionType: 'RETRY', status: 'FAILED' },
          { id: 'a2', actionType: 'RETRY', status: 'FAILED' },
        ],
      }),
    );

    await expect(executeRecoveryCase('case_1')).rejects.toMatchObject({
      code: 'RETRY_LIMIT_REACHED',
    });
    expect(mockedRetryPayment).not.toHaveBeenCalled();
  });

  it('4. already recovered case cannot execute again', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(buildCase({ status: 'RECOVERED' }));

    await expect(executeRecoveryCase('case_1')).rejects.toMatchObject({
      code: 'ALREADY_RECOVERED',
    });
    expect(mockedRetryPayment).not.toHaveBeenCalled();
  });

  it('4b. a case with a prior SUCCESS action cannot execute again even if status drifted', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(
      buildCase({ actions: [{ id: 'a1', actionType: 'RETRY', status: 'SUCCESS' }] }),
    );

    await expect(executeRecoveryCase('case_1')).rejects.toMatchObject({
      code: 'ALREADY_RECOVERED',
    });
  });

  it('5. failed recovery is recorded correctly', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(buildCase());
    mockedRetryPayment.mockResolvedValue({ ok: false, reason: 'Razorpay error while creating the retry order: test failure' });

    const result = await executeRecoveryCase('case_1');

    expect(result.outcome).toBe('FAILED');
    expect(result.reason).toContain('test failure');
    expect(mockedPrisma.recoveryAction.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED' }) }),
    );
    expect(mockedPrisma.recoveryCase.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'FAILED' } }),
    );
    // Should not have escalated/stopped — only one failure, stopAfterFailures is 2.
    expect(mockedPrisma.auditLog.create).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ action: 'RECOVERY_STOPPED' }) }),
    );
  });

  it('5b. repeated failures reach the stop-after-failures limit and escalate', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(
      buildCase({ actions: [{ id: 'a1', actionType: 'RETRY', status: 'FAILED' }] }),
    );
    mockedRetryPayment.mockResolvedValue({ ok: false, reason: 'test failure #2' });

    const result = await executeRecoveryCase('case_1');

    expect(result.outcome).toBe('STOPPED');
    expect(mockedPrisma.recoveryCase.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'STOPPED' } }),
    );
    expect(mockedPrisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ action: 'RECOVERY_STOPPED' }) }),
    );
  });

  it('case that has been stopped cannot be executed', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(buildCase({ status: 'STOPPED' }));

    await expect(executeRecoveryCase('case_1')).rejects.toMatchObject({ code: 'CASE_STOPPED' });
  });

  it('a case that has not been analyzed yet is not eligible', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(buildCase({ status: 'NEW' }));

    await expect(executeRecoveryCase('case_1')).rejects.toMatchObject({ code: 'CASE_NOT_ELIGIBLE' });
  });

  it('throws 404 when the case does not exist', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(null);

    await expect(executeRecoveryCase('missing')).rejects.toBeInstanceOf(ApiError);
    await expect(executeRecoveryCase('missing')).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('approveRecoveryCase', () => {
  it('moves a WAITING_APPROVAL case to ACTION_READY and logs APPROVED', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(
      buildCase({ status: 'WAITING_APPROVAL' }),
    );
    mockedPrisma.agentPolicy.findUnique.mockResolvedValue({ ...BASE_POLICY, humanApprovalRequired: true });

    const result = await approveRecoveryCase('case_1');

    expect(result.status).toBe('ACTION_READY');
  });

  it('refuses to approve a case that policy now blocks', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(
      buildCase({
        status: 'WAITING_APPROVAL',
        actions: [
          { id: 'a1', actionType: 'RETRY', status: 'FAILED' },
          { id: 'a2', actionType: 'RETRY', status: 'FAILED' },
        ],
      }),
    );

    await expect(approveRecoveryCase('case_1')).rejects.toMatchObject({ code: 'POLICY_BLOCKED' });
  });

  it('refuses to approve a case that is not awaiting approval', async () => {
    mockedPrisma.recoveryCase.findUnique.mockResolvedValue(buildCase({ status: 'ACTION_READY' }));

    await expect(approveRecoveryCase('case_1')).rejects.toMatchObject({ code: 'NOT_AWAITING_APPROVAL' });
  });
});
