import type { CSSProperties } from 'react';
import { cn } from '../../lib/cn';

export type SkeletonVariant = 'text' | 'rect' | 'circle';

export interface SkeletonProps {
  variant?: SkeletonVariant;
  width?: number | string;
  height?: number | string;
  className?: string;
}

const variantClasses: Record<SkeletonVariant, string> = {
  text: 'h-3.5 rounded',
  rect: 'rounded-lg',
  circle: 'rounded-full',
};

export function Skeleton({ variant = 'text', width, height, className }: SkeletonProps) {
  const style: CSSProperties = { width, height };
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse bg-surface-2', variantClasses[variant], className)}
      style={style}
    />
  );
}
