import { ArrowUpRight, CheckCircle2, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { UseApiResourceResult } from '../../hooks/useApiResource';
import { formatCurrency } from '../../lib/format';
import { getRiskLevel, RISK_LEVEL_LABELS } from '../../lib/mockRevenueAtRisk';
import type { PriorityCase } from '../../types/dashboard';
import { Badge, Button, Card, EmptyState, ErrorState, ProgressBar, SectionHeader, Skeleton, StatusBadge, type StatusVariant } from '../ui';

// Dedicated per-case detail routes don't exist yet (Phase 2 scope is fixed).
// Rows link into the existing Recovery Queue, where these cases will live.
const CASE_DESTINATION = '/recovery-queue';

const RISK_LEVEL_VARIANT: Record<'low' | 'medium' | 'high', StatusVariant> = {
  low: 'neutral',
  medium: 'warning',
  high: 'danger',
};

const ISSUE_TYPE_LABEL: Record<string, string> = {
  PAYMENT_FAILURE: 'Payment Failure',
  CHECKOUT_ABANDONMENT: 'Checkout Abandonment',
  SUBSCRIPTION_FAILURE: 'Subscription Failure',
  OVERDUE_RECEIVABLE: 'Overdue Receivable',
};

const RECOMMENDED_ACTION_LABEL: Record<string, string> = {
  RETRY_PAYMENT: 'Retry Payment',
  SEND_PAYMENT_LINK: 'Send Payment Link',
  SEND_REMINDER: 'Send Reminder',
  ESCALATE: 'Escalate',
  NO_ACTION: 'No Action',
};

const STATUS_VARIANT: Record<string, StatusVariant> = {
  NEW: 'neutral',
  ANALYZING: 'info',
  ACTION_READY: 'info',
  WAITING_APPROVAL: 'warning',
  RECOVERING: 'info',
  ESCALATED: 'warning',
};

const STATUS_LABEL: Record<string, string> = {
  NEW: 'New',
  ANALYZING: 'Analyzing',
  ACTION_READY: 'Action Ready',
  WAITING_APPROVAL: 'Waiting Approval',
  RECOVERING: 'Recovering',
  ESCALATED: 'Escalated',
};

interface PriorityCasesTableProps {
  resource: UseApiResourceResult<PriorityCase[]>;
}

export function PriorityCasesTable({ resource }: PriorityCasesTableProps) {
  const navigate = useNavigate();

  return (
    <Card padding="lg">
      <SectionHeader
        eyebrow="Highest priority"
        title="Priority cases"
        description="Highest-risk recovery cases, sorted by risk score."
        action={
          resource.status === 'ready' ? (
            <button
              type="button"
              onClick={() => navigate(CASE_DESTINATION)}
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan hover:underline"
            >
              View recovery queue
              <ArrowUpRight className="h-3 w-3" />
            </button>
          ) : undefined
        }
      />

      {resource.status === 'loading' && (
        <div className="mt-4 flex flex-col gap-3">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} variant="rect" height={40} />
          ))}
        </div>
      )}

      {resource.status === 'error' && (
        <ErrorState
          className="mt-4"
          title="Unable to load priority cases."
          description={resource.message}
          action={
            <Button size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={resource.refetch}>
              Retry
            </Button>
          }
        />
      )}

      {resource.status === 'empty' && (
        <EmptyState
          className="mt-4"
          icon={<CheckCircle2 className="h-6 w-6" />}
          title="No open cases right now"
          description="Every case is resolved — new high-risk cases will show up here as they're detected."
        />
      )}

      {resource.status === 'ready' && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs font-medium uppercase tracking-wide text-fg-muted">
                <th className="py-2 pr-4 font-medium">Customer</th>
                <th className="py-2 pr-4 font-medium">Amount</th>
                <th className="py-2 pr-4 font-medium">Issue</th>
                <th className="py-2 pr-4 font-medium">Risk</th>
                <th className="py-2 pr-4 font-medium">Recovery probability</th>
                <th className="py-2 pr-4 font-medium">Action</th>
                <th className="py-2 pr-0 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {resource.data.map((priorityCase) => {
                const riskLevel = getRiskLevel(priorityCase.riskScore);
                return (
                  <tr
                    key={priorityCase.id}
                    onClick={() => navigate(CASE_DESTINATION)}
                    tabIndex={0}
                    role="link"
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') navigate(CASE_DESTINATION);
                    }}
                    className="group cursor-pointer border-b border-line transition-colors last:border-b-0 hover:bg-surface-2 focus-visible:outline-none focus-visible:bg-surface-2"
                  >
                    <td className="py-3 pr-4 font-medium text-fg group-hover:text-cyan">{priorityCase.customer}</td>
                    <td className="py-3 pr-4 font-mono text-fg">{formatCurrency(priorityCase.amount)}</td>
                    <td className="py-3 pr-4 text-fg-muted">
                      {ISSUE_TYPE_LABEL[priorityCase.issueType] ?? priorityCase.issueType}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge variant={RISK_LEVEL_VARIANT[riskLevel]}>{RISK_LEVEL_LABELS[riskLevel]}</StatusBadge>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-20">
                          <ProgressBar tone="emerald" value={priorityCase.recoveryProbability} />
                        </div>
                        <span className="font-mono text-xs text-fg-muted">{priorityCase.recoveryProbability}%</span>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant="cyan">
                        {priorityCase.recommendedAction
                          ? (RECOMMENDED_ACTION_LABEL[priorityCase.recommendedAction] ?? priorityCase.recommendedAction)
                          : 'Pending analysis'}
                      </Badge>
                    </td>
                    <td className="py-3 pr-0">
                      <StatusBadge variant={STATUS_VARIANT[priorityCase.status] ?? 'neutral'}>
                        {STATUS_LABEL[priorityCase.status] ?? priorityCase.status}
                      </StatusBadge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
