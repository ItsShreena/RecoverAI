export interface DashboardSummary {
  revenueAtRisk: number;
  recoveredRevenue: number;
  /** 0-100, recoveredRevenue as a percentage of all revenue that has ever entered a recovery case. */
  recoveryRate: number;
  activeCases: number;
  escalatedCases: number;
  totalTransactions: number;
}

export interface RevenueChartPoint {
  /** YYYY-MM-DD */
  date: string;
  revenueAtRisk: number;
  revenueRecovered: number;
}

export interface RiskBreakdownItem {
  issueType: string;
  label: string;
  caseCount: number;
  amountAtRisk: number;
  /** 0-100, this issue type's share of total amountAtRisk across all issue types. */
  percentage: number;
}

export interface ActivityEvent {
  timestamp: string;
  actor: string;
  action: string;
  amount: number | null;
  caseId: string;
  result: string;
}

export interface PriorityCase {
  id: string;
  customer: string;
  amount: number;
  issueType: string;
  riskScore: number;
  recoveryProbability: number;
  recommendedAction: string | null;
  status: string;
}
