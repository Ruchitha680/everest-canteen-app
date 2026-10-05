import { spacing } from '../../../../theme/spacing';

export const VIEW_CART_BAR_HEIGHT = 40;

export const VIEW_CART_BAR_GAP = spacing.md;

export function viewCartBarBottom(compact: boolean, bottomInset = 0) {
  return compact ? bottomInset + 45 : spacing.xxl - 12;
}

export function viewCartBarClearance(compact: boolean, bottomInset = 0) {
  return (
    viewCartBarBottom(compact, bottomInset) +
    VIEW_CART_BAR_HEIGHT +
    VIEW_CART_BAR_GAP
  );
}
