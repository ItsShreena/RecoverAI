import { Bot, ShieldCheck, User, Zap, type LucideIcon } from 'lucide-react';
import { formatCurrency } from '../../lib/format';
import { RESULT_LABELS, RESULT_VARIANT, type AuditActor, type AuditEvent } from '../../lib/mockAuditTrail';
import { StatusBadge } from '../ui';

const ACTOR_ICONS: Record<AuditActor, LucideIcon> = {
  Agent: Bot,
  'Policy Engine': ShieldCheck,
  Merchant: User,
  Razorpay: Zap,
};

interface AuditTrailTableProps {
  events: AuditEvent[];
  onSelect: (event: AuditEvent) => void;
}

export function AuditTrailTable({ events, onSelect }: AuditTrailTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs font-medium uppercase tracking-wide text-fg-muted">
            <th className="py-2 pr-4 font-medium">Timestamp</th>
            <th className="py-2 pr-4 font-medium">Actor</th>
            <th className="py-2 pr-4 font-medium">Action</th>
            <th className="py-2 pr-4 font-medium">Case</th>
            <th className="py-2 pr-4 font-medium">Amount</th>
            <th className="py-2 pr-0 font-medium">Result</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => {
            const ActorIcon = ACTOR_ICONS[event.actor];
            return (
              <tr
                key={event.id}
                onClick={() => onSelect(event)}
                tabIndex={0}
                role="button"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSelect(event);
                }}
                className="group cursor-pointer border-b border-line transition-colors last:border-b-0 hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
              >
                <td className="py-3 pr-4 font-mono text-xs text-fg-muted">{event.timestampLabel}</td>
                <td className="py-3 pr-4">
                  <span className="inline-flex items-center gap-1.5 text-fg">
                    <ActorIcon className="h-3.5 w-3.5 text-fg-faint" aria-hidden="true" />
                    {event.actor}
                  </span>
                </td>
                <td className="py-3 pr-4 font-medium text-fg group-hover:text-cyan">{event.action}</td>
                <td className="py-3 pr-4 font-mono text-xs text-fg-muted">{event.caseId}</td>
                <td className="py-3 pr-4 font-mono text-fg">{formatCurrency(event.amount)}</td>
                <td className="py-3 pr-0">
                  <StatusBadge variant={RESULT_VARIANT[event.result]}>{RESULT_LABELS[event.result]}</StatusBadge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
