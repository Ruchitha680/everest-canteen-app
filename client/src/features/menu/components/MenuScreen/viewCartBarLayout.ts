import { spacing } from '../../../../theme/spacing';

export const VIEW_CART_BAR_HEIGHT = 40;

export const VIEW_CART_BAR_GAP = spacing.md;

export const VIEW_CART_BAR_WIDE_LIFT = 32;

export const VIEW_CART_BAR_MOBILE_DROP = 8;

export function viewCartBarBottom(compact: boolean, bottomInset = 0) {
  return compact
    ? bottomInset + 29 - VIEW_CART_BAR_MOBILE_DROP
    : spacing.xxl - 28 + VIEW_CART_BAR_WIDE_LIFT;
}

export function viewCartBarClearance(compact: boolean, bottomInset = 0) {
  return (
    viewCartBarBottom(compact, bottomInset) +
    VIEW_CART_BAR_HEIGHT +
    VIEW_CART_BAR_GAP
  );
}
