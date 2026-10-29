import { useEffect, useState } from 'react';
import { apiGetData, ApiRequestError } from '../lib/api';
import type { CaseDetailResponse } from '../types/recoveryCase';

type State =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: CaseDetailResponse };

export function useRecoveryCaseDetail(caseId: string | undefined) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!caseId) {
      setState({ status: 'not-found' });
      return;
    }

    let cancelled = false;

    async function load() {
      setState({ status: 'loading' });
      try {
        const data = await apiGetData<CaseDetailResponse>(`/recovery-cases/${caseId}`);
        if (!cancelled) setState({ status: 'ready', data });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiRequestError && error.status === 404) {
          setState({ status: 'not-found' });
        } else {
          setState({ status: 'error', message: error instanceof Error ? error.message : 'Failed to load case' });
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [caseId, reloadToken]);

  return { ...state, refetch: () => setReloadToken((t) => t + 1) };
}
