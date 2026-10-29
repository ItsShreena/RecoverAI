import { Bot } from 'lucide-react';
import type { CaseDetailCase, CaseDetailDecision } from '../../types/recoveryCase';
import { Badge, Card, Divider, ProgressBar } from '../ui';

const RECOMMENDED_ACTION_LABEL: Record<string, string> = {
  RETRY_PAYMENT: 'Retry Payment',
  SEND_PAYMENT_LINK: 'Send Payment Link',
  SEND_REMINDER: 'Send Reminder',
  ESCALATE: 'Escalate',
  NO_ACTION: 'No Action',
};

interface AiDiagnosisPanelProps {
  caseData: CaseDetailCase;
  latestDecision: CaseDetailDecision | null;
}

export function AiDiagnosisPanel({ caseData, latestDecision }: AiDiagnosisPanelProps) {
  return (
    <Card accent="cyan" padding="lg">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan/10 text-cyan">
          <Bot className="h-4 w-4" />
        </span>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan">AI Diagnosis</p>
      </div>
      <p className="mt-3 max-w-3xl text-base leading-relaxed text-fg">
        {latestDecision ? latestDecision.reasoning : 'No AI diagnosis has been recorded for this case yet.'}
      </p>

      <Divider className="my-6" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recovery probability */}
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Estimated Recovery Probability</p>
          <p className="mt-2 font-mono text-4xl font-semibold text-fg">{caseData.recoveryProbability}%</p>
          <div className="mt-3">
            <ProgressBar tone="emerald" value={caseData.recoveryProbability} />
          </div>
          <p className="mt-3 text-xs text-fg-muted">
            Estimated from available transaction and customer history. This is not a scientifically validated
            probability.
          </p>
        </div>

        {/* Recommended action */}
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">Recommended Action</p>
          <div className="mt-2">
            <Badge variant="cyan" className="px-3 py-1 text-sm">
              {caseData.recommendedAction
                ? (RECOMMENDED_ACTION_LABEL[caseData.recommendedAction] ?? caseData.recommendedAction).toUpperCase()
                : 'PENDING ANALYSIS'}
            </Badge>
          </div>
          <p className="mt-3 text-sm text-fg-muted">
            {latestDecision ? latestDecision.reasoning : 'This case has not been diagnosed by the agent yet.'}
          </p>
        </div>
      </div>
    </Card>
  );
}
