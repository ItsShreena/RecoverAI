import { formatCurrency } from '../../lib/format';
import type { CaseDetailCustomer } from '../../types/recoveryCase';
import { Card, SectionHeader } from '../ui';

interface StatItem {
  label: string;
  value: string;
}

function buildStats(customer: CaseDetailCustomer): StatItem[] {
  return [
    { label: 'Customer name', value: customer.name },
    { label: 'Customer since', value: new Date(customer.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
    { label: 'Total payments', value: String(customer.totalPayments) },
    { label: 'Successful payments', value: String(customer.successfulPayments) },
    { label: 'Failed payments', value: String(customer.failedPayments) },
    { label: 'Average order value', value: formatCurrency(customer.averageOrderValue) },
    { label: 'Segment', value: customer.segment },
  ];
}

interface CustomerContextCardProps {
  customer: CaseDetailCustomer;
}

export function CustomerContextCard({ customer }: CustomerContextCardProps) {
  const stats = buildStats(customer);

  return (
    <Card padding="lg">
      <SectionHeader eyebrow="Background" title="Customer context" />
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 xl:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-xs font-medium uppercase tracking-wide text-fg-muted">{stat.label}</dt>
            <dd className="mt-1 font-mono text-sm text-fg">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
