import Razorpay from 'razorpay';

/**
 * Single shared Razorpay client for the whole process, matching the same
 * lazy-singleton pattern as services/geminiClient.ts. Lazily constructed on
 * first use so the app can still boot without Razorpay credentials set —
 * Razorpay-dependent calls fail cleanly with a clear reason instead (see
 * razorpayService.ts), the same way Gemini-dependent calls fall back to
 * escalation when GEMINI_API_KEY is missing.
 *
 * TEST MODE ONLY: RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET are expected to be a
 * Razorpay *test* mode key pair. This module never hardcodes credentials
 * and never assumes live mode.
 */
let client: Razorpay | null | undefined;

export function getRazorpayClient(): Razorpay | null {
  if (client !== undefined) return client;

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  client = keyId && keySecret ? new Razorpay({ key_id: keyId, key_secret: keySecret }) : null;
  return client;
}

/** Test-only hook to reset the memoized client between test cases. */
export function __resetRazorpayClientForTests(): void {
  client = undefined;
}
