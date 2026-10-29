import { useState } from 'react';
import { apiPostData } from '../lib/api';
import type { ApproveRecoveryResult } from '../types/recovery';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: ApproveRecoveryResult };

export function useApproveRecovery(caseId: string | undefined) {
  const [state, setState] = useState<State>({ status: 'idle' });

  async function approve() {
    if (!caseId) return;
    setState({ status: 'loading' });
    try {
      const data = await apiPostData<ApproveRecoveryResult>(`/recovery-cases/${caseId}/approve`);
      setState({ status: 'ready', data });
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Approval failed' });
    }
  }

  return { ...state, approve };
}
