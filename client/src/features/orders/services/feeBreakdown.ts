export const FREE_FEE_DAYS = 71;
export const PROCESSING_FEE_RATE = 0.02;
export const SETTLEMENT_FEE_RATE = 0.002;
export const GST_RATE = 0.18;

export const FREE_PLAN_START = { year: 2026, month: 8, day: 30 } as const;

const DAY_MS = 86_400_000;

export interface FeeBreakdown {
  processingFee: number;
  processingGst: number;
  settlementFee: number;
  settlementGst: number;
  amountReceived: number;
}

/**
 * True while both fees are waived: settlement within FREE_FEE_DAYS (71). From
 * day 72 onward the real fees apply.
 */
export function isWithinFreeWindow(daysUntilSettlement: number): boolean {
  return daysUntilSettlement <= FREE_FEE_DAYS;
}

/**
 * Whole calendar days elapsed since the free-plan start (30 Aug 2026).
 * Today = 0, tomorrow = 1, day after = 2, ..., 9 Nov = 71, 10 Nov = 72.
 */
export function daysSinceFreePlanStart(now: Date): number {
  const start = Date.UTC(
    FREE_PLAN_START.year,
    FREE_PLAN_START.month - 1,
    FREE_PLAN_START.day,
  );
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - start) / DAY_MS);
}

/**
 * True while the free plan is active: from the plan start (30 Aug 2026)
 * through day 71 (9 Nov 2026). From day 72 (10 Nov 2026) the real fees apply.
 */
export function isFreeWindowActive(now: Date): boolean {
  return daysSinceFreePlanStart(now) <= FREE_FEE_DAYS;
}

/**
 * Computes the payment processing + on-demand settlement fees for a customer
 * payment. Both fees (and their GST) are waived while the settlement happens
 * within FREE_FEE_DAYS; from day 72 onward the real fees apply.
 */
export function computeFeeBreakdown(
  amount: number,
  daysUntilSettlement: number,
): FeeBreakdown {
  const feesFree = isWithinFreeWindow(daysUntilSettlement);

  const processingFee = feesFree ? 0 : amount * PROCESSING_FEE_RATE;
  const processingGst = processingFee * GST_RATE;

  const settlementFee = feesFree ? 0 : amount * SETTLEMENT_FEE_RATE;
  const settlementGst = settlementFee * GST_RATE;

  const amountReceived =
    amount - processingFee - processingGst - settlementFee - settlementGst;

  return {
    processingFee,
    processingGst,
    settlementFee,
    settlementGst,
    amountReceived,
  };
}
