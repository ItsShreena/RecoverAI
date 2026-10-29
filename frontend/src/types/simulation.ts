export type SimulationPolicyDecision = 'APPROVED' | 'REQUIRES_APPROVAL' | 'BLOCKED' | 'NOT_APPLICABLE';

export type SimulationOutcome =
  | 'RECOVERED'
  | 'FAILED'
  | 'STOPPED'
  | 'ESCALATED'
  | 'REQUIRES_APPROVAL'
  | 'BLOCKED'
  | 'NO_ACTION'
  | 'NOT_ELIGIBLE';

export interface SimulationCaseResult {
  caseId: string;
  customer: string;
  amount: number;
  issueType: string;
  riskScore: number;
  recoveryProbability: number;
  eligible: boolean;
  recommendation: string;
  intervention: string;
  policyDecision: SimulationPolicyDecision;
  outcome: SimulationOutcome;
  reason: string;
  nextStep: string;
}

export interface SimulationExceptionCase {
  caseId: string;
  customer: string;
  amount: number;
  reason: string;
  recommendedNextStep: string;
}

export interface SimulationMetrics {
  totalCases: number;
  totalRevenueAtRisk: number;
  eligibleCases: number;
  interventionsAttempted: number;
  recoveredRevenue: number;
  recoveryRate: number;
  failedRecoveries: number;
  escalatedCases: number;
  stoppedCases: number;
  unresolvedRevenue: number;
}

export interface SimulationRunResult {
  runId: string;
  mode: 'SYNTHETIC_TEST_MODE';
  processedAt: string;
  requestedLimit: number;
  metrics: SimulationMetrics;
  exceptions: SimulationExceptionCase[];
  cases: SimulationCaseResult[];
  notes: string[];
}
