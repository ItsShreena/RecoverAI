import { useState } from 'react';
import { apiPostJson } from '../lib/api';
import type { SimulationRunResult } from '../types/simulation';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: SimulationRunResult };

export function useRunSimulation() {
  const [state, setState] = useState<State>({ status: 'idle' });

  async function run(limit = 500) {
    setState({ status: 'loading' });
    try {
      const data = await apiPostJson<SimulationRunResult>('/simulation/run', { limit });
      setState({ status: 'ready', data });
      return data;
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Simulation failed' });
      return undefined;
    }
  }

  function reset() {
    setState({ status: 'idle' });
  }

  return { ...state, run, reset };
}
