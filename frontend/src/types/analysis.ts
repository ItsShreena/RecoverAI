export interface PolicyCheckResult {
  check: string;
  passed: boolean;
}

export interface AnalysisResult {
  caseId: string;
  riskScore: number;
  riskFactors: string[];
  recoveryProbability: number;
  diagnosis: string;
  recommendation: string;
  reasoning: string;
  confidence: number;
  diagnosisFactors: string[];
  requiresApproval: boolean;
  diagnosisSource: 'gemini' | 'fallback';
  policyDecision: 'APPROVED' | 'REQUIRES_APPROVAL' | 'BLOCKED';
  policyChecks: PolicyCheckResult[];
  policyReason: string;
  finalStatus: string;
}
