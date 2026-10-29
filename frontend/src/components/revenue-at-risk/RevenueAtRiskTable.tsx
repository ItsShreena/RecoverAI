import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatCurrency } from '../../lib/format';
import { getRiskLevel, RISK_LEVEL_LABELS } from '../../lib/mockRevenueAtRisk';
import type { RevenueAtRiskCase } from '../../hooks/useRevenueAtRiskCases';
import { Badge, StatusBadge, type StatusVariant } from '../ui';
import { ISSUE_TYPE_OPTIONS, STATUS_OPTIONS } from './RevenueAtRiskFilters';

export type SortKey = 'amount' | 'riskScore' | 'recoveryProbability' | 'createdAt';
export type SortDirection = 'asc' | 'desc';

const ISSUE_TYPE_LABEL = Object.fromEntries(ISSUE_TYPE_OPTIONS.map((o) => [o.value, o.label]));
const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.map((o) => [o.value, o.label]));

const STATUS_VARIANT: Record<string, StatusVariant> = {
  NEW: 'neutral',
  ANALYZING: 'info',
  ACTION_READY: 'info',
  WAITING_APPROVAL: 'warning',
  RECOVERING: 'info',
  RECOVERED: 'success',
  FAILED: 'danger',
  ESCALATED: 'warning',
  STOPPED: 'neutral',
};

const RISK_VARIANT: Record<'low' | 'medium' | 'high', StatusVariant> = {
  low: 'neutral',
  medium: 'warning',
  high: 'danger',
};

const RECOMMENDED_ACTION_LABEL: Record<string, string> = {
  RETRY_PAYMENT: 'Retry Payment',
  SEND_PAYMENT_LINK: 'Send Payment Link',
  SEND_REMINDER: 'Send Reminder',
  ESCALATE: 'Escalate',
  NO_ACTION: 'No Action',
};

const SORTABLE_COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'amount', label: 'Amount' },
  { key: 'riskScore', label: 'Risk Score' },
  { key: 'recoveryProbability', label: 'Recovery Probability' },
  { key: 'createdAt', label: 'Age' },
];

interface RevenueAtRiskTableProps {
  rows: RevenueAtRiskCase[];
  sortKey: SortKey;
  sortDirection: SortDirection;
  onSort: (key: SortKey) => void;
}

function SortHeader({
  column,
  active,
  direction,
  onSort,
}: {
  column: { key: SortKey; label: string };
  active: boolean;
  direction: SortDirection;
  onSort: (key: SortKey) => void;
}) {
  const Icon = active ? (direction === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;
  return (
    <button
      type="button"
      onClick={() => onSort(column.key)}
      className="inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-fg-muted transition-colors hover:text-fg"
    >
      {column.label}
      <Icon className={`h-3 w-3 ${active ? 'text-cyan' : 'text-fg-faint'}`} />
    </button>
  );
}

function ageLabel(createdAt: string): string {
  const days = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000));
  return `${days}d`;
}

export function RevenueAtRiskTable({ rows, sortKey, sortDirection, onSort }: RevenueAtRiskTableProps) {
  const navigate = useNavigate();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left">
            <th className="py-2 pr-4 text-xs font-medium uppercase tracking-wide text-fg-muted">Customer</th>
            <th className="py-2 pr-4 text-xs font-medium uppercase tracking-wide text-fg-muted">Transaction</th>
            <th className="py-2 pr-4">
              <SortHeader column={SORTABLE_COLUMNS[0]} active={sortKey === 'amount'} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2 pr-4 text-xs font-medium uppercase tracking-wide text-fg-muted">Issue</th>
            <th className="py-2 pr-4">
              <SortHeader column={SORTABLE_COLUMNS[1]} active={sortKey === 'riskScore'} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2 pr-4">
              <SortHeader column={SORTABLE_COLUMNS[2]} active={sortKey === 'recoveryProbability'} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2 pr-4">
              <SortHeader column={SORTABLE_COLUMNS[3]} active={sortKey === 'createdAt'} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2 pr-4 text-xs font-medium uppercase tracking-wide text-fg-muted">Recommended Action</th>
            <th className="py-2 pr-0 text-xs font-medium uppercase tracking-wide text-fg-muted">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const riskLevel = getRiskLevel(row.riskScore);
            return (
              <tr
                key={row.id}
                onClick={() => navigate(`/recovery-cases/${row.id}`)}
                tabIndex={0}
                role="link"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') navigate(`/recovery-cases/${row.id}`);
                }}
                className="group cursor-pointer border-b border-line transition-colors last:border-b-0 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
              >
                <td className="py-3 pr-4 font-medium text-fg group-hover:text-cyan">{row.customer}</td>
                <td className="py-3 pr-4 font-mono text-xs text-fg-muted">{row.transactionId.slice(0, 8)}</td>
                <td className="py-3 pr-4 font-mono text-fg">{formatCurrency(row.amount)}</td>
                <td className="py-3 pr-4">
                  <p className="text-fg-muted">{ISSUE_TYPE_LABEL[row.issueType] ?? row.issueType}</p>
                </td>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-fg">{row.riskScore}</span>
                    <StatusBadge variant={RISK_VARIANT[riskLevel]}>{RISK_LEVEL_LABELS[riskLevel]}</StatusBadge>
                  </div>
                </td>
                <td className="py-3 pr-4 font-mono text-fg-muted">{row.recoveryProbability}%</td>
                <td className="py-3 pr-4 font-mono text-fg-muted">{ageLabel(row.createdAt)}</td>
                <td className="py-3 pr-4">
                  <Badge variant="cyan">
                    {row.recommendedAction ? (RECOMMENDED_ACTION_LABEL[row.recommendedAction] ?? row.recommendedAction) : 'Pending'}
                  </Badge>
                </td>
                <td className="py-3 pr-0">
                  <StatusBadge variant={STATUS_VARIANT[row.status] ?? 'neutral'}>{STATUS_LABEL[row.status] ?? row.status}</StatusBadge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
