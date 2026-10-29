import { useEffect, useState } from 'react';
import { apiGetData } from '../lib/api';

export interface RevenueAtRiskCase {
  id: string;
  customer: string;
  transactionId: string;
  amount: number;
  issueType: string;
  riskScore: number;
  recoveryProbability: number;
  recommendedAction: string | null;
  status: string;
  createdAt: string;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface RevenueAtRiskParams {
  page: number;
  limit: number;
  search?: string;
  status?: string;
  issueType?: string;
  minAmount?: number;
  maxAmount?: number;
  sortBy: 'amount' | 'riskScore' | 'recoveryProbability' | 'createdAt';
  sortOrder: 'asc' | 'desc';
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'empty'; pagination: Pagination }
  | { status: 'ready'; cases: RevenueAtRiskCase[]; pagination: Pagination };

function buildQueryString(params: RevenueAtRiskParams): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
  return new URLSearchParams(entries as [string, string][]).toString();
}

export function useRevenueAtRiskCases(params: RevenueAtRiskParams) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [reloadToken, setReloadToken] = useState(0);
  const queryString = buildQueryString(params);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState({ status: 'loading' });
      try {
        const result = await apiGetData<{ cases: RevenueAtRiskCase[]; pagination: Pagination }>(
          `/revenue-at-risk?${queryString}`,
        );
        if (cancelled) return;
        setState(
          result.cases.length === 0
            ? { status: 'empty', pagination: result.pagination }
            : { status: 'ready', cases: result.cases, pagination: result.pagination },
        );
      } catch (error) {
        if (cancelled) return;
        setState({ status: 'error', message: error instanceof Error ? error.message : 'Failed to load cases' });
      }
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryString, reloadToken]);

  return { ...state, refetch: () => setReloadToken((t) => t + 1) };
}
