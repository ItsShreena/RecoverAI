
import type {
  AgentPolicy,
  IssueType,
  Prisma,
} from '@prisma/client';
import { prisma } from './db.js';
import type { Recommendation } from './aiDiagnosisService.js';
import {
  evaluateRecoveryPolicy,
  type PolicyDecision,
} from './policyEngine.js';

/**
 * Phase 16 — Batch Recovery Simulation.
 *
 * SYNTHETIC TEST MODE.
 *
 * This module:
 *   - never calls Gemini;
 *   - never calls Razorpay;
 *   - never mutates RecoveryCase/Transaction/RecoveryAction state;
 *   - only appends AuditLog rows;
 *   - produces deterministic results for the same seeded case data.
 */

const SIMULATION_DEFAULT_LIMIT = 500;
const SIMULATION_MAX_LIMIT = 2000;
const EXCEPTIONS_LIMIT = 30;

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

type InterventionType =
  | 'RETRY_PAYMENT'
  | 'SEND_PAYMENT_LINK'
  | 'SEND_REMINDER'
  | 'NONE';

type SimulationOutcome =
  | 'RECOVERED'
  | 'FAILED'
  | 'STOPPED'
  | 'ESCALATED'
  | 'REQUIRES_APPROVAL'
  | 'BLOCKED'
  | 'NO_ACTION'
  | 'NOT_ELIGIBLE';

interface SimulationCaseAction {
  actionType: string;
  status: string;
}

interface SimulationCaseRow {
  id: string;
  amount: unknown;
  status: RecoveryCaseStatus;
  riskScore: number;
  estimatedRecoveryProbability: number;
  recommendedAction: string | null;
  issueType: IssueType;
  createdAt: Date;

  customer: {
    name: string;
  };

  transaction: {
    id: string;
    status: string;
  };

  actions: SimulationCaseAction[];
}

export interface SimulationCaseResult {
  caseId: string;
  customer: string;
  amount: number;
  issueType: IssueType;
  riskScore: number;
  recoveryProbability: number;
  eligible: boolean;
  recommendation: Recommendation;
  intervention: InterventionType;
  policyDecision: PolicyDecision | 'NOT_APPLICABLE';
  outcome: SimulationOutcome;
  reason: string;
  nextStep: string;
}

export interface SimulationExceptionCase {
  caseId: string;
  customer: string;
  amount: number;
  reason: string;
  recommendedNextStep: string;
}

export interface SimulationMetrics {
  totalCases: number;
  totalRevenueAtRisk: number;
  eligibleCases: number;
  interventionsAttempted: number;
  recoveredRevenue: number;
  recoveryRate: number;
  failedRecoveries: number;
  escalatedCases: number;
  stoppedCases: number;
  unresolvedRevenue: number;
}

export interface SimulationRunResult {
  runId: string;
  mode: 'SYNTHETIC_TEST_MODE';
  processedAt: string;
  requestedLimit: number;
  metrics: SimulationMetrics;
  exceptions: SimulationExceptionCase[];
  cases: SimulationCaseResult[];
  notes: string[];
}

export function resolveSimulationLimit(
  rawLimit: number | undefined,
): number {
  if (!rawLimit) {
    return SIMULATION_DEFAULT_LIMIT;
  }

  return Math.min(
    SIMULATION_MAX_LIMIT,
    Math.max(1, Math.floor(rawLimit)),
  );
}

/**
 * Cheap, dependency-free deterministic 0-99 roll from a string seed.
 *
 * Uses FNV-1a.
 *
 * Same input always produces the same output.
 * This is used only for simulation outcome generation.
 */
function deterministicRoll(seed: string): number {
  let hash = 0x811c9dc5;

  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return Math.abs(hash) % 100;
}

/**
 * Diagnose fallback.
 *
 * Used only when a case has no stored recommendedAction.
 *
 * This intentionally does not call Gemini because the batch simulation
 * should remain deterministic, fast, and free of external API calls.
 */
function deriveSyntheticRecommendation(
  row: SimulationCaseRow,
  amount: number,
  policy: AgentPolicy,
): Recommendation {
  if (
    row.riskScore >= 80 &&
    row.estimatedRecoveryProbability < 25
  ) {
    return 'ESCALATE';
  }

  if (amount <= 0) {
    return 'NO_ACTION';
  }

  if (row.issueType === 'CHECKOUT_ABANDONMENT') {
    return 'SEND_REMINDER';
  }

  if (
    row.estimatedRecoveryProbability < 35 &&
    amount > Number(policy.approvalThreshold)
  ) {
    return 'ESCALATE';
  }

  return 'RETRY_PAYMENT';
}

const RECOMMENDATION_TO_INTERVENTION: Record<
  Recommendation,
  InterventionType
> = {
  RETRY_PAYMENT: 'RETRY_PAYMENT',
  SEND_PAYMENT_LINK: 'SEND_PAYMENT_LINK',
  SEND_REMINDER: 'SEND_REMINDER',
  ESCALATE: 'NONE',
  NO_ACTION: 'NONE',
};

/**
 * Synthetic Test Mode evaluates the same policy guardrails as the
 * production policy engine.
 *
 * The only intentional difference is that the unattended simulation
 * disables the blanket humanApprovalRequired switch. Amount-based
 * approval thresholds are still enforced by the policy engine.
 */
function buildSyntheticPolicy(policy: AgentPolicy): AgentPolicy {
  return {
    ...policy,
    humanApprovalRequired: false,
  };
}

function reasonAndNextStep(
  outcome: SimulationOutcome,
  policyReason: string,
): {
  reason: string;
  nextStep: string;
} {
  switch (outcome) {
    case 'REQUIRES_APPROVAL':
      return {
        reason:
          'Automatic recovery blocked because merchant approval is required.',
        nextStep:
          'Review and approve from the Recovery Case detail view.',
      };

    case 'ESCALATED':
      return {
        reason:
          'The AI diagnosis recommended escalation to a human specialist.',
        nextStep:
          'Escalate to a human agent for manual review.',
      };

    case 'STOPPED':
      return {
        reason:
          'Recovery attempts stopped after repeated failures, per policy.',
        nextStep:
          'Escalate to a human agent — automatic retries are exhausted.',
      };

    case 'FAILED':
      return {
        reason:
          'Simulated recovery attempt did not succeed.',
        nextStep:
          'Queue for another automated attempt on the next cycle.',
      };

    case 'BLOCKED':
      return {
        reason: policyReason,
        nextStep:
          'Adjust agent policy limits or handle manually.',
      };

    case 'NOT_ELIGIBLE':
      return {
        reason:
          'Case is already resolved or permanently stopped.',
        nextStep: 'No action needed.',
      };

    default:
      return {
        reason: policyReason,
        nextStep: 'No action needed.',
      };
  }
}

export async function runBatchSimulation(
  merchantId: string,
  requestedLimit: number,
): Promise<SimulationRunResult> {
  const limit = resolveSimulationLimit(requestedLimit);

  const runId = `sim_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  const processedAt = new Date();

  const policy = await prisma.agentPolicy.findUnique({
    where: {
      merchantId,
    },
  });

  if (!policy) {
    return {
      runId,
      mode: 'SYNTHETIC_TEST_MODE',
      processedAt: processedAt.toISOString(),
      requestedLimit: limit,
      metrics: emptyMetrics(),
      exceptions: [],
      cases: [],
      notes: [
        'No agent policy is configured for this merchant — nothing was processed.',
      ],
    };
  }

  const syntheticPolicy = buildSyntheticPolicy(policy);

  const rows = (await prisma.recoveryCase.findMany({
    where: {
      merchantId,
    },

    orderBy: {
      createdAt: 'desc',
    },

    take: limit,

    include: {
      customer: {
        select: {
          name: true,
        },
      },

      transaction: {
        select: {
          id: true,
          status: true,
        },
      },

      actions: {
        select: {
          actionType: true,
          status: true,
        },
      },
    },
  })) as unknown as SimulationCaseRow[];

  const cases: SimulationCaseResult[] = [];

  /**
   * Prisma JSON fields require Prisma.InputJsonValue.
   *
   * This is the important TypeScript fix for the previous error:
   *
   * Record<string, unknown>
   *       ↓
   * Prisma.InputJsonValue
   */
  const auditRows: {
    recoveryCaseId: string;
    actor: 'AGENT';
    action: string;
    result: string;
    amount: number;
    metadata: Prisma.InputJsonValue;
  }[] = [];

  let totalRevenueAtRisk = 0;
  let eligibleCases = 0;
  let interventionsAttempted = 0;
  let recoveredRevenue = 0;
  let failedRecoveries = 0;
  let escalatedCases = 0;
  let stoppedCases = 0;
  let unresolvedRevenue = 0;

  for (const row of rows) {
    const amount = Number(row.amount);

    totalRevenueAtRisk += amount;

    /**
     * Step 1:
     * Detect whether the case is still eligible for recovery.
     */
    const eligible =
      row.transaction.status !== 'SUCCESS' &&
      row.status !== 'RECOVERED' &&
      row.status !== 'STOPPED';

    if (!eligible) {
      const {
        reason,
        nextStep,
      } = reasonAndNextStep(
        'NOT_ELIGIBLE',
        '',
      );

      cases.push({
        caseId: row.id,
        customer: row.customer.name,
        amount,
        issueType: row.issueType,
        riskScore: row.riskScore,
        recoveryProbability:
          row.estimatedRecoveryProbability,
        eligible: false,
        recommendation: 'NO_ACTION',
        intervention: 'NONE',
        policyDecision: 'NOT_APPLICABLE',
        outcome: 'NOT_ELIGIBLE',
        reason,
        nextStep,
      });

      auditRows.push({
        recoveryCaseId: row.id,
        actor: 'AGENT',
        action: 'SIMULATION_PROCESSED',
        result: 'not_eligible',
        amount,

        metadata: {
          runId,
          simulated: true,
          outcome: 'NOT_ELIGIBLE',
          reason,
          nextStep,
        },
      });

      continue;
    }

    eligibleCases += 1;

    /**
     * Step 2:
     * Calculate action history.
     */
    const retryActionCount = row.actions.filter(
      (action) => action.actionType === 'RETRY',
    ).length;

    const reminderActionCount = row.actions.filter(
      (action) => action.actionType === 'REMINDER',
    ).length;

    const failedActionCount = row.actions.filter(
      (action) => action.status === 'FAILED',
    ).length;

    /**
     * Step 3:
     * Diagnose.
     *
     * Reuse the stored recommendation where available.
     * Otherwise use the deterministic local fallback.
     */
    const recommendation: Recommendation =
      (row.recommendedAction as Recommendation | null) ??
      deriveSyntheticRecommendation(
        row,
        amount,
        policy,
      );

    /**
     * Step 4:
     * Evaluate the real production policy engine.
     */
    const evaluation = evaluateRecoveryPolicy(
      {
        amount,
        recommendation,
        retryActionCount,
        reminderActionCount,
        failedActionCount,
      },
      syntheticPolicy,
    );

    /**
     * Step 5:
     * Convert recommendation into an intervention.
     */
    const intervention =
      RECOMMENDATION_TO_INTERVENTION[
        recommendation
      ];

    let outcome: SimulationOutcome;
    let reason: string;
    let nextStep: string;

    /**
     * Explicit escalation recommendation.
     */
    if (recommendation === 'ESCALATE') {
      outcome = 'ESCALATED';

      escalatedCases += 1;
      unresolvedRevenue += amount;

      ({
        reason,
        nextStep,
      } = reasonAndNextStep(
        outcome,
        evaluation.reason,
      ));
    }

    /**
     * AI says there is no action to perform.
     */
    else if (recommendation === 'NO_ACTION') {
      outcome = 'NO_ACTION';

      ({
        reason,
        nextStep,
      } = reasonAndNextStep(
        outcome,
        evaluation.reason,
      ));
    }

    /**
     * Policy blocked the action.
     */
    else if (evaluation.decision === 'BLOCKED') {
      outcome = 'BLOCKED';

      unresolvedRevenue += amount;

      ({
        reason,
        nextStep,
      } = reasonAndNextStep(
        outcome,
        evaluation.reason,
      ));
    }

    /**
     * Policy requires human approval.
     */
    else if (
      evaluation.decision === 'REQUIRES_APPROVAL'
    ) {
      outcome = 'REQUIRES_APPROVAL';

      unresolvedRevenue += amount;

      ({
        reason,
        nextStep,
      } = reasonAndNextStep(
        outcome,
        evaluation.reason,
      ));
    }

    /**
     * APPROVED and executable.
     *
     * We simulate the recovery result deterministically.
     */
    else {
      interventionsAttempted += 1;

      const roll = deterministicRoll(
        `${row.id}:${intervention}`,
      );

      const succeeded =
        roll < row.estimatedRecoveryProbability;

      if (succeeded) {
        outcome = 'RECOVERED';

        recoveredRevenue += amount;

        reason =
          'Simulated recovery succeeded in Razorpay test-mode conditions.';

        nextStep = 'No action needed.';
      } else {
        const newFailedCount =
          failedActionCount + 1;

        const stopping =
          newFailedCount >=
          policy.stopAfterFailures;

        outcome = stopping
          ? 'STOPPED'
          : 'FAILED';

        unresolvedRevenue += amount;

        if (stopping) {
          stoppedCases += 1;
        } else {
          failedRecoveries += 1;
        }

        ({
          reason,
          nextStep,
        } = reasonAndNextStep(
          outcome,
          evaluation.reason,
        ));
      }
    }

    cases.push({
      caseId: row.id,
      customer: row.customer.name,
      amount,
      issueType: row.issueType,
      riskScore: row.riskScore,
      recoveryProbability:
        row.estimatedRecoveryProbability,
      eligible: true,
      recommendation,
      intervention,
      policyDecision: evaluation.decision,
      outcome,
      reason,
      nextStep,
    });

    /**
     * Store a real audit record for the simulation.
     *
     * evaluation.checks is explicitly converted to Prisma's
     * JSON-compatible input type.
     */
    auditRows.push({
      recoveryCaseId: row.id,
      actor: 'AGENT',
      action: 'SIMULATION_PROCESSED',
      result: outcome.toLowerCase(),
      amount,

      metadata: {
        runId,
        simulated: true,
        recommendation,
        intervention,
        policyDecision: evaluation.decision,

        policyChecks:
          evaluation.checks as unknown as Prisma.InputJsonValue,

        outcome,
        reason,
        nextStep,
      },
    });
  }

  /**
   * Step 7:
   * Record all audit events in one batch.
   */
  if (auditRows.length > 0) {
    await prisma.auditLog.createMany({
      data: auditRows,
    });
  }

  /**
   * Exceptions:
   * Keep the highest-value unresolved cases first.
   */
  const exceptions: SimulationExceptionCase[] =
    cases
      .filter(
        (simulationCase) =>
          simulationCase.eligible &&
          simulationCase.outcome !== 'RECOVERED' &&
          simulationCase.outcome !== 'NO_ACTION',
      )
      .sort(
        (a, b) => b.amount - a.amount,
      )
      .slice(0, EXCEPTIONS_LIMIT)
      .map((simulationCase) => ({
        caseId: simulationCase.caseId,
        customer: simulationCase.customer,
        amount: simulationCase.amount,
        reason: simulationCase.reason,
        recommendedNextStep:
          simulationCase.nextStep,
      }));

  const metrics: SimulationMetrics = {
    totalCases: rows.length,

    totalRevenueAtRisk:
      round2(totalRevenueAtRisk),

    eligibleCases,

    interventionsAttempted,

    recoveredRevenue:
      round2(recoveredRevenue),

    recoveryRate:
      totalRevenueAtRisk > 0
        ? round2(
            (recoveredRevenue /
              totalRevenueAtRisk) *
              100,
          )
        : 0,

    failedRecoveries,

    escalatedCases,

    stoppedCases,

    unresolvedRevenue:
      round2(unresolvedRevenue),
  };

  return {
    runId,
    mode: 'SYNTHETIC_TEST_MODE',
    processedAt:
      processedAt.toISOString(),
    requestedLimit: limit,
    metrics,
    exceptions,
    cases,

    notes: [
      'SYNTHETIC TEST MODE — no real money moved, Razorpay was never called, and these metrics do not represent real-world performance.',

      'Outcomes are deterministic, derived from each case\'s own already-stored risk score and recovery probability.',
    ],
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function emptyMetrics(): SimulationMetrics {
  return {
    totalCases: 0,
    totalRevenueAtRisk: 0,
    eligibleCases: 0,
    interventionsAttempted: 0,
    recoveredRevenue: 0,
    recoveryRate: 0,
    failedRecoveries: 0,
    escalatedCases: 0,
    stoppedCases: 0,
    unresolvedRevenue: 0,
  };
}
