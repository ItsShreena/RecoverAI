import { ApiError } from '../utils/ApiError.js';
import { prisma } from './db.js';

/**
 * Resolves a merchant id for dashboard-style endpoints.
 *
 * - If `merchantId` is provided, it must reference a real merchant, or
 *   this throws a 404 ApiError (invalid merchant).
 * - If omitted, falls back to the earliest-created merchant — this API
 *   has no auth/session concept yet, so there's no other way to pick
 *   "the" merchant. Deliberately does NOT hardcode a demo email; that
 *   would leak seed-script knowledge into application code.
 * - If the database has no merchants at all, throws a 404 ApiError
 *   (empty database) rather than returning misleading zeroed data.
 */
export async function resolveMerchantId(merchantIdParam?: string): Promise<string> {
  if (merchantIdParam) {
    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantIdParam },
      select: { id: true },
    });
    if (!merchant) {
      throw ApiError.notFound(`No merchant found with id "${merchantIdParam}"`, 'MERCHANT_NOT_FOUND');
    }
    return merchant.id;
  }

  const first = await prisma.merchant.findFirst({
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });
  if (!first) {
    throw ApiError.notFound('No merchant data available yet — the database appears to be empty', 'NO_MERCHANT_DATA');
  }
  return first.id;
}
