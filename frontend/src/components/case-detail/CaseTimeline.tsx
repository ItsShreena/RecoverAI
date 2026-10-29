import { Check } from 'lucide-react';
import type { CaseDetailAuditEvent } from '../../types/recoveryCase';
import { Card, SectionHeader } from '../ui';

interface CaseTimelineProps {
  events: CaseDetailAuditEvent[];
}

export function CaseTimeline({ events }: CaseTimelineProps) {
  return (
    <Card padding="lg">
      <SectionHeader eyebrow="History" title="Timeline" />
      <ol className="mt-5 flex flex-col">
        {events.map((event, index) => {
          const isLast = index === events.length - 1;
          // The most recent event represents the case's current state.
          const isCurrent = isLast;
          return (
            <li key={event.id} className="relative flex gap-3 pb-6 last:pb-0">
              {!isLast && <span className="absolute left-[11px] top-6 h-full w-px bg-line" aria-hidden="true" />}
              <span
                className={
                  isCurrent
                    ? 'relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-cyan bg-surface'
                    : 'relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald/15 text-emerald'
                }
              >
                {isCurrent ? (
                  <span className="h-2 w-2 rounded-full bg-cyan" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
              <div className="pt-0.5">
                <p className={isCurrent ? 'text-sm font-medium text-cyan' : 'text-sm font-medium text-fg'}>
                  {event.action}
                </p>
                <p className="mt-0.5 font-mono text-xs text-fg-muted">
                  {new Date(event.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  {' · '}
                  {event.actor}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
