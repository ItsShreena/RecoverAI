import { useApiResource } from './useApiResource';
import type { ActivityEvent } from '../types/dashboard';

/** Latest audit log events. "Empty" when there's no activity yet. */
export function useActivity() {
  return useApiResource<ActivityEvent[]>('/dashboard/activity', (data) => data.length === 0);
}
