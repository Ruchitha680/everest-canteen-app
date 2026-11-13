import { resolveOrderActions, resolveOrderStatusView } from './orderStatusView';
import strings from '../../../../constants/strings.json';

describe('resolveOrderStatusView', () => {
  it.each([
    ['Confirmed', strings.orders.confirmed, 'placed'],
    ['Accepted', strings.orders.accepted, 'preparing'],
    ['Done', strings.orders.done, 'delivered'],
    ['Cancelled', strings.orders.cancelled, 'cancelled'],
  ] as const)('maps %s to its shared label and tone', (status, label, tone) => {
    expect(resolveOrderStatusView(status)).toEqual({ label, tone });
  });

  it('uses the wording agreed for the customer and the kitchen', () => {
    expect(strings.orders.confirmed).toBe('Placed');
    expect(strings.orders.accepted).toBe('Preparing');
    expect(strings.orders.done).toBe('Delivered');
    expect(strings.orders.cancelled).toBe('Cancelled');
  });
});

describe('resolveOrderActions', () => {
  const base = { hasMarkDoneHandler: true };

  describe('feature flag off', () => {
    it('keeps the legacy single action on a Confirmed order', () => {
      expect(
        resolveOrderActions({
          status: 'Confirmed',
          refundFeatureEnabled: false,
          ...base,
        }),
      ).toEqual({ showMarkDone: true, showAccept: false, showCancel: false });
    });

    it('still allows completing an Accepted order', () => {
      expect(
        resolveOrderActions({
          status: 'Accepted',
          refundFeatureEnabled: false,
          ...base,
        }),
      ).toEqual({ showMarkDone: true, showAccept: false, showCancel: false });
    });
  });

  describe('feature flag on', () => {
    it('offers Accept and Cancel instead of Mark as Delivered on Confirmed', () => {
      expect(
        resolveOrderActions({
          status: 'Confirmed',
          refundFeatureEnabled: true,
          ...base,
        }),
      ).toEqual({ showMarkDone: false, showAccept: true, showCancel: true });
    });

    it('offers only Mark as Delivered on Accepted', () => {
      expect(
        resolveOrderActions({
          status: 'Accepted',
          refundFeatureEnabled: true,
          ...base,
        }),
      ).toEqual({ showMarkDone: true, showAccept: false, showCancel: false });
    });
  });

  it.each(['Done', 'Cancelled'] as const)(
    'offers no actions on the terminal status %s even with the flag on',
    (status) => {
      expect(
        resolveOrderActions({
          status,
          refundFeatureEnabled: true,
          ...base,
        }),
      ).toEqual({ showMarkDone: false, showAccept: false, showCancel: false });
    },
  );

  it('never offers Accept or Cancel without a mark-done handler wired', () => {
    expect(
      resolveOrderActions({
        status: 'Confirmed',
        refundFeatureEnabled: true,
        hasMarkDoneHandler: false,
      }),
    ).toEqual({ showMarkDone: false, showAccept: true, showCancel: true });
  });
});
