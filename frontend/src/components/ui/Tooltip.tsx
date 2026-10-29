import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface TooltipProps {
  content: string;
  children: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
}

/** CSS-only hover tooltip. Intentionally simple: no portal, no auto-flip positioning. */
export function Tooltip({ content, children, side = 'top' }: TooltipProps) {
  const sideClasses: Record<NonNullable<TooltipProps['side']>, string> = {
    top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
    bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
    left: 'right-full top-1/2 mr-2 -translate-y-1/2',
    right: 'left-full top-1/2 ml-2 -translate-y-1/2',
  };

  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-line bg-surface-3 px-2 py-1 text-xs text-fg opacity-0 shadow-lg transition-opacity duration-100 group-hover:opacity-100',
          sideClasses[side],
        )}
      >
        {content}
      </span>
    </span>
  );
}
