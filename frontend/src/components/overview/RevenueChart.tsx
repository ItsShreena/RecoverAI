import { RefreshCw } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { UseApiResourceResult } from '../../hooks/useApiResource';
import { formatCurrency } from '../../lib/format';
import type { RevenueChartPoint } from '../../types/dashboard';
import { Button, Card, ErrorState, SectionHeader, Skeleton } from '../ui';

interface ChartTooltipEntry {
  dataKey: string;
  name: string;
  value: number;
  color: string;
}

interface ChartTooltipProps {
  active?: boolean;
  label?: string;
  payload?: ChartTooltipEntry[];
}

function ChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-md border border-line bg-surface-3 px-3 py-2 shadow-lg">
      <p className="text-xs font-medium text-fg-muted">{label}</p>
      <div className="mt-1.5 flex flex-col gap-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center gap-2 text-xs">
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: entry.color }} aria-hidden="true" />
            <span className="text-fg-muted">{entry.name}</span>
            <span className="font-mono text-fg">{formatCurrency(entry.value, { compact: true })}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatDayLabel(isoDate: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(new Date(`${isoDate}T00:00:00`));
}

interface RevenueChartProps {
  resource: UseApiResourceResult<RevenueChartPoint[]>;
}

export function RevenueChart({ resource }: RevenueChartProps) {
  return (
    <Card padding="lg">
      <SectionHeader
        eyebrow="Trend"
        title="Revenue at Risk vs Revenue Recovered"
        action={resource.status === 'ready' ? <span className="text-xs font-medium text-fg-muted">Last 7 days</span> : undefined}
      />

      {resource.status === 'loading' && <Skeleton variant="rect" height={288} className="mt-5" />}

      {resource.status === 'error' && (
        <ErrorState
          className="mt-5"
          title="Unable to load revenue data."
          description={resource.message}
          action={
            <Button size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={resource.refetch}>
              Retry
            </Button>
          }
        />
      )}

      {resource.status === 'ready' && (
        <div className="mt-5 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={resource.data.map((point) => ({
                date: formatDayLabel(point.date),
                atRisk: point.revenueAtRisk,
                recovered: point.revenueRecovered,
              }))}
              margin={{ top: 4, right: 8, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient id="riskFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-coral)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="var(--color-coral)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="recoveredFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-emerald)" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="var(--color-emerald)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-line)" vertical={false} />
              <XAxis
                dataKey="date"
                stroke="var(--color-line)"
                tick={{ fill: 'var(--color-fg-muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                stroke="var(--color-line)"
                tick={{ fill: 'var(--color-fg-muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(value) => formatCurrency(Number(value), { compact: true })}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--color-line-strong)' }} />
              <Legend
                verticalAlign="top"
                height={28}
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: 12, color: 'var(--color-fg-muted)' }}
              />
              <Area
                type="monotone"
                dataKey="atRisk"
                name="Revenue at Risk"
                stroke="var(--color-coral)"
                fill="url(#riskFill)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 3 }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="recovered"
                name="Revenue Recovered"
                stroke="var(--color-emerald)"
                fill="url(#recoveredFill)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 3 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
