import { AlertTriangle, Clock, Flame, RefreshCw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import {
  DEFAULT_FILTERS,
  RevenueAtRiskFilters,
  type RiskFilters,
} from '../components/revenue-at-risk/RevenueAtRiskFilters';
import { RevenueAtRiskTable, type SortDirection, type SortKey } from '../components/revenue-at-risk/RevenueAtRiskTable';
import { Button, Card, EmptyState, ErrorState, MetricCard, Skeleton } from '../components/ui';
import { useRevenueAtRiskCases } from '../hooks/useRevenueAtRiskCases';
import { formatCurrency } from '../lib/format';
import { RISK_SUMMARY } from '../lib/mockRevenueAtRisk';

const LIMIT = 8;

function amountRange(filter: RiskFilters['amount']): { minAmount?: number; maxAmount?: number } {
  switch (filter) {
    case 'under-50k':
      return { maxAmount: 49999 };
    case '50k-100k':
      return { minAmount: 50000, maxAmount: 99999 };
    case '100k-200k':
      return { minAmount: 100000, maxAmount: 199999 };
    case 'above-200k':
      return { minAmount: 200000 };
    default:
      return {};
  }
}

export function RevenueAtRiskPage() {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<RiskFilters>(DEFAULT_FILTERS);
  const [sortKey, setSortKey] = useState<SortKey>('amount');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);

  const { minAmount, maxAmount } = amountRange(filters.amount);

  const resource = useRevenueAtRiskCases({
    page,
    limit: LIMIT,
    search: search.trim() || undefined,
    status: filters.status !== 'all' ? filters.status : undefined,
    issueType: filters.issueType !== 'all' ? filters.issueType : undefined,
    minAmount,
    maxAmount,
    sortBy: sortKey,
    sortOrder: sortDirection,
  });

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDirection((direction) => (direction === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('desc');
    }
    setPage(1);
  }

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleFiltersChange(next: RiskFilters) {
    setFilters(next);
    setPage(1);
  }

  const resultCount = resource.status === 'ready' || resource.status === 'empty' ? resource.pagination.total : 0;
  const pageCount = resource.status === 'ready' || resource.status === 'empty' ? resource.pagination.totalPages : 1;
  const currentPage = resource.status === 'ready' || resource.status === 'empty' ? resource.pagination.page : page;

  return (
    <div className="flex flex-col gap-6 pb-4">
      <div>
        <h1 className="text-2xl font-bold text-fg">Revenue at Risk</h1>
        <p className="mt-1 max-w-2xl text-sm text-fg-muted">
          Identify and prioritize revenue that may still be recoverable.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total At Risk"
          value={formatCurrency(RISK_SUMMARY.totalAtRisk)}
          accent="coral"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <MetricCard
          label="High Priority"
          value={formatCurrency(RISK_SUMMARY.highPriority)}
          accent="coral"
          icon={<Flame className="h-4 w-4" />}
        />
        <MetricCard
          label="Potentially Recoverable"
          value={formatCurrency(RISK_SUMMARY.potentiallyRecoverable)}
          accent="cyan"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <MetricCard
          label="Unresolved"
          value={formatCurrency(RISK_SUMMARY.unresolved)}
          accent="amber"
          icon={<Clock className="h-4 w-4" />}
        />
      </div>

      <RevenueAtRiskFilters
        search={search}
        onSearchChange={handleSearchChange}
        filters={filters}
        onFiltersChange={handleFiltersChange}
        resultCount={resultCount}
      />

      <Card padding="lg">
        {resource.status === 'loading' && (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} variant="rect" height={36} />
            ))}
          </div>
        )}

        {resource.status === 'error' && (
          <ErrorState
            title="Unable to load revenue data."
            description={resource.message}
            action={
              <Button size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={resource.refetch}>
                Retry
              </Button>
            }
          />
        )}

        {resource.status === 'empty' && (
          <EmptyState title="No matching cases" description="Try adjusting your search or filters." />
        )}

        {resource.status === 'ready' && (
          <>
            <RevenueAtRiskTable rows={resource.cases} sortKey={sortKey} sortDirection={sortDirection} onSort={handleSort} />

            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <p className="text-xs text-fg-muted">
                Page <span className="font-mono text-fg">{currentPage}</span> of{' '}
                <span className="font-mono text-fg">{pageCount}</span>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage >= pageCount}
                  onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
