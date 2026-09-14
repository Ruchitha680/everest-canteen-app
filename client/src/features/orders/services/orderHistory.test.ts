import {
  doneOrderWithinRetention,
  ORDER_RETENTION_HOURS,
} from './orderHistory';

describe('orderHistory.doneOrderWithinRetention', () => {
  const now = new Date('2026-09-14T06:00:00.000Z');

  it('keeps Done orders younger than the retention window visible', () => {
    expect(ORDER_RETENTION_HOURS).toBe(72);
    expect(
      doneOrderWithinRetention(
        {
          status: 'Done',
          completedAt: '2026-09-13T06:00:00.000Z',
        },
        now,
      ),
    ).toBe(true);
  });

  it('hides Done orders older than the retention window', () => {
    expect(
      doneOrderWithinRetention(
        {
          status: 'Done',
          completedAt: '2026-09-10T06:00:00.000Z',
        },
        now,
      ),
    ).toBe(false);
  });

  it('keeps non-Done orders unaffected', () => {
    expect(doneOrderWithinRetention({ status: 'Confirmed' }, now)).toBe(true);
  });

  it('keeps orders without a readable completedAt so they are never wrongly hidden', () => {
    expect(doneOrderWithinRetention({ status: 'Done' }, now)).toBe(true);
    expect(
      doneOrderWithinRetention({ status: 'Done', completedAt: 'nope' }, now),
    ).toBe(true);
  });
});
