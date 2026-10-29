/**
 * Local static mock data for the Revenue at Risk page.
 * No backend calls, no real AI, no real Razorpay data — presentation only.
 */

export type IssueType = 'payment-failure' | 'checkout-abandonment' | 'subscription-failure' | 'overdue-receivable';

export type RiskLevel = 'low' | 'medium' | 'high';

export type RiskCaseStatus =
  | 'new'
  | 'analyzing'
  | 'action-ready'
  | 'waiting-approval'
  | 'recovering'
  | 'recovered'
  | 'failed'
  | 'escalated'
  | 'stopped';

export interface RiskCase {
  id: string;
  customer: string;
  transactionId: string;
  amount: number;
  issueType: IssueType;
  issueLabel: string;
  /** 0–100 severity score. This is NOT a probability — see recoveryProbability for that. */
  riskScore: number;
  /** 0–100, the likelihood this case is successfully recovered. */
  recoveryProbability: number;
  ageDays: number;
  detectedDate: string;
  recommendedAction: string;
  status: RiskCaseStatus;
}

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  'payment-failure': 'Payment Failure',
  'checkout-abandonment': 'Checkout Abandonment',
  'subscription-failure': 'Subscription Failure',
  'overdue-receivable': 'Overdue Receivable',
};

export const STATUS_LABELS: Record<RiskCaseStatus, string> = {
  new: 'New',
  analyzing: 'Analyzing',
  'action-ready': 'Action Ready',
  'waiting-approval': 'Waiting Approval',
  recovering: 'Recovering',
  recovered: 'Recovered',
  failed: 'Failed',
  escalated: 'Escalated',
  stopped: 'Stopped',
};

/** Fixed thresholds: 0–30 low, 31–70 medium, 71–100 high. */
export function getRiskLevel(score: number): RiskLevel {
  if (score <= 30) return 'low';
  if (score <= 70) return 'medium';
  return 'high';
}

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

// ---- Deterministic mock row generation (no Math.random, stable across renders) ----

const CUSTOMER_NAMES = [
  'Ananya Furnishings',
  'Northline Logistics',
  'Kavya Retail Co.',
  'Verve Studio Pvt Ltd',
  'Rohan Enterprises',
  'Sundar Textiles',
  'BluePeak Analytics',
  'Meera Home Decor',
  'Ashoka Traders',
  'Whitefield Groceries',
  'Nimbus Cloud Kitchens',
  'Aarav Sports Gear',
  'Prisha Beauty Bar',
  'Deccan Auto Parts',
  'Ivory Lane Boutique',
  'Ganges Freight Co.',
  'Little Sprouts Learning',
  'Coral Reef Dive Co.',
  'Vihaan Electronics',
  'Sapphire Events',
  'Marigold Bakery',
];

const ISSUE_TYPES: IssueType[] = ['payment-failure', 'checkout-abandonment', 'subscription-failure', 'overdue-receivable'];

const ISSUE_LABEL_POOL: Record<IssueType, string[]> = {
  'payment-failure': [
    'Card declined — insufficient funds',
    'Card declined — do not honor',
    'Payment gateway timeout',
    'Card expired before charge',
  ],
  'checkout-abandonment': [
    'Abandoned at payment step',
    'Abandoned at address step',
    'Cart abandoned after OTP failure',
  ],
  'subscription-failure': [
    'Subscription renewal failed',
    'Auto-debit mandate failed',
    'Card removed before renewal',
  ],
  'overdue-receivable': ['Invoice overdue 15 days', 'Invoice overdue 30 days', 'Invoice overdue 45+ days'],
};

const RECOMMENDED_ACTIONS = [
  'Send payment link',
  'Retry charge',
  'Send reminder',
  'Escalate to specialist',
  'Auto-retry scheduled',
  'Manual review required',
  'Await customer response',
];

const STATUS_CYCLE: RiskCaseStatus[] = [
  'new',
  'analyzing',
  'action-ready',
  'waiting-approval',
  'recovering',
  'recovered',
  'failed',
  'escalated',
  'stopped',
];

function buildRiskCases(count: number): RiskCase[] {
  const today = new Date('2026-08-27T00:00:00Z');
  const cases: RiskCase[] = [];

  for (let i = 0; i < count; i += 1) {
    const issueType = ISSUE_TYPES[i % ISSUE_TYPES.length];
    const issuePool = ISSUE_LABEL_POOL[issueType];
    const status = STATUS_CYCLE[i % STATUS_CYCLE.length];
    const ageDays = (i * 3 + 1) % 60;

    const detected = new Date(today);
    detected.setDate(detected.getDate() - ageDays);

    // Deterministic pseudo-spread across 0-100 using index arithmetic (no randomness).
    const riskScore = Math.round(18 + ((i * 37) % 83));
    const recoveryProbability = Math.round(20 + ((i * 53 + 11) % 71));
    const amount = 24000 + ((i * 8171) % 148000);

    cases.push({
      id: `risk-${i + 1}`,
      customer: CUSTOMER_NAMES[i % CUSTOMER_NAMES.length],
      transactionId: `TXN-${(100000 + i * 137).toString().slice(0, 6)}`,
      amount,
      issueType,
      issueLabel: issuePool[i % issuePool.length],
      riskScore,
      recoveryProbability,
      ageDays,
      detectedDate: detected.toISOString(),
      recommendedAction: RECOMMENDED_ACTIONS[i % RECOMMENDED_ACTIONS.length],
      status,
    });
  }

  return cases;
}

export const RISK_CASES: RiskCase[] = buildRiskCases(42);

export interface RiskSummary {
  totalAtRisk: number;
  highPriority: number;
  potentiallyRecoverable: number;
  unresolved: number;
}

/** Fixed summary figures as specified for this page — not derived from the table rows above. */
export const RISK_SUMMARY: RiskSummary = {
  totalAtRisk: 875000,
  highPriority: 310000,
  potentiallyRecoverable: 642000,
  unresolved: 233000,
};
