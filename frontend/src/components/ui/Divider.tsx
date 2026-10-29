import { cn } from '../../lib/cn';

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  /** Optional centered label, only used with horizontal orientation. */
  label?: string;
  className?: string;
}

export function Divider({ orientation = 'horizontal', label, className }: DividerProps) {
  if (orientation === 'vertical') {
    return <div role="separator" aria-orientation="vertical" className={cn('w-px self-stretch bg-line', className)} />;
  }

  if (label) {
    return (
      <div role="separator" className={cn('flex items-center gap-3', className)}>
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs font-medium uppercase tracking-wide text-fg-faint">{label}</span>
        <span className="h-px flex-1 bg-line" />
      </div>
    );
  }

  return <div role="separator" className={cn('h-px w-full bg-line', className)} />;
}
