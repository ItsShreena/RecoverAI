import { getRazorpayClient } from './razorpayClient.js';

/**
 * SAFETY INVARIANT: this is the ONLY module in RecoverAI allowed to call
 * Razorpay. Gemini (aiDiagnosisService.ts) never imports this. The policy
 * engine never imports this. Only recoveryExecutionService.ts calls into
 * this module, and only after every policy/approval pre-check has passed.
 *
 * Scope is deliberately narrow — exactly the two actions the bounded
 * recovery workflow needs:
 *   1. retryPayment    — the RETRY_PAYMENT action (Razorpay Orders API)
 *   2. sendPaymentLink — the optional SEND_PAYMENT_LINK action (Razorpay
 *                        Payment Links API)
 * No refunds, no subscriptions, no webhooks, no settlements, no live mode.
 */

export interface RetryPaymentResult {
  ok: boolean;
  orderId?: string;
  status?: string;
  reason?: string;
}

export interface PaymentLinkResult {
  ok: boolean;
  paymentLinkId?: string;
  shortUrl?: string;
  status?: string;
  reason?: string;
}

function toPaise(amountInRupees: number): number {
  return Math.round(amountInRupees * 100);
}

function describeRazorpayError(error: unknown, context: string): string {
  if (error && typeof error === 'object' && 'error' in error) {
    const inner = (error as { error?: { description?: string } }).error;
    if (inner?.description) return `Razorpay error while ${context}: ${inner.description}`;
  }
  const message = error instanceof Error ? error.message : 'unknown error';
  return `Razorpay error while ${context}: ${message}`;
}

/**
 * RETRY_PAYMENT action.
 *
 * Creates a Razorpay TEST MODE order representing the retry attempt, then
 * immediately fetches it back to VERIFY Razorpay actually registered it
 * with the amount/currency requested.
 *
 * Note on scope: a Razorpay order only moves to "paid" once a customer
 * completes checkout (Checkout.js + a real/test card) — that step requires
 * customer interaction and is out of scope for a bounded backend-only
 * action ("do not implement unnecessary Razorpay features"). "Verified"
 * here means Razorpay test mode accepted and echoed back this exact
 * attempt; that acceptance + verification is the bounded test-mode result
 * this layer reports as the outcome of the RETRY_PAYMENT action. A real
 * Razorpay API failure (bad credentials, invalid amount, network error)
 * still fails this call and is reported as ok: false.
 */
export async function retryPayment(params: {
  amount: number;
  currency: string;
  receipt: string;
  notes: Record<string, string>;
}): Promise<RetryPaymentResult> {
  const client = getRazorpayClient();
  if (!client) {
    return { ok: false, reason: 'Razorpay is not configured (missing RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET)' };
  }

  const amountInPaise = toPaise(params.amount);
  const currency = params.currency || 'INR';

  let orderId: string;
  try {
    const order = await client.orders.create({
      amount: amountInPaise,
      currency,
      receipt: params.receipt,
      notes: params.notes,
    });
    orderId = order.id;
  } catch (error) {
    return { ok: false, reason: describeRazorpayError(error, 'creating the retry order') };
  }

  // Verify: fetch the order back and confirm Razorpay registered exactly
  // what we asked for.
  try {
    const verified = await client.orders.fetch(orderId);
    if (Number(verified.amount) !== amountInPaise || verified.currency !== currency) {
      return { ok: false, orderId, reason: 'Razorpay order verification failed: amount/currency mismatch' };
    }
    return { ok: true, orderId: verified.id, status: verified.status };
  } catch (error) {
    return { ok: false, orderId, reason: describeRazorpayError(error, 'verifying the retry order') };
  }
}

/**
 * SEND_PAYMENT_LINK action (optional second action).
 *
 * Creates a Razorpay TEST MODE payment link the customer can pay against,
 * then fetches it back to VERIFY it was created with the right amount.
 */
export async function sendPaymentLink(params: {
  amount: number;
  currency: string;
  description: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  referenceId: string;
  notes: Record<string, string>;
}): Promise<PaymentLinkResult> {
  const client = getRazorpayClient();
  if (!client) {
    return { ok: false, reason: 'Razorpay is not configured (missing RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET)' };
  }

  const amountInPaise = toPaise(params.amount);

  let linkId: string;
  try {
    const link = await client.paymentLink.create({
      amount: amountInPaise,
      currency: params.currency || 'INR',
      description: params.description,
      reference_id: params.referenceId,
      customer: {
        name: params.customerName,
        email: params.customerEmail,
        contact: params.customerPhone ?? '',
      },
      notify: { sms: false, email: true },
      notes: params.notes,
    });
    linkId = link.id;
  } catch (error) {
    return { ok: false, reason: describeRazorpayError(error, 'creating the payment link') };
  }

  try {
    const verified = await client.paymentLink.fetch(linkId);
    if (Number(verified.amount) !== amountInPaise) {
      return { ok: false, paymentLinkId: linkId, reason: 'Razorpay payment link verification failed: amount mismatch' };
    }
    return { ok: true, paymentLinkId: verified.id, shortUrl: verified.short_url, status: verified.status };
  } catch (error) {
    return { ok: false, paymentLinkId: linkId, reason: describeRazorpayError(error, 'verifying the payment link') };
  }
}
