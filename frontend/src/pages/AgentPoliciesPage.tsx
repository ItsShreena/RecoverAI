import {
  Bell,
  IndianRupee,
  OctagonX,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { AGENT_POLICIES, type AgentPolicy } from '../lib/mockAgentPolicies';
import { formatCurrency } from '../lib/format';
import { Card, type CardAccent } from '../components/ui';

const POLICY_ICONS: Record<string, LucideIcon> = {
  'max-retries': RefreshCw,
  'max-reminders': Bell,
  'max-auto-amount': IndianRupee,
  'approval-threshold': ShieldAlert,
  'stop-after': OctagonX,
  'require-approval': UserCheck,
};

function formatPolicyValue(policy: AgentPolicy): string {
  if (policy.kind === 'boolean') return policy.value ? 'ON' : 'OFF';
  if (policy.kind === 'currency') return formatCurrency(policy.value as number);
  return String(policy.value);
}

export function AgentPoliciesPage() {
  return (
    <div className="flex flex-col gap-6 pb-4">
      <div>
        <h1 className="text-2xl font-bold text-fg">Agent Policies</h1>
        <p className="mt-1 max-w-2xl text-sm text-fg-muted">
          These guardrails bound every action RecoverAI is allowed to take. Nothing below is editable from this
          screen yet.
        </p>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-emerald/30 bg-emerald/5 px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald/15 text-emerald">
          <ShieldCheck className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-emerald">Guardrails Active</p>
          <p className="text-xs text-fg-muted">Every recovery action is constrained by the policies below.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {AGENT_POLICIES.map((policy) => {
          const Icon = POLICY_ICONS[policy.id];
          const accent: CardAccent = policy.id === 'require-approval' ? 'emerald' : 'none';

          return (
            <Card key={policy.id} accent={accent} padding="lg" className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-fg-muted">
                  <Icon className="h-4 w-4" />
                </span>
                <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">{policy.label}</p>
              </div>

              <div className="flex items-baseline gap-2">
                <span className="font-mono text-2xl font-semibold text-fg">{formatPolicyValue(policy)}</span>
                {policy.unitSuffix && <span className="text-sm text-fg-muted">{policy.unitSuffix}</span>}
              </div>

              <p className="text-sm leading-relaxed text-fg-muted">{policy.explanation}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
