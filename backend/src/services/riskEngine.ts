import type { CustomerSegment, IssueType } from '@prisma/client';

export interface RiskEngineInput {
  amount: number;
  transactionCreatedAt: Date;
  transactionRetryCount: number;
  issueType: IssueType;
  customerSegment: CustomerSegment;
  customerSuccessfulPayments: number;
  previousRecoveryAttempts: number;
}

export interface RiskScoreResult {
  score: number;
  factors: string[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function ageDaysOf(createdAt: Date): number {
  return Math.max(0, (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
}

const ISSUE_TYPE_RISK_ADJUSTMENT: Record<IssueType, number> = {
  OVERDUE_RECEIVABLE: 10,
  SUBSCRIPTION_FAILURE: 5,
  PAYMENT_FAILURE: 0,
  CHECKOUT_ABANDONMENT: -5,
};

const SEGMENT_RISK_ADJUSTMENT: Record<CustomerSegment, number> = {
  NEW: 10,
  RETURNING: 0,
  VIP: -10,
};

/**
 * Deterministic 0-100 risk score with a human-readable explanation for
 * every factor considered. No randomness, no AI — same input always
 * produces the same output.
 */
export function calculateRiskScore(input: RiskEngineInput): RiskScoreResult {
  const factors: string[] = [];
  let score = 0;

  // Transaction amount (0-25 pts): bigger amounts carry more risk.
  const amountPoints = clamp((input.amount / 50000) * 25, 0, 25);
  score += amountPoints;
  factors.push(
    amountPoints >= 15
      ? `High transaction amount (₹${input.amount.toLocaleString('en-IN')})`
      : `Transaction amount ₹${input.amount.toLocaleString('en-IN')}`,
  );

  // Transaction age (0-20 pts): older unresolved transactions are riskier.
  const ageDays = ageDaysOf(input.transactionCreatedAt);
  const agePoints = clamp((ageDays / 30) * 20, 0, 20);
  score += agePoints;
  factors.push(
    ageDays >= 14
      ? `Transaction is ${Math.round(ageDays)} days old`
      : `Recent transaction (${Math.round(ageDays)} days old)`,
  );

  // Failure/retry count (0-20 pts): repeated failures raise risk.
  const retryPoints = clamp((Math.min(input.transactionRetryCount, 3) / 3) * 20, 0, 20);
  score += retryPoints;
  factors.push(
    input.transactionRetryCount > 0
      ? `${input.transactionRetryCount} prior payment retry attempt${input.transactionRetryCount === 1 ? '' : 's'}`
      : 'No prior retry attempts',
  );

  // Customer payment history (0 to -20 pts): a strong track record lowers risk.
  const historyPoints = clamp((Math.min(input.customerSuccessfulPayments, 20) / 20) * 20, 0, 20);
  score -= historyPoints;
  factors.push(
    input.customerSuccessfulPayments > 0
      ? `Customer has ${input.customerSuccessfulPayments} successful past payment${input.customerSuccessfulPayments === 1 ? '' : 's'}`
      : 'No successful payment history for this customer',
  );

  // Issue type adjustment.
  score += ISSUE_TYPE_RISK_ADJUSTMENT[input.issueType];
  factors.push(`Issue type: ${input.issueType.replace(/_/g, ' ').toLowerCase()}`);

  // Customer segment adjustment.
  score += SEGMENT_RISK_ADJUSTMENT[input.customerSegment];
  factors.push(`Customer segment: ${input.customerSegment.toLowerCase()}`);

  // Previous recovery attempts on this case (0-20 pts): repeated attempts without resolution raise risk.
  const attemptPoints = clamp(input.previousRecoveryAttempts * 10, 0, 20);
  score += attemptPoints;
  if (input.previousRecoveryAttempts > 0) {
    factors.push(`${input.previousRecoveryAttempts} previous recovery attempt${input.previousRecoveryAttempts === 1 ? '' : 's'} on this case`);
  }

  return { score: Math.round(clamp(score, 0, 100)), factors };
}

/**
 * Deterministic 10-95% estimate of recovery likelihood. Intentionally
 * a separate function/formula from calculateRiskScore — risk score and
 * recovery probability are related but distinct concepts.
 */
export function estimateRecoveryProbability(input: RiskEngineInput): number {
  let probability = 50;

  probability += SEGMENT_RISK_ADJUSTMENT[input.customerSegment] === -10 ? 20 : SEGMENT_RISK_ADJUSTMENT[input.customerSegment] === 10 ? -10 : 10;
  probability += (Math.min(input.customerSuccessfulPayments, 20) / 20) * 20;
  probability -= (Math.min(input.transactionRetryCount, 3) / 3) * 15;
  probability -= clamp((ageDaysOf(input.transactionCreatedAt) / 30) * 15, 0, 15);
  probability -= clamp((input.amount / 50000) * 10, 0, 10);
  probability -= input.previousRecoveryAttempts * 5;

  return Math.round(clamp(probability, 10, 95));
}
