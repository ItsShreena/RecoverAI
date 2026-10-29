import { AlertTriangle, Bot, FlaskConical, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  MetricCard,
  ProgressBar,
  SectionHeader,
  StatusBadge,
  type StatusVariant,
} from '../components/ui';
import { useRunSimulation } from '../hooks/useRunSimulation';
import { formatCurrency, formatPercent } from '../lib/format';
import type { SimulationCaseResult, SimulationOutcome, SimulationRunResult } from '../types/simulation';

type Phase = 'idle' | 'processing' | 'results';

const OUTCOME_BADGE: Record<SimulationOutcome, StatusVariant> = {
  RECOVERED: 'success',
  FAILED: 'danger',
  STOPPED: 'danger',
  ESCALATED: 'warning',
  REQUIRES_APPROVAL: 'warning',
  BLOCKED: 'danger',
  NO_ACTION: 'neutral',
  NOT_ELIGIBLE: 'neutral',
};

const OUTCOME_LABEL: Record<SimulationOutcome, string> = {
  RECOVERED: 'Recovered',
  FAILED: 'Failed',
  STOPPED: 'Stopped',
  ESCALATED: 'Escalated',
  REQUIRES_APPROVAL: 'Needs approval',
  BLOCKED: 'Blocked',
  NO_ACTION: 'No action needed',
  NOT_ELIGIBLE: 'Already resolved',
};

const INTERVENTION_LABEL: Record<string, string> = {
  RETRY_PAYMENT: 'Retry payment',
  SEND_PAYMENT_LINK: 'Send payment link',
  SEND_REMINDER: 'Send reminder',
  NONE: 'No automated action',
};

function runningTally(cases: SimulationCaseResult[]) {
  let recovered = 0;
  let unresolved = 0;
  for (const c of cases) {
    if (c.outcome === 'RECOVERED') recovered += c.amount;
    else if (c.eligible && c.outcome !== 'NO_ACTION') unresolved += c.amount;
  }
  return { recovered, unresolved };
}

export function AiAgentPage() {
  const simulation = useRunSimulation();
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<SimulationRunResult | null>(null);
  const [cursor, setCursor] = useState(0);

  async function handleRun() {
    setResult(null);
    setCursor(0);
    const data = await simulation.run(500);
    if (!data) return;
    setResult(data);
    setPhase(data.cases.length > 0 ? 'processing' : 'results');
  }

  function handleReset() {
    setPhase('idle');
    setResult(null);
    setCursor(0);
    simulation.reset();
  }

  // Client-side replay of the (already-computed, real) per-case results —
  // the backend runs synchronously and returns the full batch at once, so
  // this animates through it at a readable pace rather than pretending to
  // stream. Subtle by design: a steady progress bar and one case at a time.
  useEffect(() => {
    if (phase !== 'processing' || !result || result.cases.length === 0) return undefined;
    const total = result.cases.length;
    const stepMs = Math.max(6, Math.min(28, Math.round(3200 / total)));

    const id = window.setInterval(() => {
      setCursor((prev) => {
        const next = prev + 1;
        if (next >= total) {
          window.clearInterval(id);
          setPhase('results');
          return total - 1;
        }
        return next;
      });
    }, stepMs);

    return () => window.clearInterval(id);
  }, [phase, result]);

  const total = result?.cases.length ?? 0;
  const currentCase = result?.cases[Math.min(cursor, Math.max(0, total - 1))];
  const progressValue = phase === 'results' ? total : cursor;
  const tally = useMemo(() => (result ? runningTally(result.cases.slice(0, progressValue + 1)) : { recovered: 0, unresolved: 0 }), [result, progressValue]);

  return (
    <div className="flex flex-col gap-6 pb-4">
      <SectionHeader
        eyebrow="RecoverAI"
        title="AI Agent"
        description="Run a full detect → risk → diagnose → policy → intervene → outcome pass across a batch of synthetic recovery cases."
      />

      <div className="flex items-center gap-3 rounded-lg border border-cyan/30 bg-cyan/5 px-4 py-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-cyan/15 text-cyan">
          <FlaskConical className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-cyan">Synthetic Test Mode</p>
          <p className="text-xs text-fg-muted">
            No real money moves and Razorpay is never called. These metrics describe this synthetic run only — not
            real-world performance.
          </p>
        </div>
      </div>

      {phase === 'idle' && (
        <Card padding="lg" className="flex flex-col items-center gap-5 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cyan/10 text-cyan">
            <Bot className="h-7 w-7" />
          </span>
          <div>
            <h3 className="text-xl font-semibold text-fg">Run Synthetic Recovery Simulation</h3>
            <p className="mt-2 max-w-md text-sm text-fg-muted">
              Processes a batch of synthetic recovery cases end-to-end through the same risk, policy, and
              intervention logic RecoverAI uses live — without touching Razorpay or real money.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="cyan">500 cases</Badge>
            <Badge variant="emerald">Synthetic Test Mode</Badge>
          </div>
          <Button size="lg" icon={<Sparkles className="h-4 w-4" />} loading={simulation.status === 'loading'} onClick={handleRun}>
            Run Synthetic Recovery Simulation
          </Button>
          {simulation.status === 'error' && (
            <div className="flex items-center gap-2 rounded-md border border-coral/30 bg-coral/5 px-4 py-3 text-sm text-coral">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {simulation.message}
            </div>
          )}
        </Card>
      )}

      {phase === 'processing' && result && (
        <Card padding="lg" className="flex flex-col gap-5">
          <ProgressBar value={progressValue + 1} max={total} tone="cyan" label={`Processing case ${Math.min(progressValue + 1, total)} of ${total}`} showValue />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-line bg-surface-2 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Current case</p>
              <p className="mt-1 font-mono text-sm text-fg">{currentCase?.caseId}</p>
              <p className="mt-2 text-sm text-fg-muted">Customer</p>
              <p className="text-sm font-medium text-fg">{currentCase?.customer}</p>
            </div>
            <div className="rounded-md border border-line bg-surface-2 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Amount at risk</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-fg">
                {currentCase ? formatCurrency(currentCase.amount) : '—'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-line bg-surface-2 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Current action</p>
              <p className="mt-1.5 text-sm font-medium text-fg">
                {currentCase ? INTERVENTION_LABEL[currentCase.intervention] ?? currentCase.intervention : '—'}
              </p>
            </div>
            <div className="rounded-md border border-line bg-surface-2 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Policy result</p>
              <div className="mt-1.5">
                {currentCase && (
                  <StatusBadge variant={OUTCOME_BADGE[currentCase.outcome]}>{OUTCOME_LABEL[currentCase.outcome]}</StatusBadge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-line pt-4 text-sm">
            <span className="text-fg-muted">Recovered so far</span>
            <span className="font-mono font-semibold text-emerald">{formatCurrency(tally.recovered)}</span>
          </div>
        </Card>
      )}

      {phase === 'results' && result && (
        <div className="flex flex-col gap-6">
          <Card accent="emerald" padding="lg" className="flex flex-col items-center gap-2 text-center">
            <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">Revenue Recovered</p>
            <p className="font-mono text-5xl font-bold text-emerald">{formatCurrency(result.metrics.recoveredRevenue)}</p>
            <p className="text-sm text-fg-muted">
              of {formatCurrency(result.metrics.totalRevenueAtRisk)} processed across {result.metrics.totalCases} synthetic
              cases
            </p>
          </Card>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
            <MetricCard label="Recovery Rate" value={formatPercent(result.metrics.recoveryRate)} />
            <MetricCard label="Cases Processed" value={String(result.metrics.totalCases)} />
            <MetricCard label="Interventions" value={String(result.metrics.interventionsAttempted)} />
            <MetricCard label="Escalations" value={String(result.metrics.escalatedCases)} />
            <MetricCard label="Unresolved Revenue" value={formatCurrency(result.metrics.unresolvedRevenue)} accent="coral" />
          </div>

          <Card padding="lg">
            <SectionHeader
              eyebrow="Exceptions"
              title="Could not be recovered"
              description={`${result.exceptions.length} case${result.exceptions.length === 1 ? '' : 's'} shown, sorted by amount.`}
            />
            {result.exceptions.length === 0 ? (
              <p className="mt-4 text-sm text-fg-muted">Every eligible case in this run was recovered.</p>
            ) : (
              <ul className="mt-4 flex flex-col divide-y divide-line">
                {result.exceptions.map((exception) => (
                  <li key={exception.caseId} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                    <div className="flex-1">
                      <p className="text-sm text-fg-muted">{exception.customer}</p>
                      <p className="mt-0.5 text-sm text-fg">&ldquo;{exception.reason}&rdquo;</p>
                      <p className="mt-1 text-xs text-fg-faint">Next step: {exception.recommendedNextStep}</p>
                    </div>
                    <span className="shrink-0 font-mono text-base font-semibold text-coral">
                      {formatCurrency(exception.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="flex items-center justify-between">
            <p className="text-xs text-fg-faint">
              Run {result.runId} · processed {new Date(result.processedAt).toLocaleString('en-IN')}
            </p>
            <Button variant="secondary" onClick={handleReset}>
              Run again
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
