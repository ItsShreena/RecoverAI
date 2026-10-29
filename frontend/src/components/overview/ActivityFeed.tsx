import { Radio, RefreshCw } from 'lucide-react';
import type { UseApiResourceResult } from '../../hooks/useApiResource';
import { formatCurrency, formatRelativeTime } from '../../lib/format';
import type { ActivityEvent } from '../../types/dashboard';
import { Button, Card, EmptyState, ErrorState, SectionHeader, Skeleton, StatusBadge, type StatusVariant } from '../ui';

const RESULT_VARIANT: Record<string, StatusVariant> = {
  'risk-identified': 'danger',
  recommended: 'info',
  'policy-checked': 'info',
  approved: 'info',
  executed: 'info',
  recovered: 'success',
  failed: 'danger',
  escalated: 'warning',
  stopped: 'warning',
};

const RESULT_LABEL: Record<string, string> = {
  'risk-identified': 'Risk Identified',
  recommended: 'Recommended',
  'policy-checked': 'Policy Checked',
  approved: 'Approved',
  executed: 'Executed',
  recovered: 'Recovered',
  failed: 'Failed',
  escalated: 'Escalated',
  stopped: 'Stopped',
};

interface ActivityFeedProps {
  resource: UseApiResourceResult<ActivityEvent[]>;
}

export function ActivityFeed({ resource }: ActivityFeedProps) {
  return (
    <Card padding="lg" className="flex h-full flex-col">
      <SectionHeader
        eyebrow="Live"
        title="AI activity feed"
        action={
          resource.status === 'ready' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan">
              <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan" />
              </span>
              Live
            </span>
          ) : undefined
        }
      />

      {resource.status === 'loading' && (
        <div className="mt-4 flex flex-1 flex-col gap-4">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex items-center justify-between gap-3">
              <Skeleton variant="text" width="60%" />
              <Skeleton variant="text" width="20%" />
            </div>
          ))}
        </div>
      )}

      {resource.status === 'error' && (
        <ErrorState
          className="mt-4 flex-1"
          title="Unable to load activity."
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
          className="mt-4 flex-1"
          icon={<Radio className="h-6 w-6" />}
          title="No activity yet"
          description="Agent, policy, and recovery events will show up here as they happen."
        />
      )}

      {resource.status === 'ready' && (
        <ul className="mt-2 flex flex-1 flex-col divide-y divide-line overflow-y-auto">
          {resource.data.map((item, index) => (
            <li
              key={`${item.caseId}-${item.timestamp}-${index}`}
              className="flex items-center justify-between gap-3 py-3 first:pt-3 last:pb-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-16 shrink-0 font-mono text-xs text-fg-faint">{formatRelativeTime(item.timestamp)}</span>
                <p className="truncate text-sm text-fg">{item.action}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {item.amount !== null && (
                  <span className="font-mono text-xs text-fg-muted">{formatCurrency(item.amount)}</span>
                )}
                <StatusBadge variant={RESULT_VARIANT[item.result] ?? 'neutral'}>
                  {RESULT_LABEL[item.result] ?? item.result}
                </StatusBadge>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
