/**
 * RecoverAI database seed script.
 *
 * Generates a realistic synthetic demo dataset for a single merchant
 * ("NovaCart"): customers, transactions, revenue-risk cases, recovery
 * actions, AI decisions, a guardrail policy, and a chronological audit
 * trail — all internally consistent (amounts, counts, and timestamps
 * are derived from each other rather than independently randomized).
 *
 * IMPORTANT: `AgentDecision.reasoning` below is synthetic placeholder
 * text written by this script, not output from a real AI model. No
 * actual AI, and no real Razorpay calls, are involved anywhere here.
 *
 * Idempotency: this script deletes any existing "NovaCart" merchant
 * (matched by its fixed demo email) before recreating it. Cascading
 * foreign keys take care of removing everything scoped to that
 * merchant, so re-running this script never leaves duplicate demo
 * merchants or orphaned rows behind.
 *
 * Run with: npm run db:seed
 */

import { randomUUID } from 'node:crypto';
import { fakerEN_IN as faker } from '@faker-js/faker';
import {
  PrismaClient,
  type AuditActor,
  type CustomerSegment,
  type IssueType,
  type RecommendedActionType,
  type RecoveryActionStatus,
  type RecoveryActionType,
  type RecoveryCaseStatus,
  type TransactionStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

// Fixed seed so every run of this script produces the same dataset —
// deterministic demo data is easier to write docs/screenshots against.
faker.seed(2026);

// ---------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------

const DEMO_MERCHANT = { name: 'NovaCart', email: 'demo@novacart.test' };

const CUSTOMER_COUNT = 500;
const TRANSACTION_COUNT = 5000;
const RECOVERY_CASE_TARGET = 300;
const RECOVERY_ACTION_TARGET = 200;
const AGENT_DECISION_TARGET = 200;

const AMOUNT_TIERS = [299, 499, 799, 999, 1499, 2499, 4999, 9999, 19999, 49999];

const APPROVAL_THRESHOLD = 5000;

const FAILURE_REASONS = [
  'insufficient_funds',
  'bank_declined',
  'payment_timeout',
  'authentication_failed',
  'network_error',
  'unknown',
];

const SEGMENT_WEIGHTS: { value: CustomerSegment; weight: number }[] = [
  { value: 'NEW', weight: 30 },
  { value: 'RETURNING', weight: 55 },
  { value: 'VIP', weight: 15 },
];

const TRANSACTION_STATUS_WEIGHTS: { value: TransactionStatus; weight: number }[] = [
  { value: 'SUCCESS', weight: 65 },
  { value: 'FAILED', weight: 15 },
  { value: 'ABANDONED', weight: 10 },
  { value: 'PENDING', weight: 10 },
];

const CASE_ISSUE_TARGETS: { issueType: IssueType; count: number }[] = [
  { issueType: 'PAYMENT_FAILURE', count: Math.round(RECOVERY_CASE_TARGET * 0.5) },
  { issueType: 'CHECKOUT_ABANDONMENT', count: Math.round(RECOVERY_CASE_TARGET * 0.25) },
  { issueType: 'SUBSCRIPTION_FAILURE', count: Math.round(RECOVERY_CASE_TARGET * 0.15) },
  { issueType: 'OVERDUE_RECEIVABLE', count: Math.round(RECOVERY_CASE_TARGET * 0.1) },
];

const CASE_STATUS_WEIGHTS: { value: RecoveryCaseStatus; weight: number }[] = [
  { value: 'NEW', weight: 10 },
  { value: 'ANALYZING', weight: 10 },
  { value: 'ACTION_READY', weight: 12 },
  { value: 'WAITING_APPROVAL', weight: 10 },
  { value: 'RECOVERING', weight: 10 },
  { value: 'RECOVERED', weight: 22 },
  { value: 'FAILED', weight: 12 },
  { value: 'ESCALATED', weight: 8 },
  { value: 'STOPPED', weight: 6 },
];

const OPEN_CASE_STATUSES: RecoveryCaseStatus[] = [
  'NEW',
  'ANALYZING',
  'ACTION_READY',
  'WAITING_APPROVAL',
  'RECOVERING',
  'ESCALATED',
];

// ---------------------------------------------------------------------
// Small generic helpers
// ---------------------------------------------------------------------

function weighted<T>(options: { value: T; weight: number }[]): T {
  return faker.helpers.weightedArrayElement(options);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

function daysBetween(a: Date, b: Date): number {
  return Math.abs(b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24);
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
    amount,
  );
}

function razorpayId(prefix: string): string {
  return `${prefix}_${faker.string.alphanumeric({ length: 14 })}`;
}

// ---------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------

interface SeedCustomer {
  id: string;
  merchantId: string;
  name: string;
  email: string;
  phone: string;
  segment: CustomerSegment;
  totalPayments: number;
  successfulPayments: number;
  failedPayments: number;
  averageOrderValue: number;
  createdAt: Date;
}

/** Segment loosely biases which amount tier a customer's transactions tend to land on — blended with a uniform draw so amount isn't too tightly entangled with segment/history. */
function pickAmountTierIndex(segment: CustomerSegment): number {
  const useUniform = faker.number.int({ min: 1, max: 100 }) <= 45;
  if (useUniform) return faker.number.int({ min: 0, max: AMOUNT_TIERS.length - 1 });

  if (segment === 'VIP') {
    return weighted([
      { value: 4, weight: 1 },
      { value: 5, weight: 2 },
      { value: 6, weight: 3 },
      { value: 7, weight: 3 },
      { value: 8, weight: 2 },
      { value: 9, weight: 1 },
    ]);
  }
  if (segment === 'RETURNING') {
    return weighted([
      { value: 1, weight: 1 },
      { value: 2, weight: 2 },
      { value: 3, weight: 3 },
      { value: 4, weight: 3 },
      { value: 5, weight: 2 },
      { value: 6, weight: 1 },
    ]);
  }
  // NEW
  return weighted([
    { value: 0, weight: 3 },
    { value: 1, weight: 3 },
    { value: 2, weight: 2 },
    { value: 3, weight: 1 },
    { value: 4, weight: 1 },
  ]);
}

function buildCustomers(merchantId: string): SeedCustomer[] {
  const now = new Date();
  return Array.from({ length: CUSTOMER_COUNT }, () => {
    const segment = weighted(SEGMENT_WEIGHTS);
    const sex = faker.person.sexType();
    const name = faker.person.fullName({ sex });
    return {
      id: randomUUID(),
      merchantId,
      name,
      email: faker.internet.email({ firstName: name.split(' ')[0], provider: undefined }).toLowerCase(),
      phone: faker.phone.number({ style: 'international' }),
      segment,
      // Metrics are placeholders here — derived for real from generated
      // transactions in deriveCustomerMetrics() below, so they can never
      // drift out of sync with the actual Transaction rows.
      totalPayments: 0,
      successfulPayments: 0,
      failedPayments: 0,
      averageOrderValue: 0,
      createdAt: faker.date.past({ years: 2, refDate: now }),
    };
  });
}

// ---------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------

interface SeedTransaction {
  id: string;
  merchantId: string;
  customerId: string;
  amount: number;
  currency: 'INR';
  status: TransactionStatus;
  issueType: IssueType | null;
  razorpayPaymentId: string | null;
  razorpayOrderId: string;
  failureReason: string | null;
  retryCount: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Proportionally allocates TRANSACTION_COUNT across customers, weighted by segment activity, summing to exactly TRANSACTION_COUNT. */
function allocateTransactionCounts(customers: SeedCustomer[]): number[] {
  const activityWeight: Record<CustomerSegment, number> = { VIP: 3, RETURNING: 1.5, NEW: 0.5 };
  const weights = customers.map((c) => activityWeight[c.segment]);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (w / totalWeight) * TRANSACTION_COUNT);
  const counts = raw.map(Math.floor);

  let remainder = TRANSACTION_COUNT - counts.reduce((a, b) => a + b, 0);
  const byFractionDesc = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; remainder > 0; k += 1, remainder -= 1) {
    counts[byFractionDesc[k % byFractionDesc.length].i] += 1;
  }
  return counts;
}

function buildTransactionsForCustomer(customer: SeedCustomer, count: number, merchantId: string): SeedTransaction[] {
  const now = new Date();
  const transactions: SeedTransaction[] = [];

  for (let i = 0; i < count; i += 1) {
    const status = weighted(TRANSACTION_STATUS_WEIGHTS);
    const amount = AMOUNT_TIERS[pickAmountTierIndex(customer.segment)];
    const createdAt = faker.date.recent({ days: 30, refDate: now });
    const ageDays = daysBetween(createdAt, now);

    let issueType: IssueType | null = null;
    let failureReason: string | null = null;
    let retryCount = 0;
    let razorpayPaymentId: string | null = null;
    let updatedAt = createdAt;

    if (status === 'SUCCESS') {
      razorpayPaymentId = razorpayId('pay');
      retryCount = faker.helpers.weightedArrayElement([
        { value: 0, weight: 8 },
        { value: 1, weight: 2 },
      ]);
      updatedAt = addMinutes(createdAt, faker.number.int({ min: 1, max: 30 }));
    } else if (status === 'FAILED') {
      failureReason = faker.helpers.arrayElement(FAILURE_REASONS);
      retryCount = faker.number.int({ min: 0, max: 2 });
      // Most failures are plain payment failures; a minority represent a
      // failed subscription renewal charge.
      issueType = faker.helpers.weightedArrayElement([
        { value: 'PAYMENT_FAILURE' as IssueType, weight: 8 },
        { value: 'SUBSCRIPTION_FAILURE' as IssueType, weight: 2 },
      ]);
      updatedAt = addMinutes(createdAt, faker.number.int({ min: 1, max: 45 }));
    } else if (status === 'ABANDONED') {
      issueType = 'CHECKOUT_ABANDONMENT';
      updatedAt = createdAt;
    } else {
      // PENDING — an older still-pending transaction reads as an overdue
      // receivable roughly half the time once it's more than 15 days old.
      if (ageDays > 15 && faker.number.int({ min: 1, max: 100 }) <= 50) {
        issueType = 'OVERDUE_RECEIVABLE';
      }
      updatedAt = createdAt;
    }

    transactions.push({
      id: randomUUID(),
      merchantId,
      customerId: customer.id,
      amount,
      currency: 'INR',
      status,
      issueType,
      razorpayPaymentId,
      razorpayOrderId: razorpayId('order'),
      failureReason,
      retryCount,
      createdAt,
      updatedAt,
    });
  }

  return transactions;
}

function buildTransactions(merchantId: string, customers: SeedCustomer[]): SeedTransaction[] {
  const counts = allocateTransactionCounts(customers);
  return customers.flatMap((customer, i) => buildTransactionsForCustomer(customer, counts[i], merchantId));
}

/** Mutates each customer's metrics in place from their actual generated transactions — never independently randomized. */
function deriveCustomerMetrics(customers: SeedCustomer[], transactions: SeedTransaction[]): void {
  const byCustomer = new Map<string, SeedTransaction[]>();
  for (const txn of transactions) {
    const list = byCustomer.get(txn.customerId) ?? [];
    list.push(txn);
    byCustomer.set(txn.customerId, list);
  }

  for (const customer of customers) {
    const txns = byCustomer.get(customer.id) ?? [];
    const successful = txns.filter((t) => t.status === 'SUCCESS');
    customer.totalPayments = txns.length;
    customer.successfulPayments = successful.length;
    customer.failedPayments = txns.filter((t) => t.status === 'FAILED').length;

    const basis = successful.length > 0 ? successful : txns;
    customer.averageOrderValue =
      basis.length > 0 ? Math.round(basis.reduce((sum, t) => sum + t.amount, 0) / basis.length) : 0;
  }
}

// ---------------------------------------------------------------------
// Recovery cases
// ---------------------------------------------------------------------

interface SeedRecoveryCase {
  id: string;
  merchantId: string;
  customerId: string;
  transactionId: string;
  amount: number;
  status: RecoveryCaseStatus;
  riskScore: number;
  estimatedRecoveryProbability: number;
  recommendedAction: RecommendedActionType | null;
  issueType: IssueType;
  createdAt: Date;
  updatedAt: Date;
}

/** Picks ~RECOVERY_CASE_TARGET transactions to open cases for, matching the requested issue-type distribution. */
function selectRecoveryCandidates(transactions: SeedTransaction[]): SeedTransaction[] {
  const byIssueType = new Map<IssueType, SeedTransaction[]>();
  for (const txn of transactions) {
    if (!txn.issueType) continue;
    const list = byIssueType.get(txn.issueType) ?? [];
    list.push(txn);
    byIssueType.set(txn.issueType, list);
  }

  const selected: SeedTransaction[] = [];
  for (const { issueType, count } of CASE_ISSUE_TARGETS) {
    const pool = byIssueType.get(issueType) ?? [];
    const take = Math.min(count, pool.length);
    selected.push(...faker.helpers.arrayElements(pool, take));
  }
  return selected;
}

function deriveRecommendedAction(
  status: RecoveryCaseStatus,
  riskScore: number,
  probability: number,
  amount: number,
  issueType: IssueType,
): RecommendedActionType | null {
  if (status === 'NEW') return null; // not diagnosed yet

  if (issueType === 'CHECKOUT_ABANDONMENT') {
    return probability >= 50 ? 'SEND_REMINDER' : 'SEND_PAYMENT_LINK';
  }
  if (riskScore >= 71 || amount > APPROVAL_THRESHOLD) return 'ESCALATE';
  if (probability >= 60) return 'RETRY_PAYMENT';
  if (probability >= 40) return 'SEND_PAYMENT_LINK';
  return 'NO_ACTION';
}

const CASE_PROGRESS_HOURS: Record<RecoveryCaseStatus, [number, number]> = {
  NEW: [0, 1],
  ANALYZING: [0, 3],
  ACTION_READY: [1, 6],
  WAITING_APPROVAL: [2, 24],
  RECOVERING: [4, 48],
  RECOVERED: [6, 72],
  FAILED: [4, 48],
  ESCALATED: [8, 96],
  STOPPED: [8, 96],
};

function buildRecoveryCases(candidates: SeedTransaction[], customerById: Map<string, SeedCustomer>): SeedRecoveryCase[] {
  const now = new Date();

  return candidates.map((txn) => {
    const customer = customerById.get(txn.customerId)!;
    const status = weighted(CASE_STATUS_WEIGHTS);
    const ageDays = daysBetween(txn.createdAt, now);
    const tierIndex = AMOUNT_TIERS.indexOf(txn.amount);

    let riskScore = 0;
    riskScore += (tierIndex / (AMOUNT_TIERS.length - 1)) * 30; // bigger amount -> riskier
    riskScore += (Math.min(txn.retryCount, 3) / 3) * 25; // more retries -> riskier
    riskScore += Math.min(ageDays / 30, 1) * 20; // older -> riskier
    riskScore += customer.segment === 'NEW' ? 5 : 0; // unknown customers carry a little extra uncertainty
    riskScore -= (Math.min(customer.successfulPayments, 20) / 20) * 30; // strong payment history -> less risky
    riskScore += faker.number.int({ min: -5, max: 5 });
    riskScore = clamp(Math.round(riskScore), 0, 100);

    let probability = 50;
    probability += customer.segment === 'VIP' ? 20 : customer.segment === 'RETURNING' ? 10 : -10;
    probability += (Math.min(customer.successfulPayments, 20) / 20) * 20; // strong history -> more recoverable
    probability -= (Math.min(txn.retryCount, 3) / 3) * 15; // more retries already -> less recoverable
    probability -= Math.min(ageDays / 30, 1) * 15; // older -> less recoverable
    probability -= (tierIndex / (AMOUNT_TIERS.length - 1)) * 10; // bigger amount -> harder to recover
    probability += faker.number.int({ min: -5, max: 5 });
    probability = clamp(Math.round(probability), 10, 95);

    const recommendedAction = deriveRecommendedAction(status, riskScore, probability, txn.amount, txn.issueType!);

    const createdAt = addMinutes(txn.createdAt, faker.number.int({ min: 5, max: 120 }));
    const [minH, maxH] = CASE_PROGRESS_HOURS[status];
    const updatedAt = addMinutes(createdAt, faker.number.int({ min: minH * 60, max: Math.max(minH, maxH) * 60 }));

    return {
      id: randomUUID(),
      merchantId: txn.merchantId,
      customerId: txn.customerId,
      transactionId: txn.id,
      amount: txn.amount,
      status,
      riskScore,
      estimatedRecoveryProbability: probability,
      recommendedAction,
      issueType: txn.issueType!,
      createdAt,
      updatedAt,
    };
  });
}

// ---------------------------------------------------------------------
// Recovery actions
// ---------------------------------------------------------------------

interface SeedRecoveryAction {
  id: string;
  recoveryCaseId: string;
  actionType: RecoveryActionType;
  status: RecoveryActionStatus;
  reason: string | null;
  executedAt: Date | null;
}

const RECOMMENDED_TO_ACTION_TYPE: Record<RecommendedActionType, RecoveryActionType> = {
  RETRY_PAYMENT: 'RETRY',
  SEND_PAYMENT_LINK: 'PAYMENT_LINK',
  SEND_REMINDER: 'REMINDER',
  ESCALATE: 'ESCALATE',
  NO_ACTION: 'RETRY',
};

function buildRecoveryActions(cases: SeedRecoveryCase[]): SeedRecoveryAction[] {
  const actionable = cases.filter((c) =>
    (['RECOVERING', 'RECOVERED', 'FAILED', 'ESCALATED', 'STOPPED'] as RecoveryCaseStatus[]).includes(c.status),
  );

  const actions: SeedRecoveryAction[] = [];

  for (const recoveryCase of actionable) {
    const actionType = RECOMMENDED_TO_ACTION_TYPE[recoveryCase.recommendedAction ?? 'RETRY_PAYMENT'];

    if (recoveryCase.status === 'RECOVERED') {
      actions.push({
        id: randomUUID(),
        recoveryCaseId: recoveryCase.id,
        actionType,
        status: 'SUCCESS',
        reason: 'Customer completed payment after RecoverAI outreach.',
        executedAt: addMinutes(recoveryCase.createdAt, faker.number.int({ min: 60, max: 200 })),
      });
    } else if (recoveryCase.status === 'RECOVERING') {
      actions.push({
        id: randomUUID(),
        recoveryCaseId: recoveryCase.id,
        actionType,
        status: 'PENDING',
        reason: 'Recovery attempt in progress.',
        executedAt: null,
      });
    } else if (recoveryCase.status === 'FAILED') {
      actions.push({
        id: randomUUID(),
        recoveryCaseId: recoveryCase.id,
        actionType,
        status: 'FAILED',
        reason: 'Attempt declined by the issuing bank.',
        executedAt: addMinutes(recoveryCase.createdAt, faker.number.int({ min: 60, max: 200 })),
      });
    } else if (recoveryCase.status === 'STOPPED') {
      // Two failed interventions, matching the "stop after 2 failed
      // interventions" guardrail seeded in AgentPolicy below.
      actions.push(
        {
          id: randomUUID(),
          recoveryCaseId: recoveryCase.id,
          actionType,
          status: 'FAILED',
          reason: 'First retry attempt declined by the issuing bank.',
          executedAt: addMinutes(recoveryCase.createdAt, faker.number.int({ min: 30, max: 90 })),
        },
        {
          id: randomUUID(),
          recoveryCaseId: recoveryCase.id,
          actionType,
          status: 'FAILED',
          reason: 'Second retry attempt declined by the issuing bank.',
          executedAt: addMinutes(recoveryCase.createdAt, faker.number.int({ min: 200, max: 400 })),
        },
      );
    } else if (recoveryCase.status === 'ESCALATED') {
      actions.push(
        {
          id: randomUUID(),
          recoveryCaseId: recoveryCase.id,
          actionType,
          status: 'FAILED',
          reason: 'Automatic recovery attempt declined by the issuing bank.',
          executedAt: addMinutes(recoveryCase.createdAt, faker.number.int({ min: 30, max: 90 })),
        },
        {
          id: randomUUID(),
          recoveryCaseId: recoveryCase.id,
          actionType: 'ESCALATE',
          status: 'PENDING',
          reason: 'Routed to a human specialist for manual follow-up.',
          executedAt: null,
        },
      );
    }
  }

  // Trim (rarely needed) or leave as-is — this naturally lands close to
  // RECOVERY_ACTION_TARGET given the case-status distribution above.
  return actions.length > RECOVERY_ACTION_TARGET * 1.5
    ? faker.helpers.arrayElements(actions, Math.round(RECOVERY_ACTION_TARGET * 1.3))
    : actions;
}

// ---------------------------------------------------------------------
// Agent decisions
// ---------------------------------------------------------------------

interface SeedAgentDecision {
  id: string;
  recoveryCaseId: string;
  recommendation: RecommendedActionType;
  confidence: number;
  reasoning: string;
  createdAt: Date;
}

/**
 * Synthetic reasoning text for seed/demo purposes only — not generated
 * by a real AI model.
 */
function buildReasoning(customer: SeedCustomer, recoveryCase: SeedRecoveryCase): string {
  const firstName = customer.name.split(' ')[0];
  const historyClause =
    customer.successfulPayments > 0
      ? `${firstName} has completed ${customer.successfulPayments} previous payment${customer.successfulPayments === 1 ? '' : 's'} successfully.`
      : `${firstName} has no prior successful payment history with this merchant.`;

  const recencyClause =
    customer.failedPayments <= 1
      ? 'This is the first failure in recent history.'
      : `There have been ${customer.failedPayments} failures on this account.`;

  const actionClauses: Record<RecommendedActionType, string> = {
    RETRY_PAYMENT: 'A payment retry is preferable to escalation given the strength of this profile.',
    SEND_PAYMENT_LINK: 'Sending a direct payment link is more appropriate than an automatic retry here.',
    SEND_REMINDER: 'A reminder is likely sufficient to bring the customer back to complete checkout.',
    ESCALATE: 'The amount and risk profile exceed the automatic recovery threshold, so this requires manual review.',
    NO_ACTION: 'No automatic action is recommended at this time.',
  };

  const recommendation = recoveryCase.recommendedAction ?? 'NO_ACTION';
  return `${historyClause} ${recencyClause} ${actionClauses[recommendation]}`;
}

function buildAgentDecisions(cases: SeedRecoveryCase[], customerById: Map<string, SeedCustomer>): SeedAgentDecision[] {
  const eligible = cases.filter((c) => c.status !== 'NEW');
  const sample = faker.helpers.arrayElements(eligible, Math.min(AGENT_DECISION_TARGET, eligible.length));

  return sample.map((recoveryCase) => {
    const customer = customerById.get(recoveryCase.customerId)!;
    const confidence = clamp(
      recoveryCase.estimatedRecoveryProbability + faker.number.int({ min: -8, max: 8 }),
      10,
      99,
    );
    return {
      id: randomUUID(),
      recoveryCaseId: recoveryCase.id,
      recommendation: recoveryCase.recommendedAction ?? 'NO_ACTION',
      confidence,
      reasoning: buildReasoning(customer, recoveryCase),
      createdAt: addMinutes(recoveryCase.createdAt, faker.number.int({ min: 1, max: 10 })),
    };
  });
}

// ---------------------------------------------------------------------
// Audit logs
// ---------------------------------------------------------------------

interface SeedAuditLog {
  id: string;
  recoveryCaseId: string;
  actor: AuditActor;
  action: string;
  result: string;
  amount: number;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

interface ChainStep {
  actor: AuditActor;
  action: string;
  result: string;
  minutesAfter: number;
  policyChecks?: string[];
}

function policyChecksFor(recoveryCase: SeedRecoveryCase): string[] {
  return [
    recoveryCase.amount <= APPROVAL_THRESHOLD
      ? 'Amount below automatic recovery threshold'
      : 'Amount above automatic recovery threshold — requires approval',
    'Retry count within limit',
    'Customer eligible',
    'No escalation required',
  ];
}

/** Builds the chronological audit chain for one case, shaped by its final status. */
function buildChain(recoveryCase: SeedRecoveryCase): ChainStep[] {
  const steps: ChainStep[] = [{ actor: 'AGENT', action: 'Detected revenue risk', result: 'risk-identified', minutesAfter: 0 }];
  if (recoveryCase.status === 'NEW') return steps;

  steps.push({ actor: 'AGENT', action: 'Generated recommendation', result: 'recommended', minutesAfter: 15 });
  if (recoveryCase.status === 'ANALYZING') return steps;

  steps.push({
    actor: 'POLICY_ENGINE',
    action: 'Policy check completed',
    result: 'policy-checked',
    minutesAfter: 20,
    policyChecks: policyChecksFor(recoveryCase),
  });
  if (recoveryCase.status === 'ACTION_READY') return steps;

  const autoApprove = recoveryCase.amount <= APPROVAL_THRESHOLD;
  steps.push({
    actor: autoApprove ? 'POLICY_ENGINE' : 'MERCHANT',
    action: autoApprove ? 'Auto-approved action' : 'Approved recovery',
    result: 'approved',
    minutesAfter: 60,
    policyChecks: policyChecksFor(recoveryCase),
  });
  if (recoveryCase.status === 'WAITING_APPROVAL') return steps;

  if (recoveryCase.status === 'RECOVERING') {
    steps.push({ actor: 'RAZORPAY', action: 'Recovery executed', result: 'executed', minutesAfter: 90 });
    return steps;
  }

  if (recoveryCase.status === 'RECOVERED') {
    steps.push({ actor: 'RAZORPAY', action: 'Recovery executed', result: 'executed', minutesAfter: 90 });
    steps.push({ actor: 'AGENT', action: 'Verified recovery', result: 'recovered', minutesAfter: 100 });
    return steps;
  }

  if (recoveryCase.status === 'FAILED') {
    steps.push({ actor: 'RAZORPAY', action: 'Recovery attempt failed', result: 'failed', minutesAfter: 90 });
    return steps;
  }

  if (recoveryCase.status === 'ESCALATED') {
    steps.push({ actor: 'RAZORPAY', action: 'Recovery attempt failed', result: 'failed', minutesAfter: 90 });
    steps.push({ actor: 'AGENT', action: 'Case escalated', result: 'escalated', minutesAfter: 130 });
    return steps;
  }

  // STOPPED — two failed interventions, then the policy engine halts further attempts.
  steps.push({ actor: 'RAZORPAY', action: 'Recovery attempt failed', result: 'failed', minutesAfter: 90 });
  steps.push({ actor: 'RAZORPAY', action: 'Recovery attempt failed', result: 'failed', minutesAfter: 200 });
  steps.push({ actor: 'POLICY_ENGINE', action: 'Stopped further attempts', result: 'stopped', minutesAfter: 205 });
  return steps;
}

function buildAuditLogs(cases: SeedRecoveryCase[]): SeedAuditLog[] {
  const logs: SeedAuditLog[] = [];

  for (const recoveryCase of cases) {
    for (const step of buildChain(recoveryCase)) {
      logs.push({
        id: randomUUID(),
        recoveryCaseId: recoveryCase.id,
        actor: step.actor,
        action: step.action,
        result: step.result,
        amount: recoveryCase.amount,
        metadata: {
          transactionId: recoveryCase.transactionId,
          reason: step.action,
          ...(step.policyChecks ? { policyChecks: step.policyChecks } : {}),
        },
        createdAt: addMinutes(recoveryCase.createdAt, step.minutesAfter),
      });
    }
  }

  return logs;
}

// ---------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------

async function resetDemoMerchant(): Promise<void> {
  const existing = await prisma.merchant.findUnique({ where: { email: DEMO_MERCHANT.email } });
  if (existing) {
    console.log(`Existing "${DEMO_MERCHANT.name}" demo data found — removing before reseeding...`);
    // onDelete: Cascade on every child relation takes care of the rest.
    await prisma.merchant.delete({ where: { id: existing.id } });
  }
}

async function insertInChunks<T>(label: string, items: T[], insert: (batch: T[]) => Promise<unknown>) {
  for (const batch of chunk(items, 1000)) {
    await insert(batch);
  }
  console.log(`  inserted ${items.length} ${label}`);
}

async function main() {
  console.log(`Seeding "${DEMO_MERCHANT.name}"...\n`);

  await resetDemoMerchant();

  const merchant = await prisma.merchant.create({ data: DEMO_MERCHANT });
  console.log('Merchant created');

  await prisma.agentPolicy.create({
    data: {
      merchantId: merchant.id,
      maxRetries: 2,
      maxReminders: 2,
      maxAutoRecoveryAmount: 5000,
      approvalThreshold: 5000,
      stopAfterFailures: 2,
      humanApprovalRequired: true,
    },
  });

  const customers = buildCustomers(merchant.id);
  const transactions = buildTransactions(merchant.id, customers);
  deriveCustomerMetrics(customers, transactions);

  await insertInChunks('customers', customers, (batch) =>
    prisma.customer.createMany({
      data: batch.map((c) => ({
        id: c.id,
        merchantId: c.merchantId,
        name: c.name,
        email: c.email,
        phone: c.phone,
        segment: c.segment,
        totalPayments: c.totalPayments,
        successfulPayments: c.successfulPayments,
        failedPayments: c.failedPayments,
        averageOrderValue: c.averageOrderValue,
        createdAt: c.createdAt,
      })),
    }),
  );

  await insertInChunks('transactions', transactions, (batch) =>
    prisma.transaction.createMany({
      data: batch.map((t) => ({
        id: t.id,
        merchantId: t.merchantId,
        customerId: t.customerId,
        amount: t.amount,
        currency: t.currency,
        status: t.status,
        issueType: t.issueType ?? undefined,
        razorpayPaymentId: t.razorpayPaymentId ?? undefined,
        razorpayOrderId: t.razorpayOrderId,
        failureReason: t.failureReason ?? undefined,
        retryCount: t.retryCount,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
      })),
    }),
  );

  const customerById = new Map(customers.map((c) => [c.id, c]));
  const candidates = selectRecoveryCandidates(transactions);
  const recoveryCases = buildRecoveryCases(candidates, customerById);

  await insertInChunks('recovery cases', recoveryCases, (batch) =>
    prisma.recoveryCase.createMany({
      data: batch.map((rc) => ({
        id: rc.id,
        merchantId: rc.merchantId,
        customerId: rc.customerId,
        transactionId: rc.transactionId,
        amount: rc.amount,
        status: rc.status,
        riskScore: rc.riskScore,
        estimatedRecoveryProbability: rc.estimatedRecoveryProbability,
        recommendedAction: rc.recommendedAction ?? undefined,
        issueType: rc.issueType,
        createdAt: rc.createdAt,
        updatedAt: rc.updatedAt,
      })),
    }),
  );

  const recoveryActions = buildRecoveryActions(recoveryCases);
  await insertInChunks('recovery actions', recoveryActions, (batch) =>
    prisma.recoveryAction.createMany({
      data: batch.map((a) => ({
        id: a.id,
        recoveryCaseId: a.recoveryCaseId,
        actionType: a.actionType,
        status: a.status,
        reason: a.reason ?? undefined,
        executedAt: a.executedAt ?? undefined,
      })),
    }),
  );

  const agentDecisions = buildAgentDecisions(recoveryCases, customerById);
  await insertInChunks('agent decisions', agentDecisions, (batch) =>
    prisma.agentDecision.createMany({
      data: batch.map((d) => ({
        id: d.id,
        recoveryCaseId: d.recoveryCaseId,
        recommendation: d.recommendation,
        confidence: d.confidence,
        reasoning: d.reasoning,
        createdAt: d.createdAt,
      })),
    }),
  );

  const auditLogs = buildAuditLogs(recoveryCases);
  await insertInChunks('audit logs', auditLogs, (batch) =>
    prisma.auditLog.createMany({
      data: batch.map((log) => ({
        id: log.id,
        recoveryCaseId: log.recoveryCaseId,
        actor: log.actor,
        action: log.action,
        result: log.result,
        amount: log.amount,
        metadata: log.metadata,
        createdAt: log.createdAt,
      })),
    }),
  );

  // Recompute summary numbers from what's actually in the database,
  // rather than trusting the in-memory generation numbers.
  const [customerCount, transactionCount, caseCount, actionCount, decisionCount, auditLogCount] = await Promise.all([
    prisma.customer.count({ where: { merchantId: merchant.id } }),
    prisma.transaction.count({ where: { merchantId: merchant.id } }),
    prisma.recoveryCase.count({ where: { merchantId: merchant.id } }),
    prisma.recoveryAction.count({ where: { recoveryCase: { merchantId: merchant.id } } }),
    prisma.agentDecision.count({ where: { recoveryCase: { merchantId: merchant.id } } }),
    prisma.auditLog.count({ where: { recoveryCase: { merchantId: merchant.id } } }),
  ]);

  const [revenueAgg, atRiskAgg, recoveredAgg] = await Promise.all([
    prisma.transaction.aggregate({
      where: { merchantId: merchant.id, status: 'SUCCESS' },
      _sum: { amount: true },
    }),
    prisma.recoveryCase.aggregate({
      where: { merchantId: merchant.id, status: { in: OPEN_CASE_STATUSES } },
      _sum: { amount: true },
    }),
    prisma.recoveryCase.aggregate({
      where: { merchantId: merchant.id, status: 'RECOVERED' },
      _sum: { amount: true },
    }),
  ]);

  const totalRevenue = Number(revenueAgg._sum.amount ?? 0);
  const totalAtRisk = Number(atRiskAgg._sum.amount ?? 0);
  const totalRecovered = Number(recoveredAgg._sum.amount ?? 0);

  console.log('\n--- Seed summary ---');
  console.log(`Merchant created: ${DEMO_MERCHANT.name}`);
  console.log(`Customers: ${customerCount}`);
  console.log(`Transactions: ${transactionCount}`);
  console.log(`Recovery cases: ${caseCount}`);
  console.log(`Recovery actions: ${actionCount}`);
  console.log(`Agent decisions: ${decisionCount}`);
  console.log(`Audit logs: ${auditLogCount}`);
  console.log('');
  console.log(`Total revenue: ${formatINR(totalRevenue)}`);
  console.log(`Total revenue at risk: ${formatINR(totalAtRisk)}`);
  console.log(`Total recovered revenue: ${formatINR(totalRecovered)}`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
