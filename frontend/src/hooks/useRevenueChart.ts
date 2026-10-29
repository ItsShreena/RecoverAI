import { useApiResource } from './useApiResource';
import type { RevenueChartPoint } from '../types/dashboard';

/** 7 days of at-risk vs. recovered revenue. Always returns 7 points (possibly all zero), never "empty". */
export function useRevenueChart() {
  return useApiResource<RevenueChartPoint[]>('/dashboard/revenue-chart');
}
