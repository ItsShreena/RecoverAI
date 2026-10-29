export interface ExecuteRecoveryResult {
  caseId: string;
  actionId: string;
  actionType: string;
  outcome: 'RECOVERED' | 'FAILED' | 'STOPPED';
  reason?: string;
  razorpay?: {
    orderId?: string;
    status?: string;
    paymentLinkId?: string;
    shortUrl?: string;
  };
}

export interface ApproveRecoveryResult {
  caseId: string;
  status: string;
  policyDecision: 'APPROVED' | 'REQUIRES_APPROVAL' | 'BLOCKED';
  policyReason: string;
}
