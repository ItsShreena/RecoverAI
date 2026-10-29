import { useApiResource } from './useApiResource';
import type { DashboardSummary } from '../types/dashboard';

/** Revenue at risk, recovered revenue, recovery rate, and case counts — never "empty" (always has numbers, even if zero). */
export function useDashboardSummary() {
  return useApiResource<DashboardSummary>('/dashboard/summary');
}
