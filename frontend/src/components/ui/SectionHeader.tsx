import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface SectionHeaderProps {
  /** Small cyan label above the title, e.g. "LIVE MONITORING" */
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function SectionHeader({ eyebrow, title, description, action, className }: SectionHeaderProps) {
  return (
    <div className={cn('flex items-start justify-between gap-4 border-b border-line pb-4', className)}>
      <div>
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan">{eyebrow}</p>
        )}
        <h2 className={cn('text-lg font-semibold text-fg', eyebrow && 'mt-1')}>{title}</h2>
        {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
