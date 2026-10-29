import type { AgentPolicy } from '@prisma/client';
import type { Recommendation } from './aiDiagnosisService.js';

export type PolicyDecision = 'APPROVED' | 'REQUIRES_APPROVAL' | 'BLOCKED';

export interface PolicyCheck {
  check: string;
  passed: boolean;
}

export interface PolicyEvaluation {
  decision: PolicyDecision;
  checks: PolicyCheck[];
  reason: string;
}

export interface PolicyEvaluationContext {
  amount: number;
  recommendation: Recommendation;
  retryActionCount: number;
  reminderActionCount: number;
  failedActionCount: number;
}

function money(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

/**
 * Purely deterministic — same (context, policy) always yields the same
 * decision. This is the only thing in the pipeline that decides whether
 * anything is allowed to happen; the AI recommendation never overrides it.
 */
export function evaluateRecoveryPolicy(context: PolicyEvaluationContext, policy: AgentPolicy): PolicyEvaluation {
  const checks: PolicyCheck[] = [];

  if (context.recommendation === 'ESCALATE') {
    checks.push({ check: 'AI recommendation', passed: false });
    return {
      decision: 'BLOCKED',
      checks,
      reason: 'The AI diagnosis recommended escalation to a human specialist.',
    };
  }

  const stopCheckPassed = context.failedActionCount < policy.stopAfterFailures;
  checks.push({
    check: `Failed attempts (${context.failedActionCount}) below stop-after-failures limit (${policy.stopAfterFailures})`,
    passed: stopCheckPassed,
  });
  if (!stopCheckPassed) {
    return {
      decision: 'BLOCKED',
      checks,
      reason: `Maximum of ${policy.stopAfterFailures} failed interventions reached; automatic recovery halted per policy.`,
    };
  }

  if (context.recommendation === 'NO_ACTION') {
    checks.push({ check: 'No automatic action required', passed: true });
    return { decision: 'APPROVED', checks, reason: 'No automatic action is required for this case.' };
  }

  if (context.recommendation === 'RETRY_PAYMENT') {
    const retryOk = context.retryActionCount < policy.maxRetries;
    checks.push({
      check: `Retry count (${context.retryActionCount}) within policy limit (${policy.maxRetries})`,
      passed: retryOk,
    });
    if (!retryOk) {
      return {
        decision: 'BLOCKED',
        checks,
        reason: `Retry limit of ${policy.maxRetries} reached for this case.`,
      };
    }
  }

  if (context.recommendation === 'SEND_REMINDER') {
    const reminderOk = context.reminderActionCount < policy.maxReminders;
    checks.push({
      check: `Reminder count (${context.reminderActionCount}) within policy limit (${policy.maxReminders})`,
      passed: reminderOk,
    });
    if (!reminderOk) {
      return {
        decision: 'BLOCKED',
        checks,
        reason: `Reminder limit of ${policy.maxReminders} reached for this case.`,
      };
    }
  }

  const maxAutoRecoveryAmount = Number(policy.maxAutoRecoveryAmount);
  const approvalThreshold = Number(policy.approvalThreshold);

  const withinAutoThreshold = context.amount <= maxAutoRecoveryAmount;
  checks.push({
    check: `Amount (${money(context.amount)}) within automatic recovery threshold (${money(maxAutoRecoveryAmount)})`,
    passed: withinAutoThreshold,
  });

  const belowApprovalThreshold = context.amount <= approvalThreshold;
  checks.push({
    check: `Amount (${money(context.amount)}) below approval threshold (${money(approvalThreshold)})`,
    passed: belowApprovalThreshold,
  });

  checks.push({
    check: 'Human approval not required by policy',
    passed: !policy.humanApprovalRequired,
  });

  if (policy.humanApprovalRequired || !belowApprovalThreshold || !withinAutoThreshold) {
    return {
      decision: 'REQUIRES_APPROVAL',
      checks,
      reason: policy.humanApprovalRequired
        ? 'Merchant policy requires human approval for every recovery action.'
        : `Amount exceeds the ${money(approvalThreshold)} approval threshold and requires merchant sign-off.`,
    };
  }

  return {
    decision: 'APPROVED',
    checks,
    reason: 'All policy checks passed — this action is approved to run automatically.',
  };
}
