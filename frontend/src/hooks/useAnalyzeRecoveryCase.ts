import { useState } from 'react';
import { apiPostData } from '../lib/api';
import type { AnalysisResult } from '../types/analysis';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: AnalysisResult };

export function useAnalyzeRecoveryCase(caseId: string | undefined) {
  const [state, setState] = useState<State>({ status: 'idle' });

  async function analyze() {
    if (!caseId) return;
    setState({ status: 'loading' });
    try {
      const data = await apiPostData<AnalysisResult>(`/recovery-cases/${caseId}/analyze`);
      setState({ status: 'ready', data });
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Analysis failed' });
    }
  }

  return { ...state, analyze };
}
