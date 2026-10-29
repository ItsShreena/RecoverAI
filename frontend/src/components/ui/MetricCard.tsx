import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Card, type CardAccent } from './Card';

export type MetricTrendTone = 'positive' | 'negative' | 'neutral';

export interface MetricTrend {
  /** Pre-formatted delta text, e.g. "+12.4%" or "-₹8,200" */
  label: string;
  tone: MetricTrendTone;
}

export interface MetricCardProps {
  label: string;
  /** Pre-formatted value, e.g. from formatCurrency()/formatPercent() */
  value: string;
  icon?: ReactNode;
  trend?: MetricTrend;
  accent?: CardAccent;
  className?: string;
}

const trendClasses: Record<MetricTrendTone, string> = {
  positive: 'text-emerald',
  negative: 'text-coral',
  neutral: 'text-fg-muted',
};

const trendIcon: Record<MetricTrendTone, ReactNode> = {
  positive: <TrendingUp className="h-3.5 w-3.5" />,
  negative: <TrendingDown className="h-3.5 w-3.5" />,
  neutral: <Minus className="h-3.5 w-3.5" />,
};

export function MetricCard({ label, value, icon, trend, accent = 'none', className }: MetricCardProps) {
  return (
    <Card accent={accent} className={className}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">{label}</p>
        {icon && <span className="text-fg-faint">{icon}</span>}
      </div>
      <p className="mt-2 font-mono text-3xl font-semibold leading-none text-fg">{value}</p>
      {trend && (
        <div className={cn('mt-3 inline-flex items-center gap-1 text-xs font-medium', trendClasses[trend.tone])}>
          {trendIcon[trend.tone]}
          <span className="font-mono">{trend.label}</span>
        </div>
      )}
    </Card>
  );
}
