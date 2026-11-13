import { spacing } from '../../../../theme/spacing';

export const VIEW_CART_BAR_HEIGHT = spacing.xxl + spacing.sm;

export const VIEW_CART_BAR_GAP = spacing.md;

export const VIEW_CART_BAR_WIDE_LIFT = spacing.xxl;

export const VIEW_CART_BAR_MOBILE_DROP = spacing.sm;

export const VIEW_CART_BAR_COMPACT_OFFSET = 29;

const VIEW_CART_BAR_WIDE_OFFSET = spacing.xl + spacing.xs;

export function viewCartBarBottom(compact: boolean, bottomInset = 0) {
  return compact
    ? bottomInset + VIEW_CART_BAR_COMPACT_OFFSET - VIEW_CART_BAR_MOBILE_DROP
    : spacing.xxl - VIEW_CART_BAR_WIDE_OFFSET + VIEW_CART_BAR_WIDE_LIFT;
}

export function viewCartBarClearance(compact: boolean, bottomInset = 0) {
  return (
    viewCartBarBottom(compact, bottomInset) +
    VIEW_CART_BAR_HEIGHT +
    VIEW_CART_BAR_GAP
  );
}
