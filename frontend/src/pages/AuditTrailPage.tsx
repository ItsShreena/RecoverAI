import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AuditDetailDrawer } from '../components/audit-trail/AuditDetailDrawer';
import { AuditTrailTable } from '../components/audit-trail/AuditTrailTable';
import { Card } from '../components/ui';
import { AUDIT_EVENTS, type AuditActor, type AuditEvent } from '../lib/mockAuditTrail';

const ACTORS: AuditActor[] = ['Agent', 'Policy Engine', 'Merchant', 'Razorpay'];

const selectClass =
  'h-9 rounded-md border border-line bg-surface-2 px-2.5 text-sm text-fg outline-none transition-colors focus:border-line-strong';

export function AuditTrailPage() {
  const [search, setSearch] = useState('');
  const [actorFilter, setActorFilter] = useState<AuditActor | 'all'>('all');
  const [selectedEvent, setSelectedEvent] = useState<AuditEvent | null>(null);

  const events = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...AUDIT_EVENTS]
      .filter((event) => {
        if (actorFilter !== 'all' && event.actor !== actorFilter) return false;
        if (query) {
          const haystack = `${event.action} ${event.caseId} ${event.actor}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.timestampISO < b.timestampISO ? 1 : -1));
  }, [search, actorFilter]);

  return (
    <div className="flex flex-col gap-6 pb-4">
      <div>
        <h1 className="text-2xl font-bold text-fg">Audit Trail</h1>
        <p className="mt-1 max-w-2xl text-sm text-fg-muted">
          Every action RecoverAI, the Policy Engine, Razorpay, and your team take is recorded here in order.
        </p>
      </div>

      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-faint" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search action, case, or actor…"
              className="h-9 w-64 rounded-md border border-line bg-surface-2 pl-8 pr-3 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-line-strong"
            />
          </div>
          <select
            aria-label="Actor"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value as AuditActor | 'all')}
            className={selectClass}
          >
            <option value="all">Actor: All</option>
            {ACTORS.map((actor) => (
              <option key={actor} value={actor}>
                {actor}
              </option>
            ))}
          </select>
          <p className="ml-auto text-xs text-fg-muted">
            <span className="font-mono text-fg">{events.length}</span> event{events.length === 1 ? '' : 's'}
          </p>
        </div>
      </Card>

      <Card padding="lg">
        <AuditTrailTable events={events} onSelect={setSelectedEvent} />
      </Card>

      <AuditDetailDrawer event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </div>
  );
}
