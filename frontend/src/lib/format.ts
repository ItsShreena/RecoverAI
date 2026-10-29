/**
 * Financial formatting helpers.
 *
 * These are presentation-only utilities (no business logic): given a
 * number, they return a display string using Indian numbering
 * conventions (lakh/crore grouping), which is what Razorpay merchants
 * expect. Example: 342500 -> "₹3,42,500".
 */

export interface CurrencyFormatOptions {
  /** Currency code understood by Intl.NumberFormat. Defaults to INR. */
  currency?: string;
  /** Max decimal places shown. Defaults to 0 (whole rupees). */
  maximumFractionDigits?: number;
  /** Min decimal places shown. Defaults to 0. */
  minimumFractionDigits?: number;
  /** Use compact notation, e.g. ₹3.4L instead of ₹3,42,500. */
  compact?: boolean;
}

/**
 * Formats a number as Indian-grouped currency.
 * formatCurrency(342500) -> "₹3,42,500"
 * formatCurrency(342500, { compact: true }) -> "₹3.4L"
 */
export function formatCurrency(amount: number, options: CurrencyFormatOptions = {}): string {
  const {
    currency = 'INR',
    maximumFractionDigits = 0,
    minimumFractionDigits = 0,
    compact = false,
  } = options;

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits,
    minimumFractionDigits,
    notation: compact ? 'compact' : 'standard',
  }).format(amount);
}

export interface PercentFormatOptions {
  maximumFractionDigits?: number;
  minimumFractionDigits?: number;
  /**
   * Set to false if `value` is already a 0-1 fraction (e.g. 0.647).
   * Defaults to true, meaning `value` is a plain percentage number (e.g. 64.7).
   */
  isPercentageNumber?: boolean;
}

/**
 * Formats a number as an Indian-locale percentage.
 * formatPercent(64.7) -> "64.7%"
 * formatPercent(0.647, { isPercentageNumber: false }) -> "64.7%"
 */
export function formatPercent(value: number, options: PercentFormatOptions = {}): string {
  const {
    maximumFractionDigits = 1,
    minimumFractionDigits = 0,
    isPercentageNumber = true,
  } = options;

  const fraction = isPercentageNumber ? value / 100 : value;

  return new Intl.NumberFormat('en-IN', {
    style: 'percent',
    maximumFractionDigits,
    minimumFractionDigits,
  }).format(fraction);
}

/**
 * Formats an ISO timestamp as a short relative time ("18 min ago",
 * "3 hr ago", "5d ago"). Falls back to a plain date for anything
 * older than a week.
 */
export function formatRelativeTime(isoTimestamp: string): string {
  const then = new Date(isoTimestamp).getTime();
  const diffMs = Date.now() - then;
  const diffMinutes = Math.round(diffMs / 60_000);

  if (diffMinutes < 1) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes} min ago`;

  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;

  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(new Date(isoTimestamp));
}
