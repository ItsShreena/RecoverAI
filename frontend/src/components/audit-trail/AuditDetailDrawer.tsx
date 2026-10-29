import { CheckCircle2, X } from 'lucide-react';
import { useEffect } from 'react';
import { formatCurrency } from '../../lib/format';
import { RESULT_LABELS, RESULT_VARIANT, type AuditEvent } from '../../lib/mockAuditTrail';
import { Button, Divider, StatusBadge } from '../ui';

interface AuditDetailDrawerProps {
  event: AuditEvent | null;
  onClose: () => void;
}

export function AuditDetailDrawer({ event, onClose }: AuditDetailDrawerProps) {
  useEffect(() => {
    if (!event) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button
        type="button"
        aria-label="Close details"
        onClick={onClose}
        className="absolute inset-0 bg-ink/70 backdrop-blur-sm"
      />
      <aside className="relative flex h-full w-full max-w-md flex-col border-l border-line bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Audit event</p>
            <h2 className="mt-0.5 text-base font-semibold text-fg">{event.action}</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Field label="Timestamp" value={event.timestampLabel} />
            <Field label="Actor" value={event.actor} />
            <Field label="Action" value={event.action} />
            <Field label="Entity" value={event.caseId} mono />
            <Field label="Amount" value={formatCurrency(event.amount)} mono />
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Result</p>
              <div className="mt-1">
                <StatusBadge variant={RESULT_VARIANT[event.result]}>{RESULT_LABELS[event.result]}</StatusBadge>
              </div>
            </div>
          </div>

          <Divider className="my-5" />

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Reason</p>
            <p className="mt-1.5 text-sm leading-relaxed text-fg">{event.reason}</p>
          </div>

          <Divider className="my-5" />

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Policy checks</p>
            {event.policyChecks.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-2">
                {event.policyChecks.map((check) => (
                  <li key={check} className="flex items-center gap-2 text-sm text-fg">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald" aria-hidden="true" />
                    {check}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-sm text-fg-muted">No policy checks were run for this event.</p>
            )}
          </div>

          <Divider className="my-5" />

          <Field label="Transaction ID" value={event.transactionId} mono />
        </div>
      </aside>
    </div>
  );
}

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">{label}</p>
      <p className={mono ? 'mt-1 font-mono text-sm text-fg' : 'mt-1 text-sm text-fg'}>{value}</p>
    </div>
  );
}
