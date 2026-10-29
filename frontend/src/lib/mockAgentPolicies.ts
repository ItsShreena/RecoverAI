/**
 * Local static mock data describing RecoverAI's current guardrail
 * configuration. Read-only display for this phase — no backend calls,
 * no persistence.
 */

export type PolicyValueKind = 'count' | 'currency' | 'boolean';

export interface AgentPolicy {
  id: string;
  label: string;
  value: number | boolean;
  kind: PolicyValueKind;
  unitSuffix?: string;
  explanation: string;
}

export const AGENT_POLICIES: AgentPolicy[] = [
  {
    id: 'max-retries',
    label: 'Maximum automatic retries',
    value: 2,
    kind: 'count',
    explanation: 'RecoverAI will attempt to retry a failed payment automatically up to 2 times before pausing for review.',
  },
  {
    id: 'max-reminders',
    label: 'Maximum reminders',
    value: 2,
    kind: 'count',
    explanation: 'RecoverAI will send at most 2 payment reminders to a customer before escalating the case.',
  },
  {
    id: 'max-auto-amount',
    label: 'Maximum automatic recovery amount',
    value: 5000,
    kind: 'currency',
    explanation: 'RecoverAI will never automatically execute a recovery action above ₹5,000.',
  },
  {
    id: 'approval-threshold',
    label: 'Approval required above',
    value: 5000,
    kind: 'currency',
    explanation: 'Any recovery action above ₹5,000 requires explicit merchant approval before it runs.',
  },
  {
    id: 'stop-after',
    label: 'Stop after',
    value: 2,
    kind: 'count',
    unitSuffix: 'failed interventions',
    explanation: 'If 2 recovery attempts fail for the same case, RecoverAI stops and escalates instead of retrying further.',
  },
  {
    id: 'require-approval',
    label: 'Require human approval',
    value: true,
    kind: 'boolean',
    explanation: 'When enabled, RecoverAI pauses every recovery action for merchant approval before execution, regardless of amount.',
  },
];
