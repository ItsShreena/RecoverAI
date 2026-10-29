/**
 * Local static mock data for the Audit Trail. No backend calls — this is
 * a fixed, illustrative log spanning a few example cases and outcomes
 * (recovered, in progress, failed + escalated, stopped by policy).
 */

export type AuditActor = 'Agent' | 'Policy Engine' | 'Merchant' | 'Razorpay';

export type AuditResult =
  | 'risk-identified'
  | 'recommended'
  | 'approved'
  | 'merchant-approved'
  | 'executed'
  | 'recovered'
  | 'failed'
  | 'escalated'
  | 'stopped';

export interface AuditEvent {
  id: string;
  timestampISO: string;
  timestampLabel: string;
  actor: AuditActor;
  action: string;
  caseId: string;
  amount: number;
  result: AuditResult;
  reason: string;
  policyChecks: string[];
  transactionId: string;
}

export const RESULT_LABELS: Record<AuditResult, string> = {
  'risk-identified': 'Risk Identified',
  recommended: 'Recommended',
  approved: 'Approved',
  'merchant-approved': 'Approved',
  executed: 'Executed',
  recovered: 'Recovered',
  failed: 'Failed',
  escalated: 'Escalated',
  stopped: 'Stopped',
};

/** Matches the StatusVariant type in components/ui/StatusBadge (kept as string literals to avoid a UI import in this data module). */
export const RESULT_VARIANT: Record<AuditResult, 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  'risk-identified': 'danger',
  recommended: 'info',
  approved: 'info',
  'merchant-approved': 'warning',
  executed: 'info',
  recovered: 'success',
  failed: 'danger',
  escalated: 'warning',
  stopped: 'neutral',
};

const APPROVAL_POLICY_CHECKS = [
  'Amount below automatic recovery threshold',
  'Retry count within limit',
  'Customer eligible',
  'No escalation required',
];

export const AUDIT_EVENTS: AuditEvent[] = [
  // Case RC-1031 — full completed recovery cycle
  {
    id: 'audit-1',
    timestampISO: '2026-08-25T10:14:00+05:30',
    timestampLabel: '2 days ago · 10:14 AM',
    actor: 'Agent',
    action: 'Detected revenue risk',
    caseId: 'RC-1031',
    amount: 6200,
    result: 'risk-identified',
    reason: 'Payment failure identified via webhook event from Razorpay.',
    policyChecks: [],
    transactionId: 'TXN-410882',
  },
  {
    id: 'audit-2',
    timestampISO: '2026-08-25T10:16:00+05:30',
    timestampLabel: '2 days ago · 10:16 AM',
    actor: 'Agent',
    action: 'Generated recommendation',
    caseId: 'RC-1031',
    amount: 6200,
    result: 'recommended',
    reason: 'Customer history strongly favors a retry over escalation.',
    policyChecks: [],
    transactionId: 'TXN-410882',
  },
  {
    id: 'audit-3',
    timestampISO: '2026-08-25T10:16:30+05:30',
    timestampLabel: '2 days ago · 10:16 AM',
    actor: 'Policy Engine',
    action: 'Approved action',
    caseId: 'RC-1031',
    amount: 6200,
    result: 'approved',
    reason: 'Amount is within automatic recovery threshold and retry count is within policy limit.',
    policyChecks: APPROVAL_POLICY_CHECKS,
    transactionId: 'TXN-410882',
  },
  {
    id: 'audit-4',
    timestampISO: '2026-08-25T11:02:00+05:30',
    timestampLabel: '2 days ago · 11:02 AM',
    actor: 'Merchant',
    action: 'Approved recovery',
    caseId: 'RC-1031',
    amount: 6200,
    result: 'merchant-approved',
    reason: 'Merchant reviewed and approved the recommended recovery action.',
    policyChecks: APPROVAL_POLICY_CHECKS,
    transactionId: 'TXN-410882',
  },
  {
    id: 'audit-5',
    timestampISO: '2026-08-25T11:05:00+05:30',
    timestampLabel: '2 days ago · 11:05 AM',
    actor: 'Razorpay',
    action: 'Recovery executed',
    caseId: 'RC-1031',
    amount: 6200,
    result: 'executed',
    reason: 'Payment retry submitted to Razorpay Test Mode.',
    policyChecks: [],
    transactionId: 'TXN-410882',
  },
  {
    id: 'audit-6',
    timestampISO: '2026-08-25T11:07:00+05:30',
    timestampLabel: '2 days ago · 11:07 AM',
    actor: 'Agent',
    action: 'Verified recovery',
    caseId: 'RC-1031',
    amount: 6200,
    result: 'recovered',
    reason: 'Payment confirmed successful via Razorpay webhook.',
    policyChecks: [],
    transactionId: 'TXN-410882',
  },

  // Case RC-1042 — in progress, matches the Revenue at Risk case detail example
  {
    id: 'audit-7',
    timestampISO: '2026-08-27T09:42:00+05:30',
    timestampLabel: '18 min ago',
    actor: 'Agent',
    action: 'Detected revenue risk',
    caseId: 'RC-1042',
    amount: 4999,
    result: 'risk-identified',
    reason: 'Payment failure identified via webhook event from Razorpay.',
    policyChecks: [],
    transactionId: 'TXN-410915',
  },
  {
    id: 'audit-8',
    timestampISO: '2026-08-27T09:46:00+05:30',
    timestampLabel: '14 min ago',
    actor: 'Agent',
    action: 'Generated recommendation',
    caseId: 'RC-1042',
    amount: 4999,
    result: 'recommended',
    reason: 'Customer has 7 prior successful payments; retry preferred over escalation.',
    policyChecks: [],
    transactionId: 'TXN-410915',
  },
  {
    id: 'audit-9',
    timestampISO: '2026-08-27T09:51:00+05:30',
    timestampLabel: '9 min ago',
    actor: 'Policy Engine',
    action: 'Approved action',
    caseId: 'RC-1042',
    amount: 4999,
    result: 'approved',
    reason: 'Amount is within automatic recovery threshold and retry count is within policy limit.',
    policyChecks: APPROVAL_POLICY_CHECKS,
    transactionId: 'TXN-410915',
  },

  // Case RC-1028 — recovery failed, then escalated
  {
    id: 'audit-10',
    timestampISO: '2026-08-22T14:20:00+05:30',
    timestampLabel: '5 days ago · 2:20 PM',
    actor: 'Agent',
    action: 'Detected revenue risk',
    caseId: 'RC-1028',
    amount: 18500,
    result: 'risk-identified',
    reason: 'Subscription auto-debit mandate failed at renewal.',
    policyChecks: [],
    transactionId: 'TXN-409740',
  },
  {
    id: 'audit-11',
    timestampISO: '2026-08-22T15:05:00+05:30',
    timestampLabel: '5 days ago · 3:05 PM',
    actor: 'Razorpay',
    action: 'Recovery attempt failed',
    caseId: 'RC-1028',
    amount: 18500,
    result: 'failed',
    reason: 'Retry attempt was declined by the issuing bank.',
    policyChecks: [],
    transactionId: 'TXN-409740',
  },
  {
    id: 'audit-12',
    timestampISO: '2026-08-22T15:10:00+05:30',
    timestampLabel: '5 days ago · 3:10 PM',
    actor: 'Agent',
    action: 'Case escalated',
    caseId: 'RC-1028',
    amount: 18500,
    result: 'escalated',
    reason: 'Amount exceeds automatic approval threshold and requires manual review.',
    policyChecks: ['Amount above automatic recovery threshold'],
    transactionId: 'TXN-409740',
  },

  // Case RC-1019 — stopped after hitting the failed-intervention limit
  {
    id: 'audit-13',
    timestampISO: '2026-08-21T09:00:00+05:30',
    timestampLabel: '6 days ago · 9:00 AM',
    actor: 'Agent',
    action: 'Detected revenue risk',
    caseId: 'RC-1019',
    amount: 3400,
    result: 'risk-identified',
    reason: 'Card declined at checkout — insufficient funds.',
    policyChecks: [],
    transactionId: 'TXN-408820',
  },
  {
    id: 'audit-14',
    timestampISO: '2026-08-21T09:30:00+05:30',
    timestampLabel: '6 days ago · 9:30 AM',
    actor: 'Razorpay',
    action: 'Recovery attempt failed',
    caseId: 'RC-1019',
    amount: 3400,
    result: 'failed',
    reason: 'First retry attempt declined by the issuing bank.',
    policyChecks: [],
    transactionId: 'TXN-408820',
  },
  {
    id: 'audit-15',
    timestampISO: '2026-08-21T13:30:00+05:30',
    timestampLabel: '6 days ago · 1:30 PM',
    actor: 'Razorpay',
    action: 'Recovery attempt failed',
    caseId: 'RC-1019',
    amount: 3400,
    result: 'failed',
    reason: 'Second retry attempt declined by the issuing bank.',
    policyChecks: [],
    transactionId: 'TXN-408820',
  },
  {
    id: 'audit-16',
    timestampISO: '2026-08-21T13:31:00+05:30',
    timestampLabel: '6 days ago · 1:31 PM',
    actor: 'Policy Engine',
    action: 'Stopped further attempts',
    caseId: 'RC-1019',
    amount: 3400,
    result: 'stopped',
    reason: 'Maximum of 2 failed interventions reached; automatic recovery halted per policy.',
    policyChecks: ['Stop-after-failure limit reached (2 of 2)'],
    transactionId: 'TXN-408820',
  },
];
