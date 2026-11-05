import {
  VIEW_CART_BAR_COMPACT_OFFSET,
  VIEW_CART_BAR_GAP,
  VIEW_CART_BAR_HEIGHT,
  VIEW_CART_BAR_MOBILE_DROP,
  viewCartBarBottom,
  viewCartBarClearance,
} from './viewCartBarLayout';

describe('viewCartBarLayout', () => {
  it('lifts the bar above the safe area on compact layouts', () => {
    expect(viewCartBarBottom(true, 34)).toBe(
      34 + VIEW_CART_BAR_COMPACT_OFFSET - VIEW_CART_BAR_MOBILE_DROP,
    );
  });

  it('uses the same bar offset without a safe area inset', () => {
    expect(viewCartBarBottom(true, 0)).toBe(
      VIEW_CART_BAR_COMPACT_OFFSET - VIEW_CART_BAR_MOBILE_DROP,
    );
  });

  it('sits lower on compact layouts and higher on wide layouts', () => {
    expect(viewCartBarBottom(false, 34)).toBe(viewCartBarBottom(false, 0));
    expect(viewCartBarBottom(false, 0)).toBeGreaterThan(
      viewCartBarBottom(true, 0),
    );
  });

  it('reserves the bar height plus a gap below the last item', () => {
    expect(viewCartBarClearance(false, 0)).toBe(
      viewCartBarBottom(false, 0) + VIEW_CART_BAR_HEIGHT + VIEW_CART_BAR_GAP,
    );
  });

  it('reserves more room on compact layouts, matching the bar', () => {
    expect(viewCartBarClearance(true, 34)).toBeGreaterThan(
      viewCartBarClearance(false, 0),
    );
  });

  it('keeps a gap between the last item and the bar', () => {
    expect(VIEW_CART_BAR_GAP).toBeGreaterThan(0);
    expect(VIEW_CART_BAR_HEIGHT).toBeGreaterThan(0);
  });
});
