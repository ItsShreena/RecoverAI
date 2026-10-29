import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export type CardAccent = 'none' | 'cyan' | 'emerald' | 'amber' | 'coral';
export type CardPadding = 'sm' | 'md' | 'lg';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Left status rail — mirrors the fixed semantic color meanings. */
  accent?: CardAccent;
  padding?: CardPadding;
}

const accentClasses: Record<CardAccent, string> = {
  none: 'border-l border-l-line',
  cyan: 'border-l-2 border-l-cyan',
  emerald: 'border-l-2 border-l-emerald',
  amber: 'border-l-2 border-l-amber',
  coral: 'border-l-2 border-l-coral',
};

const paddingClasses: Record<CardPadding, string> = {
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({ accent = 'none', padding = 'md', className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-line bg-surface',
        accentClasses[accent],
        paddingClasses[padding],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
