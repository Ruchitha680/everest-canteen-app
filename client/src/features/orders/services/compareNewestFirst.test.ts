import { compareNewestFirst } from './compareNewestFirst';

function order(
  orderId: string,
  createdAt: string,
): {
  createdAt: string;
  orderId: string;
} {
  return { orderId, createdAt };
}

describe('compareNewestFirst', () => {
  it('puts the newest order first', () => {
    const sorted = [
      order('ORD-1', '2026-08-23T12:32:00.000Z'),
      order('ORD-2', '2026-08-24T03:00:00.000Z'),
    ].sort(compareNewestFirst);

    expect(sorted.map((entry) => entry.orderId)).toEqual(['ORD-2', 'ORD-1']);
  });

  it('breaks ties on the order reference, newest first', () => {
    const timestamp = '2026-08-24T03:00:00.000Z';
    const sorted = [
      order('ORD-1111', timestamp),
      order('ORD-2222', timestamp),
      order('ORD-1112', timestamp),
    ].sort(compareNewestFirst);

    expect(sorted.map((entry) => entry.orderId)).toEqual([
      'ORD-2222',
      'ORD-1112',
      'ORD-1111',
    ]);
  });

  it('reports equality for the same order', () => {
    const timestamp = '2026-08-24T03:00:00.000Z';

    expect(
      compareNewestFirst(order('ORD-1', timestamp), order('ORD-1', timestamp)),
    ).toBe(0);
  });
});
