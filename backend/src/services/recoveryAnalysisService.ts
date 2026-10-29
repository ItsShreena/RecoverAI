
import type {
  Prisma,
  RecoveryCaseStatus,
} from '@prisma/client';

import {
  diagnoseRecoveryCase,
  type DiagnosisResult,
  type Recommendation,
} from './aiDiagnosisService.js';

import { prisma } from './db.js';

import {
  evaluateRecoveryPolicy,
  type PolicyCheck,
  type PolicyDecision,
} from './policyEngine.js';

import {
  calculateRiskScore,
  estimateRecoveryProbability,
  type RiskEngineInput,
} from './riskEngine.js';

import { ApiError } from '../utils/ApiError.js';

const CLOSED_STATUSES: RecoveryCaseStatus[] = [
  'RECOVERED',
  'FAILED',
  'STOPPED',
];

export interface AnalysisResult {
  caseId: string;
  riskScore: number;
  riskFactors: string[];
  recoveryProbability: number;
  diagnosis: string;
  recommendation: Recommendation;
  reasoning: string;
  confidence: number;
  diagnosisFactors: string[];
  requiresApproval: boolean;
  diagnosisSource: 'gemini' | 'fallback';
  policyDecision: PolicyDecision;
  policyChecks: PolicyCheck[];
  policyReason: string;
  finalStatus: RecoveryCaseStatus;
}

function determineFinalStatus(
  recommendation: Recommendation,
  policyDecision: PolicyDecision,
): RecoveryCaseStatus {
  if (recommendation === 'ESCALATE') {
    return 'ESCALATED';
  }

  if (policyDecision === 'BLOCKED') {
    return 'STOPPED';
  }

  if (policyDecision === 'REQUIRES_APPROVAL') {
    return 'WAITING_APPROVAL';
  }

  return 'ACTION_READY';
}

export async function analyzeRecoveryCase(
  caseId: string,
): Promise<AnalysisResult> {
  // -------------------------------------------------------------------
  // 1. Load recovery case
  // -------------------------------------------------------------------

  const recoveryCase = await prisma.recoveryCase.findUnique({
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

  if (CLOSED_STATUSES.includes(recoveryCase.status)) {
    throw ApiError.conflict(
      `Case is already ${recoveryCase.status} and cannot be re-analyzed.`,
      'CASE_ALREADY_CLOSED',
    );
  }

  // -------------------------------------------------------------------
  // 2. Load merchant policy
  // -------------------------------------------------------------------

  const policy = await prisma.agentPolicy.findUnique({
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

  // -------------------------------------------------------------------
  // 3. Count previous recovery actions
  // -------------------------------------------------------------------

  const previousActions = recoveryCase.actions;

  const retryActionCount = previousActions.filter(
    (action) => action.actionType === 'RETRY',
  ).length;

  const reminderActionCount = previousActions.filter(
    (action) => action.actionType === 'REMINDER',
  ).length;

  const failedActionCount = previousActions.filter(
    (action) => action.status === 'FAILED',
  ).length;

  // -------------------------------------------------------------------
  // 4. Build deterministic risk-engine input
  // -------------------------------------------------------------------

  const riskInput: RiskEngineInput = {
    amount: Number(recoveryCase.amount),

    transactionCreatedAt:
      recoveryCase.transaction.createdAt,

    transactionRetryCount:
      recoveryCase.transaction.retryCount,

    issueType:
      recoveryCase.issueType,

    customerSegment:
      recoveryCase.customer.segment,

    customerSuccessfulPayments:
      recoveryCase.customer.successfulPayments,

    previousRecoveryAttempts:
      previousActions.length,
  };

  // -------------------------------------------------------------------
  // 5. Calculate risk score
  // -------------------------------------------------------------------

  const {
    score: riskScore,
    factors: riskFactors,
  } = calculateRiskScore(riskInput);

  // -------------------------------------------------------------------
  // 6. Calculate recovery probability
  // -------------------------------------------------------------------

  const recoveryProbability =
    estimateRecoveryProbability(riskInput);

  // -------------------------------------------------------------------
  // 7. Audit risk calculation
  // -------------------------------------------------------------------

  await prisma.auditLog.create({
    data: {
      recoveryCaseId: caseId,
      actor: 'AGENT',
      action: 'RISK_CALCULATED',
      result: `risk-score-${riskScore}`,
      amount: recoveryCase.amount,

      metadata: {
        riskScore,
        recoveryProbability,
        factors: riskFactors,
      },
    },
  });

  // -------------------------------------------------------------------
  // 8. Gemini diagnosis
  // -------------------------------------------------------------------
  //
  // Gemini is recommendation-only.
  // It does NOT directly execute Razorpay actions.
  //

  const diagnosis: DiagnosisResult =
    await diagnoseRecoveryCase({
      amount: Number(recoveryCase.amount),

      issueType:
        recoveryCase.issueType,

      riskScore,

      recoveryProbability,

      riskFactors,

      customerName:
        recoveryCase.customer.name,

      customerSegment:
        recoveryCase.customer.segment,

      customerSuccessfulPayments:
        recoveryCase.customer.successfulPayments,

      customerFailedPayments:
        recoveryCase.customer.failedPayments,

      transactionRetryCount:
        recoveryCase.transaction.retryCount,

      transactionFailureReason:
        recoveryCase.transaction.failureReason,
    });

  // -------------------------------------------------------------------
  // 9. Audit AI diagnosis
  // -------------------------------------------------------------------

  await prisma.auditLog.create({
    data: {
      recoveryCaseId: caseId,
      actor: 'AGENT',
      action: 'AI_DIAGNOSIS',

      result:
        diagnosis.source === 'gemini'
          ? 'diagnosed'
          : 'escalated-fallback',

      amount: recoveryCase.amount,

      metadata: {
        diagnosis: diagnosis.diagnosis,
        recommendation: diagnosis.recommendation,
        reasoning: diagnosis.reasoning,
        confidence: diagnosis.confidence,
        factors: diagnosis.factors,
        requiresApproval: diagnosis.requiresApproval,
        source: diagnosis.source,
        fallbackReason: diagnosis.fallbackReason,
      },
    },
  });

  // -------------------------------------------------------------------
  // 10. Evaluate deterministic policy
  // -------------------------------------------------------------------
  //
  // Gemini cannot override the policy engine.
  //

  const policyEvaluation =
    evaluateRecoveryPolicy(
      {
        amount: Number(recoveryCase.amount),

        recommendation:
          diagnosis.recommendation,

        retryActionCount,

        reminderActionCount,

        failedActionCount,
      },

      policy,
    );

  // -------------------------------------------------------------------
  // 11. Audit policy decision
  // -------------------------------------------------------------------

  await prisma.auditLog.create({
    data: {
      recoveryCaseId: caseId,
      actor: 'POLICY_ENGINE',
      action: 'POLICY_EVALUATED',
      result:
        policyEvaluation.decision.toLowerCase(),

      amount: recoveryCase.amount,

      metadata: {
        checks:
          policyEvaluation.checks as unknown as Prisma.InputJsonValue,

        reason:
          policyEvaluation.reason,
      },
    },
  });

  // -------------------------------------------------------------------
  // 12. Determine final case status
  // -------------------------------------------------------------------

  const finalStatus =
    determineFinalStatus(
      diagnosis.recommendation,
      policyEvaluation.decision,
    );

  // -------------------------------------------------------------------
  // 13. Save AgentDecision
  // -------------------------------------------------------------------

  const combinedReasoning =
    `${diagnosis.diagnosis} ${diagnosis.reasoning}`.trim();

  await prisma.agentDecision.create({
    data: {
      recoveryCaseId: caseId,

      recommendation:
        diagnosis.recommendation,

      confidence:
        diagnosis.confidence,

      reasoning:
        combinedReasoning,
    },
  });

  // -------------------------------------------------------------------
  // 14. Update recovery case
  // -------------------------------------------------------------------
  //
  // Important:
  // This only updates the internal recovery state.
  // It does NOT call Razorpay.
  //

  await prisma.recoveryCase.update({
    where: {
      id: caseId,
    },

    data: {
      riskScore,

      estimatedRecoveryProbability:
        recoveryProbability,

      recommendedAction:
        diagnosis.recommendation,

      status:
        finalStatus,
    },
  });

  // -------------------------------------------------------------------
  // 15. Final decision audit
  // -------------------------------------------------------------------

  await prisma.auditLog.create({
    data: {
      recoveryCaseId: caseId,
      actor: 'POLICY_ENGINE',
      action: 'FINAL_DECISION',
      result:
        finalStatus.toLowerCase(),

      amount:
        recoveryCase.amount,

      metadata: {
        finalStatus,

        recommendation:
          diagnosis.recommendation,

        policyDecision:
          policyEvaluation.decision,
      },
    },
  });

  // -------------------------------------------------------------------
  // 16. Record approval request when required
  // -------------------------------------------------------------------

  if (finalStatus === 'WAITING_APPROVAL') {
    await prisma.auditLog.create({
      data: {
        recoveryCaseId: caseId,
        actor: 'POLICY_ENGINE',
        action: 'APPROVAL_REQUESTED',
        result: 'pending',

        amount:
          recoveryCase.amount,

        metadata: {
          policyReason:
            policyEvaluation.reason,
        },
      },
    });
  }

  // -------------------------------------------------------------------
  // 17. Return complete analysis result
  // -------------------------------------------------------------------

  return {
    caseId,

    riskScore,

    riskFactors,

    recoveryProbability,

    diagnosis:
      diagnosis.diagnosis,

    recommendation:
      diagnosis.recommendation,

    reasoning:
      diagnosis.reasoning,

    confidence:
      diagnosis.confidence,

    diagnosisFactors:
      diagnosis.factors,

    requiresApproval:
      diagnosis.requiresApproval,

    diagnosisSource:
      diagnosis.source,

    policyDecision:
      policyEvaluation.decision,

    policyChecks:
      policyEvaluation.checks,

    policyReason:
      policyEvaluation.reason,

    finalStatus,
  };
}
