import { Bot, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import { useAnalyzeRecoveryCase } from '../../hooks/useAnalyzeRecoveryCase';
import { Badge, Button, Card, Divider, ProgressBar, StatusBadge, type StatusVariant } from '../ui';

const RECOMMENDATION_LABEL: Record<string, string> = {
  RETRY_PAYMENT: 'Retry Payment',
  SEND_PAYMENT_LINK: 'Send Payment Link',
  SEND_REMINDER: 'Send Reminder',
  ESCALATE: 'Escalate',
  NO_ACTION: 'No Action',
};

const POLICY_DECISION_VARIANT: Record<string, StatusVariant> = {
  APPROVED: 'success',
  REQUIRES_APPROVAL: 'warning',
  BLOCKED: 'danger',
};

const FINAL_STATUS_VARIANT: Record<string, StatusVariant> = {
  ACTION_READY: 'info',
  WAITING_APPROVAL: 'warning',
  ESCALATED: 'warning',
  STOPPED: 'neutral',
};

const FINAL_STATUS_LABEL: Record<string, string> = {
  ACTION_READY: 'Action Ready',
  WAITING_APPROVAL: 'Waiting Approval',
  ESCALATED: 'Escalated',
  STOPPED: 'Stopped',
};

interface AnalysisPanelProps {
  caseId: string;
  onAnalyzed: () => void;
}

export function AnalysisPanel({ caseId, onAnalyzed }: AnalysisPanelProps) {
  const resource = useAnalyzeRecoveryCase(caseId);

  async function handleAnalyze() {
    await resource.analyze();
    onAnalyzed();
  }

  return (
    <Card accent="cyan" padding="lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan/10 text-cyan">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan">AI Recovery Decision Engine</p>
            <p className="text-xs text-fg-muted">Risk Engine → Gemini Diagnosis → Policy Engine</p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          icon={<Bot className="h-3.5 w-3.5" />}
          loading={resource.status === 'loading'}
          onClick={handleAnalyze}
        >
          {resource.status === 'ready' ? 'Re-analyze Case' : 'Analyze Case'}
        </Button>
      </div>

      {resource.status === 'error' && (
        <div className="mt-4 rounded-md border border-coral/30 bg-coral/5 px-4 py-3 text-sm text-coral">
          {resource.message}
        </div>
      )}

      {resource.status === 'ready' && (
        <>
          <Divider className="my-5" />

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">AI Diagnosis</p>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-fg">{resource.data.diagnosis}</p>
            {resource.data.diagnosisSource === 'fallback' && (
              <p className="mt-1.5 text-xs text-amber">
                AI diagnosis was unavailable — this case was automatically escalated for safety.
              </p>
            )}
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Risk Score</p>
              <p className="mt-1 font-mono text-3xl font-semibold text-fg">{resource.data.riskScore}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {resource.data.riskFactors.map((factor) => (
                  <Badge key={factor} variant="coral">
                    {factor}
                  </Badge>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Recovery Probability</p>
              <p className="mt-1 font-mono text-3xl font-semibold text-fg">{resource.data.recoveryProbability}%</p>
              <div className="mt-2">
                <ProgressBar tone="emerald" value={resource.data.recoveryProbability} />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Recommended Action</p>
              <div className="mt-1">
                <Badge variant="cyan" className="px-2.5 py-1 text-sm">
                  {(RECOMMENDATION_LABEL[resource.data.recommendation] ?? resource.data.recommendation).toUpperCase()}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-fg-muted">
                Confidence: <span className="font-mono text-fg">{resource.data.confidence}%</span>
              </p>
            </div>
          </div>

          <div className="mt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Reasoning</p>
            <p className="mt-1.5 text-sm text-fg-muted">{resource.data.reasoning}</p>
          </div>

          <Divider className="my-5" />

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Policy Checks</p>
            <ul className="mt-2 flex flex-col gap-2">
              {resource.data.policyChecks.map((check) => (
                <li key={check.check} className="flex items-center gap-2 text-sm">
                  {check.passed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
                  )}
                  <span className={check.passed ? 'text-fg' : 'text-fg-muted'}>{check.check}</span>
                </li>
              ))}
            </ul>
          </div>

          <Divider className="my-5" />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Final Decision</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <StatusBadge variant={POLICY_DECISION_VARIANT[resource.data.policyDecision]}>
                  Policy: {resource.data.policyDecision.replace(/_/g, ' ')}
                </StatusBadge>
                <StatusBadge variant={FINAL_STATUS_VARIANT[resource.data.finalStatus] ?? 'neutral'}>
                  {FINAL_STATUS_LABEL[resource.data.finalStatus] ?? resource.data.finalStatus}
                </StatusBadge>
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs text-fg-muted">{resource.data.policyReason}</p>
        </>
      )}
    </Card>
  );
}
