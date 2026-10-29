import { useBackendHealth } from '../hooks/useBackendHealth';
import { StatusBadge, type StatusVariant } from './ui/StatusBadge';

/**
 * Tiny development indicator that pings GET /api/health and shows
 * whether the backend is reachable. Not production functionality.
 */
export function BackendHealthIndicator() {
  const { status, health } = useBackendHealth();

  const config: Record<typeof status, { variant: StatusVariant; label: string }> = {
    checking: { variant: 'neutral', label: 'Checking backend…' },
    online: { variant: 'success', label: `Backend online (${health?.service ?? 'unknown'})` },
    offline: { variant: 'danger', label: 'Backend unreachable' },
  };

  const { variant, label } = config[status];

  return <StatusBadge variant={variant}>{label}</StatusBadge>;
}
