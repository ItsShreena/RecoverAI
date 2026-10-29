import { useApiResource } from './useApiResource';
import type { PriorityCase } from '../types/dashboard';

/** Highest-risk open cases. "Empty" when there are no open cases needing attention. */
export function usePriorityCases(limit?: number) {
  const path = limit ? `/dashboard/priority-cases?limit=${limit}` : '/dashboard/priority-cases';
  return useApiResource<PriorityCase[]>(path, (data) => data.length === 0);
}
