import type { CustomerSegment, IssueType } from '@prisma/client';
import { z } from 'zod';
import { GEMINI_MODEL, getGeminiClient } from './geminiClient.js';

/**
 * SAFETY INVARIANT: this module only ever produces a *recommendation*.
 * It never calls Razorpay, never touches RecoveryAction/execution state,
 * and has no access to any client capable of moving money. The
 * deterministic Policy Engine (policyEngine.ts) is solely responsible
 * for deciding whether a recommendation is allowed to proceed.
 */

export const ALLOWED_RECOMMENDATIONS = [
  'RETRY_PAYMENT',
  'SEND_PAYMENT_LINK',
  'SEND_REMINDER',
  'ESCALATE',
  'NO_ACTION',
] as const;

export type Recommendation = (typeof ALLOWED_RECOMMENDATIONS)[number];

export interface DiagnosisInput {
  amount: number;
  issueType: IssueType;
  riskScore: number;
  recoveryProbability: number;
  riskFactors: string[];
  customerName: string;
  customerSegment: CustomerSegment;
  customerSuccessfulPayments: number;
  customerFailedPayments: number;
  transactionRetryCount: number;
  transactionFailureReason: string | null;
}

export interface DiagnosisResult {
  diagnosis: string;
  recommendation: Recommendation;
  reasoning: string;
  confidence: number;
  factors: string[];
  requiresApproval: boolean;
  /** 'gemini' if a real model call produced this, 'fallback' if Gemini was unavailable or returned something invalid. */
  source: 'gemini' | 'fallback';
  fallbackReason?: string;
}

const diagnosisSchema = z.object({
  diagnosis: z.string().min(1),
  recommendation: z.enum(ALLOWED_RECOMMENDATIONS),
  reasoning: z.string().min(1),
  confidence: z.number().min(0).max(100),
  factors: z.array(z.string()),
  requiresApproval: z.boolean(),
});

function buildPrompt(input: DiagnosisInput): string {
  return `You are a payment recovery diagnosis assistant for an Indian merchant platform.
You may ONLY recommend an action — you cannot execute payments, refunds, or any
financial operation. A separate deterministic policy system decides whether
your recommendation is actually allowed to run.

Case facts:
- Amount at risk: ₹${input.amount}
- Issue type: ${input.issueType}
- Deterministic risk score (0-100, already calculated, do not recompute): ${input.riskScore}
- Deterministic recovery probability (already calculated, do not recompute): ${input.recoveryProbability}%
- Risk factors already identified: ${input.riskFactors.join('; ')}
- Customer: ${input.customerName}, segment ${input.customerSegment}
- Customer history: ${input.customerSuccessfulPayments} successful payments, ${input.customerFailedPayments} failed payments
- This transaction's retry count so far: ${input.transactionRetryCount}
- Failure reason on the transaction (if any): ${input.transactionFailureReason ?? 'none recorded'}

Respond with ONLY a JSON object (no markdown fences, no prose) with exactly these fields:
{
  "diagnosis": "one or two sentence plain-English diagnosis of why this revenue is at risk",
  "recommendation": one of "RETRY_PAYMENT" | "SEND_PAYMENT_LINK" | "SEND_REMINDER" | "ESCALATE" | "NO_ACTION",
  "reasoning": "why this recommendation follows from the facts above",
  "confidence": number from 0 to 100,
  "factors": ["short factor phrase", "..."],
  "requiresApproval": boolean, true if this recommendation seems risky enough to want a human to sign off
}`;
}

function buildFallback(reason: string): DiagnosisResult {
  return {
    diagnosis: `Automated diagnosis unavailable — ${reason}.`,
    recommendation: 'ESCALATE',
    reasoning: 'Escalating to a human reviewer because the AI diagnosis could not be completed or returned an invalid response.',
    confidence: 0,
    factors: [],
    requiresApproval: true,
    source: 'fallback',
    fallbackReason: reason,
  };
}

function extractJson(text: string): unknown {
  // Gemini sometimes wraps JSON in ```json fences even when asked not to.
  const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Calls Gemini for a diagnosis and validates the response strictly.
 * Any failure — no API key, network error, malformed JSON, or a
 * response that doesn't match the required shape/enum — results in a
 * safe ESCALATE fallback. This function never throws; the caller can
 * always trust the returned DiagnosisResult.
 */
export async function diagnoseRecoveryCase(input: DiagnosisInput): Promise<DiagnosisResult> {
  const client = getGeminiClient();
  if (!client) {
    return buildFallback('GEMINI_API_KEY is not configured');
  }

  let rawText: string | undefined;
  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: buildPrompt(input),
      config: { responseMimeType: 'application/json', temperature: 0.2 },
    });
    rawText = response.text;
  } catch (error) {
    return buildFallback(`Gemini request failed (${error instanceof Error ? error.message : 'unknown error'})`);
  }

  if (!rawText) {
    return buildFallback('Gemini returned an empty response');
  }

  let parsedJson: unknown;
  try {
    parsedJson = extractJson(rawText);
  } catch {
    return buildFallback('Gemini response was not valid JSON');
  }

  const validated = diagnosisSchema.safeParse(parsedJson);
  if (!validated.success) {
    return buildFallback('Gemini response did not match the required schema');
  }

  return { ...validated.data, source: 'gemini' };
}
