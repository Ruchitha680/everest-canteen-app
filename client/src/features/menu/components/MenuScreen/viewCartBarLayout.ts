import { spacing } from '../../../../theme/spacing';

/**
 * The floating View Cart bar is absolutely positioned, so the scrollable list
 * has to reserve room for it or the last menu item ends up underneath. Both the
 * bar itself and the list's bottom padding read from here so the two cannot
 * drift apart.
 */

/** Height of the bar, derived from its own vertical padding and label. */
export const VIEW_CART_BAR_HEIGHT = 40;

/** Gap between the bottom of the list content and the top of the bar. */
export const VIEW_CART_BAR_GAP = spacing.md;

export function viewCartBarBottom(compact: boolean, bottomInset = 0) {
  return compact ? bottomInset + 45 : spacing.xxl - 12;
}

/** Total space the list must leave below its last item. */
export function viewCartBarClearance(compact: boolean, bottomInset = 0) {
  return (
    viewCartBarBottom(compact, bottomInset) +
    VIEW_CART_BAR_HEIGHT +
    VIEW_CART_BAR_GAP
  );
}
