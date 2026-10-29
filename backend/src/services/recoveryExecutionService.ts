
import type { AgentPolicy, Prisma } from '@prisma/client';
import { prisma } from './db.js';
import type { Recommendation } from './aiDiagnosisService.js';
import {
  evaluateRecoveryPolicy,
  type PolicyDecision,
  type PolicyEvaluation,
} from './policyEngine.js';
import {
  retryPayment,
  sendPaymentLink,
} from './razorpayService.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Bounded recovery execution layer.
 *
 * AI (recommend-only)
 *        ↓
 * Policy Engine
 *        ↓
 * Approval Gate
 *        ↓
 * Recovery Service
 *        ↓
 * Razorpay Service
 *        ↓
 * Verification
 *        ↓
 * Audit Log
 *
 * Gemini never directly executes Razorpay actions.
 * All automated execution passes through this service.
 */

// ---------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------

type RecoveryCaseStatus =
  | 'NEW'
  | 'ANALYZING'
  | 'ACTION_READY'
  | 'WAITING_APPROVAL'
  | 'RECOVERING'
  | 'RECOVERED'
  | 'FAILED'
  | 'ESCALATED'
  | 'STOPPED';

type RecoveryActionType =
  | 'RETRY'
  | 'PAYMENT_LINK'
  | 'REMINDER'
  | 'ESCALATE';

interface CaseAction {
  id: string;
  actionType: RecoveryActionType;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
}

interface CaseForExecution {
  id: string;
  merchantId: string;
  transactionId: string;

  // Prisma Decimal — do not convert this to unknown.
  amount: Prisma.Decimal;

  status: RecoveryCaseStatus;

  recommendedAction: string | null;

  actions: CaseAction[];

  customer: {
    name: string;
    email: string;
    phone: string | null;
  };

  transaction: {
    currency: string;
    status: string;
  };
}

// ---------------------------------------------------------------------
// Recommendation → executable action
// ---------------------------------------------------------------------

const RECOMMENDATION_TO_ACTION_TYPE: Partial<
  Record<string, RecoveryActionType>
> = {
  RETRY_PAYMENT: 'RETRY',
  SEND_PAYMENT_LINK: 'PAYMENT_LINK',
};

// ---------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------

export interface ApproveRecoveryResult {
  caseId: string;
  status: RecoveryCaseStatus;
  policyDecision: PolicyDecision;
  policyReason: string;
}

export interface ExecuteRecoveryResult {
  caseId: string;
  actionId: string;
  actionType: RecoveryActionType;
  outcome: 'RECOVERED' | 'FAILED' | 'STOPPED';
  reason?: string;
  razorpay?: Record<string, unknown>;
}

// ---------------------------------------------------------------------
// Load case + policy
// ---------------------------------------------------------------------

async function loadCaseForExecution(
  caseId: string,
): Promise<{
  recoveryCase: CaseForExecution;
  policy: AgentPolicy;
}> {
  const recoveryCase =
    await prisma.recoveryCase.findUnique({
      where: {
        id: caseId,
      },

      include: {
        customer: true,
        transaction: true,
        actions: true,
      },
    });

  if (!recoveryCase) {
    throw ApiError.notFound(
      `No recovery case found with id "${caseId}"`,
      'RECOVERY_CASE_NOT_FOUND',
    );
  }

  const policy =
    await prisma.agentPolicy.findUnique({
      where: {
        merchantId: recoveryCase.merchantId,
      },
    });

  if (!policy) {
    throw ApiError.internal(
      'No agent policy configured for this merchant',
      'POLICY_NOT_CONFIGURED',
    );
  }

  return {
    recoveryCase: recoveryCase as CaseForExecution,
    policy,
  };
}

// ---------------------------------------------------------------------
// Policy evaluation helper
// ---------------------------------------------------------------------

function buildPolicyEvaluation(
  recoveryCase: CaseForExecution,
  policy: AgentPolicy,
): PolicyEvaluation {
  const retryActionCount =
    recoveryCase.actions.filter(
      (action) => action.actionType === 'RETRY',
    ).length;

  const reminderActionCount =
    recoveryCase.actions.filter(
      (action) => action.actionType === 'REMINDER',
    ).length;

  const failedActionCount =
    recoveryCase.actions.filter(
      (action) => action.status === 'FAILED',
    ).length;

  return evaluateRecoveryPolicy(
    {
      amount: Number(recoveryCase.amount),

      recommendation:
        (recoveryCase.recommendedAction ??
          'NO_ACTION') as Recommendation,

      retryActionCount,
      reminderActionCount,
      failedActionCount,
    },
    policy,
  );
}

// ---------------------------------------------------------------------
// Approval Gate
// ---------------------------------------------------------------------

/**
 * Re-verifies policy before allowing a WAITING_APPROVAL case
 * to move into an executable state.
 *
 * Merchant approval cannot bypass a policy that currently blocks
 * the recovery.
 */
export async function approveRecoveryCase(
  caseId: string,
): Promise<ApproveRecoveryResult> {
  const {
    recoveryCase,
    policy,
  } = await loadCaseForExecution(caseId);

  // Case must actually be waiting for approval.
  if (recoveryCase.status !== 'WAITING_APPROVAL') {
    throw ApiError.conflict(
      `Case is not awaiting approval (current status: ${recoveryCase.status}).`,
      'NOT_AWAITING_APPROVAL',
    );
  }

  // Re-evaluate policy using current policy settings.
  const evaluation =
    buildPolicyEvaluation(
      recoveryCase,
      policy,
    );

  // A policy block cannot be overridden by merchant approval.
  if (evaluation.decision === 'BLOCKED') {
    throw ApiError.conflict(
      `Cannot approve — policy now blocks this recovery: ${evaluation.reason}`,
      'POLICY_BLOCKED',
    );
  }

  await prisma.$transaction([
    prisma.auditLog.create({
      data: {
        recoveryCaseId: caseId,
        actor: 'MERCHANT',
        action: 'APPROVED',
        result: 'approved',

        amount:
          recoveryCase.amount,

        metadata: {
          policyDecision:
            evaluation.decision,

          policyReason:
            evaluation.reason,

          checks:
            evaluation.checks as unknown as Prisma.InputJsonValue,
        },
      },
    }),

    prisma.recoveryCase.update({
      where: {
        id: caseId,
      },

      data: {
        status: 'ACTION_READY',
      },
    }),
  ]);

  return {
    caseId,
    status: 'ACTION_READY',
    policyDecision:
      evaluation.decision,
    policyReason:
      evaluation.reason,
  };
}

// ---------------------------------------------------------------------
// Executable statuses
// ---------------------------------------------------------------------

const EXECUTABLE_STATUSES: RecoveryCaseStatus[] = [
  'ACTION_READY',
  'WAITING_APPROVAL',
];

// ---------------------------------------------------------------------
// Execute recovery
// ---------------------------------------------------------------------

/**
 * Bounded recovery execution:
 *
 * Failed payment
 *      ↓
 * Eligibility check
 *      ↓
 * Policy / approval check
 *      ↓
 * Razorpay test-mode action
 *      ↓
 * Verify result
 *      ↓
 * Update case
 *      ↓
 * Audit
 */
export async function executeRecoveryCase(
  caseId: string,
): Promise<ExecuteRecoveryResult> {
  const {
    recoveryCase,
    policy,
  } = await loadCaseForExecution(caseId);

  // -------------------------------------------------------------------
  // Check 1: Case isn't stopped
  // -------------------------------------------------------------------

  if (recoveryCase.status === 'STOPPED') {
    throw ApiError.conflict(
      'This case has been stopped by policy and cannot be executed.',
      'CASE_STOPPED',
    );
  }

  // -------------------------------------------------------------------
  // Check 2: Previous recovery doesn't already exist
  // -------------------------------------------------------------------

  if (
    recoveryCase.status === 'RECOVERED' ||
    recoveryCase.actions.some(
      (action) => action.status === 'SUCCESS',
    )
  ) {
    throw ApiError.conflict(
      'This case has already been recovered — a previous recovery action already succeeded.',
      'ALREADY_RECOVERED',
    );
  }

  // -------------------------------------------------------------------
  // Check 3: Case is executable
  // -------------------------------------------------------------------

  if (
    !EXECUTABLE_STATUSES.includes(
      recoveryCase.status,
    )
  ) {
    throw ApiError.conflict(
      `Case is not eligible for execution (current status: ${recoveryCase.status}). Analyze the case first.`,
      'CASE_NOT_ELIGIBLE',
    );
  }

  // -------------------------------------------------------------------
  // Check 4: Transaction hasn't already succeeded
  // -------------------------------------------------------------------

  if (
    recoveryCase.transaction.status === 'SUCCESS'
  ) {
    throw ApiError.conflict(
      'The underlying transaction has already succeeded.',
      'TRANSACTION_ALREADY_SUCCESS',
    );
  }

  // -------------------------------------------------------------------
  // Check 5: Recommendation must map to an executable action
  // -------------------------------------------------------------------

  const recommendation =
    recoveryCase.recommendedAction;

  const actionType =
    recommendation
      ? RECOMMENDATION_TO_ACTION_TYPE[
          recommendation
        ]
      : undefined;

  if (!actionType) {
    throw ApiError.conflict(
      `Recommended action "${recommendation ?? 'NONE'}" is not an automated Razorpay action and cannot be executed here.`,
      'ACTION_NOT_EXECUTABLE',
    );
  }

  // -------------------------------------------------------------------
  // Count previous actions
  // -------------------------------------------------------------------

  const retryActionCount =
    recoveryCase.actions.filter(
      (action) => action.actionType === 'RETRY',
    ).length;

  const reminderActionCount =
    recoveryCase.actions.filter(
      (action) => action.actionType === 'REMINDER',
    ).length;

  const failedActionCount =
    recoveryCase.actions.filter(
      (action) => action.status === 'FAILED',
    ).length;

  // -------------------------------------------------------------------
  // Check 6: Retry limit
  // -------------------------------------------------------------------

  if (
    actionType === 'RETRY' &&
    retryActionCount >= policy.maxRetries
  ) {
    throw ApiError.conflict(
      `Retry limit of ${policy.maxRetries} reached for this case.`,
      'RETRY_LIMIT_REACHED',
    );
  }

  // -------------------------------------------------------------------
  // Check 7: Fresh policy evaluation
  // -------------------------------------------------------------------

  const evaluation =
    evaluateRecoveryPolicy(
      {
        amount: Number(
          recoveryCase.amount,
        ),

        recommendation:
          recommendation as Recommendation,

        retryActionCount,
        reminderActionCount,
        failedActionCount,
      },

      policy,
    );

  // Policy always wins.
  if (evaluation.decision === 'BLOCKED') {
    throw ApiError.conflict(
      evaluation.reason,
      'POLICY_BLOCKED',
    );
  }

  // -------------------------------------------------------------------
  // Check 8: Approval gate
  // -------------------------------------------------------------------

  if (
    evaluation.decision ===
    'REQUIRES_APPROVAL'
  ) {
    const approvalLog =
      await prisma.auditLog.findFirst({
        where: {
          recoveryCaseId: caseId,
          action: 'APPROVED',
        },

        orderBy: {
          createdAt: 'desc',
        },
      });

    if (!approvalLog) {
      throw ApiError.conflict(
        'Merchant approval is required before this recovery action can be executed.',
        'APPROVAL_REQUIRED',
      );
    }
  }

  // -------------------------------------------------------------------
  // All checks passed
  // -------------------------------------------------------------------

  const action =
    await prisma.recoveryAction.create({
      data: {
        recoveryCaseId: caseId,
        actionType,
        status: 'PENDING',
      },
    });

  // Mark case as currently recovering.
  await prisma.recoveryCase.update({
    where: {
      id: caseId,
    },

    data: {
      status: 'RECOVERING',
    },
  });

  // Audit recovery start.
  await prisma.auditLog.create({
    data: {
      recoveryCaseId: caseId,
      actor: 'AGENT',
      action: 'RECOVERY_STARTED',
      result:
        actionType.toLowerCase(),

      amount:
        recoveryCase.amount,

      metadata: {
        actionId: action.id,
        actionType,
      },
    },
  });

  // -------------------------------------------------------------------
  // Execute Razorpay action
  // -------------------------------------------------------------------

  const razorpayResult =
    actionType === 'RETRY'
      ? await retryPayment({
          amount: Number(
            recoveryCase.amount,
          ),

          currency:
            recoveryCase.transaction
              .currency,

          receipt:
            `retry-${recoveryCase.transactionId}-${action.id}`.slice(
              0,
              40,
            ),

          notes: {
            recoveryCaseId: caseId,
            transactionId:
              recoveryCase.transactionId,
          },
        }).then((result) => ({
          ok: result.ok,
          reason: result.reason,

          metadata: {
            orderId: result.orderId,
            status: result.status,
          },
        }))

      : await sendPaymentLink({
          amount: Number(
            recoveryCase.amount,
          ),

          currency:
            recoveryCase.transaction
              .currency,

          description:
            `Payment recovery for transaction ${recoveryCase.transactionId}`,

          customerName:
            recoveryCase.customer.name,

          customerEmail:
            recoveryCase.customer.email,

          customerPhone:
            recoveryCase.customer.phone,

          referenceId:
            caseId,

          notes: {
            recoveryCaseId: caseId,
            transactionId:
              recoveryCase.transactionId,
          },
        }).then((result) => ({
          ok: result.ok,
          reason: result.reason,

          metadata: {
            paymentLinkId:
              result.paymentLinkId,

            shortUrl:
              result.shortUrl,

            status:
              result.status,
          },
        }));

  // -------------------------------------------------------------------
  // SUCCESS
  // -------------------------------------------------------------------

  if (razorpayResult.ok) {
    await prisma.recoveryAction.update({
      where: {
        id: action.id,
      },

      data: {
        status: 'SUCCESS',
        executedAt: new Date(),
      },
    });

    await prisma.recoveryCase.update({
      where: {
        id: caseId,
      },

      data: {
        status: 'RECOVERED',
      },
    });

    // A successful RETRY means the underlying transaction
    // is also marked successful.
    if (actionType === 'RETRY') {
      await prisma.transaction.update({
        where: {
          id: recoveryCase.transactionId,
        },

        data: {
          razorpayOrderId:
            (
              razorpayResult.metadata as {
                orderId?: string;
              }
            ).orderId,

          retryCount: {
            increment: 1,
          },

          status: 'SUCCESS',
        },
      });
    }

    // Success audit.
    await prisma.auditLog.create({
      data: {
        recoveryCaseId: caseId,
        actor: 'RAZORPAY',
        action: 'RECOVERY_SUCCEEDED',
        result: 'success',

        amount:
          recoveryCase.amount,

        metadata: {
          actionId: action.id,
          actionType,
          ...razorpayResult.metadata,
        },
      },
    });

    return {
      caseId,
      actionId: action.id,
      actionType,
      outcome: 'RECOVERED',
      razorpay:
        razorpayResult.metadata,
    };
  }

  // -------------------------------------------------------------------
  // FAILURE
  // -------------------------------------------------------------------

  await prisma.recoveryAction.update({
    where: {
      id: action.id,
    },

    data: {
      status: 'FAILED',

      reason:
        razorpayResult.reason ??
        'Unknown Razorpay failure',

      executedAt: new Date(),
    },
  });

  const newFailedCount =
    failedActionCount + 1;

  const stopping =
    newFailedCount >=
    policy.stopAfterFailures;

  const finalStatus: RecoveryCaseStatus =
    stopping
      ? 'STOPPED'
      : 'FAILED';

  await prisma.recoveryCase.update({
    where: {
      id: caseId,
    },

    data: {
      status: finalStatus,
    },
  });

  // Failure audit.
  await prisma.auditLog.create({
    data: {
      recoveryCaseId: caseId,
      actor: 'RAZORPAY',
      action: 'RECOVERY_FAILED',
      result: 'failed',

      amount:
        recoveryCase.amount,

      metadata: {
        actionId: action.id,
        actionType,
        reason:
          razorpayResult.reason,
      },
    },
  });

  // -------------------------------------------------------------------
  // Stop-after-failures policy
  // -------------------------------------------------------------------

  if (stopping) {
    await prisma.auditLog.create({
      data: {
        recoveryCaseId: caseId,
        actor: 'POLICY_ENGINE',
        action: 'RECOVERY_STOPPED',
        result: 'escalated',

        amount:
          recoveryCase.amount,

        metadata: {
          failedActionCount:
            newFailedCount,

          stopAfterFailures:
            policy.stopAfterFailures,

          note:
            'Escalating — stop-after-failures limit reached.',
        },
      },
    });
  }

  return {
    caseId,
    actionId: action.id,
    actionType,

    outcome:
      stopping
        ? 'STOPPED'
        : 'FAILED',

    reason:
      razorpayResult.reason,
  };
}
