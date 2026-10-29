import { PiggyBank, RefreshCw } from 'lucide-react';
import type { UseApiResourceResult } from '../../hooks/useApiResource';
import { formatCurrency } from '../../lib/format';
import type { RiskBreakdownItem } from '../../types/dashboard';
import { Button, Card, EmptyState, ErrorState, ProgressBar, SectionHeader, Skeleton } from '../ui';

interface RiskBreakdownProps {
  resource: UseApiResourceResult<RiskBreakdownItem[]>;
}

export function RiskBreakdown({ resource }: RiskBreakdownProps) {
  return (
    <Card padding="lg" className="flex h-full flex-col">
      <SectionHeader eyebrow="Diagnosis" title="Revenue risk breakdown" />

      {resource.status === 'loading' && (
        <div className="mt-5 flex flex-1 flex-col gap-5">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i}>
              <Skeleton variant="text" width="50%" />
              <Skeleton variant="rect" height={6} className="mt-3 rounded-full" />
            </div>
          ))}
        </div>
      )}

      {resource.status === 'error' && (
        <ErrorState
          className="mt-5 flex-1"
          title="Unable to load risk breakdown."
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
          className="mt-5 flex-1"
          icon={<PiggyBank className="h-6 w-6" />}
          title="No revenue currently at risk"
          description="Nothing needs attention right now — check back once new cases come in."
        />
      )}

      {resource.status === 'ready' && (
        <div className="mt-5 flex flex-1 flex-col gap-5">
          {resource.data.map((category) => (
            <div key={category.issueType}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-medium text-fg">{category.label}</p>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-sm text-fg">{formatCurrency(category.amountAtRisk)}</span>
                  <span className="text-xs text-fg-muted">{category.caseCount} cases</span>
                </div>
              </div>
              <div className="mt-2">
                <ProgressBar tone="coral" value={category.percentage} showValue />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
