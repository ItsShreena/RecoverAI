import { useEffect, useState } from 'react';
import { apiGetData } from '../lib/api';

export type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'empty' }
  | { status: 'ready'; data: T };

export type UseApiResourceResult<T> = ResourceState<T> & { refetch: () => void };

/**
 * Internal helper shared by the five dashboard hooks (useDashboardSummary,
 * useRevenueChart, useRiskBreakdown, useActivity, usePriorityCases) — not
 * a public hook itself. Fetches `path` via the centralized API client,
 * exposes loading/error/empty/ready state, and a refetch for retry
 * buttons.
 */
export function useApiResource<T>(path: string, isEmpty: (data: T) => boolean = () => false): UseApiResourceResult<T> {
  const [state, setState] = useState<ResourceState<T>>({ status: 'loading' });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState({ status: 'loading' });
      try {
        const data = await apiGetData<T>(path);
        if (cancelled) return;
        setState(isEmpty(data) ? { status: 'empty' } : { status: 'ready', data });
      } catch (error) {
        if (cancelled) return;
        setState({ status: 'error', message: error instanceof Error ? error.message : 'Failed to load data' });
      }
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, reloadToken]);

  return { ...state, refetch: () => setReloadToken((t) => t + 1) };
}
