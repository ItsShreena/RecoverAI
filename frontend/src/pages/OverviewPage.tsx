import { AlertTriangle, ListChecks, Percent, RefreshCw, ShieldAlert, ShieldCheck, type LucideIcon } from 'lucide-react';
import { ActivityFeed } from '../components/overview/ActivityFeed';
import { PriorityCasesTable } from '../components/overview/PriorityCasesTable';
import { RevenueChart } from '../components/overview/RevenueChart';
import { RiskBreakdown } from '../components/overview/RiskBreakdown';
import { Badge, Button, Card, ErrorState, MetricCard, Skeleton, StatusBadge, type CardAccent } from '../components/ui';
import { useActivity } from '../hooks/useActivity';
import { useDashboardSummary } from '../hooks/useDashboardSummary';
import { usePriorityCases } from '../hooks/usePriorityCases';
import { useRevenueChart } from '../hooks/useRevenueChart';
import { useRiskBreakdown } from '../hooks/useRiskBreakdown';
import { formatCurrency, formatPercent } from '../lib/format';

interface KpiVisual {
  icon: LucideIcon;
  accent: CardAccent;
}

// Green stays reserved for revenue actually recovered; red stays reserved
// for revenue at risk. Everything else uses cyan (system), amber (needs
// attention), or no accent (plain operational count).
const KPI_VISUALS: Record<string, KpiVisual> = {
  revenueAtRisk: { icon: AlertTriangle, accent: 'coral' },
  recoveredRevenue: { icon: ShieldCheck, accent: 'emerald' },
  recoveryRate: { icon: Percent, accent: 'cyan' },
  activeCases: { icon: ListChecks, accent: 'none' },
  escalatedCases: { icon: ShieldAlert, accent: 'amber' },
};

function KpiSkeletonRow() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {Array.from({ length: 5 }, (_, i) => (
        <Card key={i} padding="md">
          <Skeleton variant="text" width="60%" />
          <Skeleton variant="text" width="40%" className="mt-3 h-7" />
        </Card>
      ))}
    </div>
  );
}

export function OverviewPage() {
  const summary = useDashboardSummary();
  const revenueChart = useRevenueChart();
  const riskBreakdown = useRiskBreakdown();
  const activity = useActivity();
  const priorityCases = usePriorityCases();

  return (
    <div className="flex flex-col gap-8 pb-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant="success">Agent Operational</StatusBadge>
          <Badge variant="amber">Razorpay Test Mode</Badge>
        </div>
        <div>
          <h1 className="text-2xl font-bold text-fg">Revenue Control Tower</h1>
          <p className="mt-1 max-w-2xl text-sm text-fg-muted">
            Monitor revenue at risk and let RecoverAI safely close the recovery loop.
          </p>
        </div>
      </div>

      {summary.status === 'loading' && <KpiSkeletonRow />}

      {summary.status === 'error' && (
        <ErrorState
          title="Unable to load dashboard summary."
          description={summary.message}
          action={
            <Button size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={summary.refetch}>
              Retry
            </Button>
          }
        />
      )}

      {summary.status === 'ready' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <MetricCard
            label="Revenue at Risk"
            value={formatCurrency(summary.data.revenueAtRisk)}
            accent={KPI_VISUALS.revenueAtRisk.accent}
            icon={<KPI_VISUALS.revenueAtRisk.icon className="h-4 w-4" />}
          />
          <MetricCard
            label="Revenue Recovered"
            value={formatCurrency(summary.data.recoveredRevenue)}
            accent={KPI_VISUALS.recoveredRevenue.accent}
            icon={<KPI_VISUALS.recoveredRevenue.icon className="h-4 w-4" />}
          />
          <MetricCard
            label="Recovery Rate"
            value={formatPercent(summary.data.recoveryRate)}
            accent={KPI_VISUALS.recoveryRate.accent}
            icon={<KPI_VISUALS.recoveryRate.icon className="h-4 w-4" />}
          />
          <MetricCard
            label="Active Cases"
            value={new Intl.NumberFormat('en-IN').format(summary.data.activeCases)}
            accent={KPI_VISUALS.activeCases.accent}
            icon={<KPI_VISUALS.activeCases.icon className="h-4 w-4" />}
          />
          <MetricCard
            label="Escalated"
            value={new Intl.NumberFormat('en-IN').format(summary.data.escalatedCases)}
            accent={KPI_VISUALS.escalatedCases.accent}
            icon={<KPI_VISUALS.escalatedCases.icon className="h-4 w-4" />}
          />
        </div>
      )}

      <RevenueChart resource={revenueChart} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <RiskBreakdown resource={riskBreakdown} />
        <ActivityFeed resource={activity} />
      </div>

      <PriorityCasesTable resource={priorityCases} />
    </div>
  );
}
