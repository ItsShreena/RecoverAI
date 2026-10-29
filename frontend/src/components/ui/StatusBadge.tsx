import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export type StatusVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: StatusVariant;
}

/**
 * Fixed semantic mapping used everywhere in RecoverAI:
 * success = money recovered, warning = approval required,
 * danger = revenue at risk / failure, info = AI/system activity.
 */
const variantClasses: Record<StatusVariant, { pill: string; dot: string }> = {
  success: { pill: 'border-emerald/30 bg-emerald/10 text-emerald', dot: 'bg-emerald' },
  warning: { pill: 'border-amber/30 bg-amber/10 text-amber', dot: 'bg-amber' },
  danger: { pill: 'border-coral/30 bg-coral/10 text-coral', dot: 'bg-coral' },
  info: { pill: 'border-cyan/30 bg-cyan/10 text-cyan', dot: 'bg-cyan' },
  neutral: { pill: 'border-line bg-surface-2 text-fg-muted', dot: 'bg-fg-faint' },
};

export function StatusBadge({ variant = 'neutral', className, children, ...props }: StatusBadgeProps) {
  const c = variantClasses[variant];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        c.pill,
        className,
      )}
      {...props}
    >
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', c.dot)} aria-hidden="true" />
      {children}
    </span>
  );
}
