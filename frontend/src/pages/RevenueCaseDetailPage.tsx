import { ArrowLeft, RefreshCw, SearchX } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ActionPanel } from '../components/case-detail/ActionPanel';
import { AiDiagnosisPanel } from '../components/case-detail/AiDiagnosisPanel';
import { AnalysisPanel } from '../components/case-detail/AnalysisPanel';
import { CaseTimeline } from '../components/case-detail/CaseTimeline';
import { CustomerContextCard } from '../components/case-detail/CustomerContextCard';
import { PolicyCheckCard } from '../components/case-detail/PolicyCheckCard';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, StatusBadge } from '../components/ui';
import { useRecoveryCaseDetail } from '../hooks/useRecoveryCaseDetail';
import { formatCurrency } from '../lib/format';

const ISSUE_TYPE_LABEL: Record<string, string> = {
  PAYMENT_FAILURE: 'Payment Failure',
  CHECKOUT_ABANDONMENT: 'Checkout Abandonment',
  SUBSCRIPTION_FAILURE: 'Subscription Failure',
  OVERDUE_RECEIVABLE: 'Overdue Receivable',
};

function extractPolicyChecks(metadata: unknown): string[] | null {
  if (metadata && typeof metadata === 'object' && 'policyChecks' in metadata) {
    const checks = (metadata as { policyChecks?: unknown }).policyChecks;
    if (Array.isArray(checks)) return checks.filter((c): c is string => typeof c === 'string');
  }
  return null;
}

export function RevenueCaseDetailPage() {
  const { caseId } = useParams<{ caseId: string }>();
  const resource = useRecoveryCaseDetail(caseId);

  return (
    <div className="flex flex-col gap-6 pb-4">
      <Link
        to="/revenue-at-risk"
        className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Revenue at Risk
      </Link>

      {resource.status === 'loading' && (
        <div className="flex flex-col gap-6">
          <div>
            <Skeleton variant="text" width="30%" className="h-7" />
            <Skeleton variant="text" width="40%" className="mt-3" />
          </div>
          <Card padding="lg">
            <Skeleton variant="rect" height={140} />
          </Card>
          <Card padding="lg">
            <Skeleton variant="rect" height={180} />
          </Card>
        </div>
      )}

      {resource.status === 'not-found' && (
        <EmptyState
          icon={<SearchX className="h-6 w-6" />}
          title="Case not found"
          description="This recovery case doesn't exist or may have been removed."
        />
      )}

      {resource.status === 'error' && (
        <ErrorState
          title="Unable to load this case."
          description={resource.message}
          action={
            <Button size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={resource.refetch}>
              Retry
            </Button>
          }
        />
      )}

      {resource.status === 'ready' && (
        <>
          {(() => {
            const { data } = resource;
            const latestDecision = data.agentDecisions[0] ?? null;
            const policyChecks =
              data.auditTimeline
                .slice()
                .reverse()
                .map((event) => extractPolicyChecks(event.metadata))
                .find((checks) => checks !== null) ?? [];

            return (
              <>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold text-fg">Case #{data.case.id.slice(0, 8)}</h1>
                    <StatusBadge variant="info" className="uppercase tracking-wide">
                      {data.case.status}
                    </StatusBadge>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <div>
                      <span className="text-fg-muted">Amount</span>{' '}
                      <span className="font-mono font-semibold text-fg">{formatCurrency(data.case.amount)}</span>
                    </div>
                    <div className="hidden h-4 w-px bg-line sm:block" aria-hidden="true" />
                    <div className="flex items-center gap-2">
                      <span className="text-fg-muted">Issue</span>
                      <Badge variant="coral">{ISSUE_TYPE_LABEL[data.case.issueType] ?? data.case.issueType}</Badge>
                    </div>
                  </div>
                </div>

                <CustomerContextCard customer={data.customer} />

                <AnalysisPanel caseId={data.case.id} onAnalyzed={resource.refetch} />

                <AiDiagnosisPanel caseData={data.case} latestDecision={latestDecision} />

                {policyChecks.length > 0 && <PolicyCheckCard checks={policyChecks} />}

                <ActionPanel caseId={data.case.id} status={data.case.status} onUpdated={resource.refetch} />

                <CaseTimeline events={data.auditTimeline} />
              </>
            );
          })()}
        </>
      )}
    </div>
  );
}
