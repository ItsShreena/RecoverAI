import { cn } from '../../lib/cn';

export type ProgressTone = 'cyan' | 'emerald' | 'amber' | 'coral';

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: ProgressTone;
  label?: string;
  showValue?: boolean;
  className?: string;
}

const toneClasses: Record<ProgressTone, string> = {
  cyan: 'bg-cyan',
  emerald: 'bg-emerald',
  amber: 'bg-amber',
  coral: 'bg-coral',
};

export function ProgressBar({
  value,
  max = 100,
  tone = 'cyan',
  label,
  showValue = false,
  className,
}: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));

  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          {label && <span className="text-fg-muted">{label}</span>}
          {showValue && <span className="font-mono text-fg">{Math.round(pct)}%</span>}
        </div>
      )}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={cn('h-full rounded-full', toneClasses[tone])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
