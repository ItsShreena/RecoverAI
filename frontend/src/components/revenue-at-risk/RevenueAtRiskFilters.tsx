import { Search, X } from 'lucide-react';
import type { ChangeEvent } from 'react';
import { Button, Card } from '../ui';

export type AmountFilter = 'all' | 'under-50k' | '50k-100k' | '100k-200k' | 'above-200k';

export interface RiskFilters {
  issueType: string;
  status: string;
  amount: AmountFilter;
}

export const DEFAULT_FILTERS: RiskFilters = {
  issueType: 'all',
  status: 'all',
  amount: 'all',
};

export const ISSUE_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'PAYMENT_FAILURE', label: 'Payment Failure' },
  { value: 'CHECKOUT_ABANDONMENT', label: 'Checkout Abandonment' },
  { value: 'SUBSCRIPTION_FAILURE', label: 'Subscription Failure' },
  { value: 'OVERDUE_RECEIVABLE', label: 'Overdue Receivable' },
];

export const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'NEW', label: 'New' },
  { value: 'ANALYZING', label: 'Analyzing' },
  { value: 'ACTION_READY', label: 'Action Ready' },
  { value: 'WAITING_APPROVAL', label: 'Waiting Approval' },
  { value: 'RECOVERING', label: 'Recovering' },
  { value: 'RECOVERED', label: 'Recovered' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'ESCALATED', label: 'Escalated' },
  { value: 'STOPPED', label: 'Stopped' },
];

const selectClass =
  'h-9 rounded-md border border-line bg-surface-2 px-2.5 text-sm text-fg outline-none transition-colors focus:border-line-strong';

interface RevenueAtRiskFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  filters: RiskFilters;
  onFiltersChange: (filters: RiskFilters) => void;
  resultCount: number;
}

export function RevenueAtRiskFilters({
  search,
  onSearchChange,
  filters,
  onFiltersChange,
  resultCount,
}: RevenueAtRiskFiltersProps) {
  const isFiltered = search.trim().length > 0 || Object.values(filters).some((value) => value !== 'all');

  function update<K extends keyof RiskFilters>(key: K, value: RiskFilters[K]) {
    onFiltersChange({ ...filters, [key]: value });
  }

  function handleSelect<K extends keyof RiskFilters>(key: K) {
    return (event: ChangeEvent<HTMLSelectElement>) => update(key, event.target.value as RiskFilters[K]);
  }

  function clearAll() {
    onSearchChange('');
    onFiltersChange(DEFAULT_FILTERS);
  }

  return (
    <Card padding="sm">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-faint" />
            <input
              type="text"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search customer or transaction…"
              className="h-9 w-64 rounded-md border border-line bg-surface-2 pl-8 pr-3 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-line-strong"
            />
          </div>

          <select
            aria-label="Issue Type"
            value={filters.issueType}
            onChange={handleSelect('issueType')}
            className={selectClass}
          >
            <option value="all">Issue Type: All</option>
            {ISSUE_TYPE_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select aria-label="Status" value={filters.status} onChange={handleSelect('status')} className={selectClass}>
            <option value="all">Status: All</option>
            {STATUS_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select aria-label="Amount" value={filters.amount} onChange={handleSelect('amount')} className={selectClass}>
            <option value="all">Amount: Any</option>
            <option value="under-50k">Under ₹50,000</option>
            <option value="50k-100k">₹50,000–₹1,00,000</option>
            <option value="100k-200k">₹1,00,000–₹2,00,000</option>
            <option value="above-200k">Above ₹2,00,000</option>
          </select>

          {isFiltered && (
            <Button variant="ghost" size="sm" icon={<X className="h-3.5 w-3.5" />} onClick={clearAll}>
              Clear
            </Button>
          )}
        </div>

        <p className="text-xs text-fg-muted">
          Showing <span className="font-mono text-fg">{resultCount}</span> case{resultCount === 1 ? '' : 's'}
        </p>
      </div>
    </Card>
  );
}
