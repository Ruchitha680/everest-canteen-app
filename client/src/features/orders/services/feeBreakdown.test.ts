import {
  computeFeeBreakdown,
  daysSinceFreePlanStart,
  FREE_FEE_DAYS,
  isFreeWindowActive,
  isWithinFreeWindow,
} from './feeBreakdown';

describe('daysSinceFreePlanStart', () => {
  it('counts from the free-plan start: today=0, tomorrow=1, day after=2', () => {
    expect(daysSinceFreePlanStart(new Date(2026, 7, 30, 12))).toBe(0);
    expect(daysSinceFreePlanStart(new Date(2026, 7, 31, 12))).toBe(1);
    expect(daysSinceFreePlanStart(new Date(2026, 8, 1, 12))).toBe(2);
  });

  it('reaches day 71 on 9 Nov 2026 and day 72 on 10 Nov 2026', () => {
    expect(daysSinceFreePlanStart(new Date(2026, 10, 9, 12))).toBe(71);
    expect(daysSinceFreePlanStart(new Date(2026, 10, 10, 12))).toBe(72);
  });
});

describe('isFreeWindowActive', () => {
  it('is free through the last free day (9 Nov 2026)', () => {
    expect(isFreeWindowActive(new Date(2026, 7, 30, 12))).toBe(true);
    expect(isFreeWindowActive(new Date(2026, 10, 9, 12))).toBe(true);
  });

  it('charges fees from day 72 (10 Nov 2026)', () => {
    expect(isFreeWindowActive(new Date(2026, 10, 10, 12))).toBe(false);
  });
});

describe('isWithinFreeWindow', () => {
  it('returns true for today and the last free day (71)', () => {
    expect(isWithinFreeWindow(0)).toBe(true);
    expect(isWithinFreeWindow(FREE_FEE_DAYS)).toBe(true);
  });

  it('returns false from day 72 onward', () => {
    expect(isWithinFreeWindow(FREE_FEE_DAYS + 1)).toBe(false);
  });
});

describe('computeFeeBreakdown', () => {
  it('waives both fees during the free window (up to 71 days)', () => {
    const breakdown = computeFeeBreakdown(100, FREE_FEE_DAYS);

    expect(breakdown).toEqual({
      processingFee: 0,
      processingGst: 0,
      settlementFee: 0,
      settlementGst: 0,
      amountReceived: 100,
    });
  });

  it('matches the ₹100 example once fees apply (72 days)', () => {
    const breakdown = computeFeeBreakdown(100, FREE_FEE_DAYS + 1);

    expect(breakdown.processingFee).toBeCloseTo(2, 7);
    expect(breakdown.processingGst).toBeCloseTo(0.36, 7);
    expect(breakdown.settlementFee).toBeCloseTo(0.2, 7);
    expect(breakdown.settlementGst).toBeCloseTo(0.036, 7);
    expect(breakdown.amountReceived.toFixed(2)).toBe('97.40');
  });

  it('bundles fee + GST per row for display', () => {
    const breakdown = computeFeeBreakdown(100, FREE_FEE_DAYS + 1);

    expect((breakdown.processingFee + breakdown.processingGst).toFixed(2)).toBe(
      '2.36',
    );
    expect((breakdown.settlementFee + breakdown.settlementGst).toFixed(2)).toBe(
      '0.24',
    );
  });

  it('charges no fees on an empty cart', () => {
    const breakdown = computeFeeBreakdown(0, FREE_FEE_DAYS + 1);

    expect(breakdown).toEqual({
      processingFee: 0,
      processingGst: 0,
      settlementFee: 0,
      settlementGst: 0,
      amountReceived: 0,
    });
  });

  it('applies fees past the boundary day 72', () => {
    const inside = computeFeeBreakdown(100, FREE_FEE_DAYS);
    const outside = computeFeeBreakdown(100, FREE_FEE_DAYS + 1);

    expect(inside.amountReceived).toBe(100);
    expect(outside.amountReceived).toBeLessThan(inside.amountReceived);
  });
});
