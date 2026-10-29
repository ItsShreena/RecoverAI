export interface CaseDetailCase {
  id: string;
  amount: number;
  issueType: string;
  riskScore: number;
  recoveryProbability: number;
  recommendedAction: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaseDetailCustomer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  segment: string;
  totalPayments: number;
  successfulPayments: number;
  failedPayments: number;
  averageOrderValue: number;
  createdAt: string;
}

export interface CaseDetailTransaction {
  id: string;
  amount: number;
  currency: string;
  status: string;
  issueType: string | null;
  razorpayPaymentId: string | null;
  razorpayOrderId: string | null;
  failureReason: string | null;
  retryCount: number;
  createdAt: string;
}

export interface CaseDetailAction {
  id: string;
  actionType: string;
  status: string;
  reason: string | null;
  executedAt: string | null;
}

export interface CaseDetailDecision {
  id: string;
  recommendation: string;
  confidence: number;
  reasoning: string;
  createdAt: string;
}

export interface CaseDetailAuditEvent {
  id: string;
  actor: string;
  action: string;
  result: string;
  amount: number | null;
  metadata: unknown;
  createdAt: string;
}

export interface CaseDetailResponse {
  case: CaseDetailCase;
  customer: CaseDetailCustomer;
  transaction: CaseDetailTransaction;
  previousActions: CaseDetailAction[];
  agentDecisions: CaseDetailDecision[];
  auditTimeline: CaseDetailAuditEvent[];
}
