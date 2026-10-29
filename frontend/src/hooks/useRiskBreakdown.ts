import { useApiResource } from './useApiResource';
import type { RiskBreakdownItem } from '../types/dashboard';

/** Revenue-at-risk broken down by issue type. "Empty" when every category has zero cases. */
export function useRiskBreakdown() {
  return useApiResource<RiskBreakdownItem[]>('/dashboard/risk-breakdown', (data) =>
    data.every((item) => item.caseCount === 0),
  );
}
