import { AlertTriangle, Ban, ExternalLink, ShieldCheck, Zap } from 'lucide-react';
import { useApproveRecovery } from '../../hooks/useApproveRecovery';
import { useExecuteRecovery } from '../../hooks/useExecuteRecovery';
import { Button, Card, SectionHeader, StatusBadge } from '../ui';

interface ActionPanelProps {
  caseId: string;
  /** RecoveryCaseStatus, straight from the persisted CaseDetailResponse — never from ephemeral client state. */
  status: string;
  onUpdated: () => void;
}

// Which button (if any) is shown is derived entirely from the backend's
// persisted case status — never from a client-side guess — so the UI can
// never offer an action the backend policy engine hasn't actually approved.
const EXECUTABLE_STATUSES = new Set(['ACTION_READY']);
const APPROVAL_STATUSES = new Set(['WAITING_APPROVAL']);
const BLOCKED_STATUSES = new Set(['STOPPED', 'ESCALATED']);

export function ActionPanel({ caseId, status, onUpdated }: ActionPanelProps) {
  const approve = useApproveRecovery(caseId);
  const execute = useExecuteRecovery(caseId);

  async function handleApprove() {
    await approve.approve();
    onUpdated();
  }

  async function handleExecute() {
    await execute.execute();
    onUpdated();
  }

  return (
    <Card padding="lg">
      <SectionHeader
        eyebrow="Decision"
        title="Action panel"
        description="Every button here re-checks policy on the backend before touching Razorpay test mode — the UI cannot bypass it."
      />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        {status === 'RECOVERED' && (
          <StatusBadge variant="success">Recovered</StatusBadge>
        )}

        {status === 'FAILED' && (
          <StatusBadge variant="danger">Recovery failed — re-analyze to try again</StatusBadge>
        )}

        {BLOCKED_STATUSES.has(status) && (
          <Button variant="secondary" disabled icon={<Ban className="h-3.5 w-3.5" />}>
            Recovery Blocked
          </Button>
        )}

        {APPROVAL_STATUSES.has(status) && (
          <Button
            variant="secondary"
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
            loading={approve.status === 'loading'}
            onClick={handleApprove}
          >
            Request Merchant Approval
          </Button>
        )}

        {EXECUTABLE_STATUSES.has(status) && (
          <Button
            variant="primary"
            icon={<Zap className="h-3.5 w-3.5" />}
            loading={execute.status === 'loading'}
            onClick={handleExecute}
          >
            Execute Recovery
          </Button>
        )}

        {(status === 'NEW' || status === 'ANALYZING') && (
          <p className="text-sm text-fg-muted">Run analysis above to get a policy decision first.</p>
        )}

        {status === 'RECOVERING' && <p className="text-sm text-fg-muted">Recovery is currently in progress…</p>}
      </div>

      {approve.status === 'error' && (
        <div className="mt-4 flex items-start gap-2 rounded-md border border-coral/30 bg-coral/5 px-4 py-3 text-sm text-coral">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{approve.message}</span>
        </div>
      )}

      {approve.status === 'ready' && (
        <div className="mt-4 rounded-md border border-line bg-surface-2 px-4 py-3 text-sm text-fg-muted">
          Merchant approval recorded. The case is now ready to execute.
        </div>
      )}

      {execute.status === 'error' && (
        <div className="mt-4 flex items-start gap-2 rounded-md border border-coral/30 bg-coral/5 px-4 py-3 text-sm text-coral">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{execute.message}</span>
        </div>
      )}

      {execute.status === 'ready' && (
        <div className="mt-4 rounded-md border border-line bg-surface-2 px-4 py-3 text-sm">
          <p className={execute.data.outcome === 'RECOVERED' ? 'text-emerald' : 'text-coral'}>
            {execute.data.outcome === 'RECOVERED'
              ? 'Recovery executed successfully in Razorpay test mode.'
              : `Recovery ${execute.data.outcome.toLowerCase()}${execute.data.reason ? `: ${execute.data.reason}` : ''}`}
          </p>
          {execute.data.razorpay?.shortUrl && (
            <a
              href={execute.data.razorpay.shortUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-cyan underline underline-offset-2"
            >
              Open test-mode payment link <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}
    </Card>
  );
}
