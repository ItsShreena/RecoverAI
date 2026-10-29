import { AlertTriangle, ArrowDownRight, Bot, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  MetricCard,
  ProgressBar,
  SectionHeader,
  Skeleton,
  StatusBadge,
  Tooltip,
} from '../components/ui';
import { formatCurrency, formatPercent } from '../lib/format';

const buttonVariants = ['primary', 'secondary', 'ghost', 'danger'] as const;
const badgeVariants = ['neutral', 'cyan', 'emerald', 'amber', 'coral'] as const;
const cardAccents = ['cyan', 'emerald', 'amber', 'coral'] as const;

export function ComponentShowcasePage() {
  const [loading, setLoading] = useState(false);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-cyan">Internal / Phase 1</p>
        <h1 className="mt-1 text-2xl font-bold text-fg">Component showcase</h1>
        <p className="mt-2 max-w-xl text-sm text-fg-muted">
          Reusable design-system primitives for RecoverAI. Color meaning stays fixed everywhere:
          cyan = AI/system activity, emerald = money recovered, amber = warning / approval required,
          coral = revenue at risk / failure.
        </p>
      </div>

      {/* Financial formatting */}
      <section className="flex flex-col gap-4">
        <SectionHeader eyebrow="Formatting" title="Currency & percentage" description="Indian lakh/crore grouping via Intl.NumberFormat." />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard label="Revenue recovered" value={formatCurrency(342500)} accent="emerald" trend={{ label: formatPercent(12.4), tone: 'positive' }} icon={<ShieldCheck className="h-4 w-4" />} />
          <MetricCard label="Revenue at risk" value={formatCurrency(1250000, { compact: true })} accent="coral" trend={{ label: formatPercent(-4.1), tone: 'negative' }} icon={<AlertTriangle className="h-4 w-4" />} />
          <MetricCard label="Recovery rate" value={formatPercent(64.7)} accent="cyan" trend={{ label: formatPercent(0, { isPercentageNumber: false }), tone: 'neutral' }} icon={<Bot className="h-4 w-4" />} />
        </div>
      </section>

      {/* Buttons */}
      <section className="flex flex-col gap-4">
        <SectionHeader eyebrow="Actions" title="Button" description="Four variants, three sizes, and a loading state." />
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            {buttonVariants.map((variant) => (
              <Button key={variant} variant={variant}>
                {variant}
              </Button>
            ))}
            <Button variant="primary" icon={<Zap className="h-3.5 w-3.5" />}>
              With icon
            </Button>
            <Button variant="secondary" loading={loading} onClick={() => setLoading((v) => !v)}>
              {loading ? 'Loading…' : 'Toggle loading'}
            </Button>
            <Button variant="ghost" size="sm">
              Small
            </Button>
            <Button variant="primary" size="lg">
              Large
            </Button>
            <Button variant="danger" disabled>
              Disabled
            </Button>
          </div>
        </Card>
      </section>

      {/* Badges & status */}
      <section className="flex flex-col gap-4">
        <SectionHeader eyebrow="Labels" title="Badge & StatusBadge" description="Badge for generic tags, StatusBadge for system state." />
        <Card>
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {badgeVariants.map((variant) => (
                <Badge key={variant} variant={variant}>
                  {variant}
                </Badge>
              ))}
            </div>
            <Divider />
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge variant="info">AI diagnosing</StatusBadge>
              <StatusBadge variant="success">Recovered</StatusBadge>
              <StatusBadge variant="warning">Approval required</StatusBadge>
              <StatusBadge variant="danger">At risk</StatusBadge>
              <StatusBadge variant="neutral">Idle</StatusBadge>
            </div>
          </div>
        </Card>
      </section>

      {/* Cards */}
      <section className="flex flex-col gap-4">
        <SectionHeader eyebrow="Containers" title="Card" description="Base surface with an optional semantic accent rail." />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cardAccents.map((accent) => (
            <Card key={accent} accent={accent}>
              <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">Accent</p>
              <p className="mt-1 text-sm text-fg">{accent}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Progress */}
      <section className="flex flex-col gap-4">
        <SectionHeader eyebrow="Indicators" title="ProgressBar" description="Semantic tone tracks the same fixed color meaning." />
        <Card>
          <div className="flex flex-col gap-5">
            <ProgressBar tone="cyan" value={72} label="Diagnosis progress" showValue />
            <ProgressBar tone="emerald" value={64.7} label="Recovery rate" showValue />
            <ProgressBar tone="amber" value={38} label="Approvals pending" showValue />
            <ProgressBar tone="coral" value={91} label="Revenue at risk" showValue />
          </div>
        </Card>
      </section>

      {/* Avatar, Tooltip, Divider */}
      <section className="flex flex-col gap-4">
        <SectionHeader eyebrow="People & structure" title="Avatar, Tooltip, Divider" />
        <Card>
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <Avatar name="Asha Rao" size="sm" />
              <Avatar name="Devika Nair" size="md" />
              <Avatar name="RecoverAI Bot" size="lg" />
            </div>
            <Divider orientation="vertical" className="h-8" />
            <Tooltip content="Retries a failed payment via Razorpay Test Mode">
              <span className="cursor-default rounded-md border border-line bg-surface-2 px-3 py-1.5 text-sm text-fg-muted">
                Hover for tooltip
              </span>
            </Tooltip>
          </div>
          <div className="mt-5">
            <Divider label="Section divider" />
          </div>
        </Card>
      </section>

      {/* Skeleton */}
      <section className="flex flex-col gap-4">
        <SectionHeader eyebrow="Loading" title="Skeleton" description="Placeholder shapes for text, blocks, and avatars." />
        <Card>
          <div className="flex items-center gap-4">
            <Skeleton variant="circle" width={40} height={40} />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton variant="text" width="40%" />
              <Skeleton variant="text" width="70%" />
            </div>
          </div>
          <Skeleton variant="rect" height={80} className="mt-4" />
        </Card>
      </section>

      {/* Empty & error states */}
      <section className="flex flex-col gap-4">
        <SectionHeader eyebrow="Fallbacks" title="EmptyState & ErrorState" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <EmptyState
            icon={<ArrowDownRight className="h-6 w-6" />}
            title="No recovery actions yet"
            description="Once RecoverAI detects at-risk revenue, recovery attempts will show up here."
            action={<Button size="sm">Configure detection</Button>}
          />
          <ErrorState
            title="Couldn't reach Razorpay"
            description="The last sync attempt failed. Check your API credentials and try again."
            action={
              <Button size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />}>
                Retry
              </Button>
            }
          />
        </div>
      </section>
    </div>
  );
}
