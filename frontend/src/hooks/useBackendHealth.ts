import { useEffect, useState } from 'react';
import { apiGet } from '../lib/api';
import type { HealthResponse } from '../types/health';

export type BackendStatus = 'checking' | 'online' | 'offline';

/**
 * Polls GET /api/health and reports whether the backend is reachable.
 * Intended as a tiny dev-time indicator, not production monitoring.
 */
export function useBackendHealth(pollIntervalMs = 10_000) {
  const [status, setStatus] = useState<BackendStatus>('checking');
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      try {
        const data = await apiGet<HealthResponse>('/health');
        if (!cancelled) {
          setHealth(data);
          setStatus('online');
        }
      } catch {
        if (!cancelled) {
          setHealth(null);
          setStatus('offline');
        }
      }
    }

    check();
    const id = setInterval(check, pollIntervalMs);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [pollIntervalMs]);

  return { status, health };
}
