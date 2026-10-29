import { useState } from 'react';
import { apiPostData } from '../lib/api';
import type { ExecuteRecoveryResult } from '../types/recovery';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: ExecuteRecoveryResult };

export function useExecuteRecovery(caseId: string | undefined) {
  const [state, setState] = useState<State>({ status: 'idle' });

  async function execute() {
    if (!caseId) return;
    setState({ status: 'loading' });
    try {
      const data = await apiPostData<ExecuteRecoveryResult>(`/recovery-cases/${caseId}/execute`);
      setState({ status: 'ready', data });
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Execution failed' });
    }
  }

  return { ...state, execute };
}
