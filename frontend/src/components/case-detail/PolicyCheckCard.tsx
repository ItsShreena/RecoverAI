import { CheckCircle2 } from 'lucide-react';
import { Card, SectionHeader } from '../ui';

interface PolicyCheckCardProps {
  checks: string[];
}

export function PolicyCheckCard({ checks }: PolicyCheckCardProps) {
  return (
    <Card padding="lg">
      <SectionHeader eyebrow="Guardrails" title="Policy check" />
      <ul className="mt-4 flex flex-col gap-3">
        {checks.map((check) => (
          <li key={check} className="flex items-center gap-2.5 text-sm text-fg">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
            {check}
          </li>
        ))}
      </ul>
    </Card>
  );
}
