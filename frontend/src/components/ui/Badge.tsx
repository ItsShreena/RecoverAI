import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export type BadgeVariant = 'neutral' | 'cyan' | 'emerald' | 'amber' | 'coral';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'border-line bg-surface-2 text-fg-muted',
  cyan: 'border-cyan/30 bg-cyan/10 text-cyan',
  emerald: 'border-emerald/30 bg-emerald/10 text-emerald',
  amber: 'border-amber/30 bg-amber/10 text-amber',
  coral: 'border-coral/30 bg-coral/10 text-coral',
};

/** Generic labeled pill for tags/categories. For system status, use StatusBadge instead. */
export function Badge({ variant = 'neutral', className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
