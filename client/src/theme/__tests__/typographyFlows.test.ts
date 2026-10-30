import { StyleSheet, type TextStyle } from 'react-native';

import { resolveAppTextStyle } from '../../components/AppText/AppText';
import { createStyles as createTooltipStyles } from '../../components/Tooltip/Tooltip.styles';
import { createStyles as createLoginFormStyles } from '../../features/auth/components/LoginScreen/LoginFormCard.styles';
import { createStyles as createCategoryFilterStyles } from '../../features/menu/components/CategoryFilterBar/CategoryFilterBar.styles';
import { createStyles as createMenuItemCardStyles } from '../../features/menu/components/MenuItemCard/MenuItemCard.styles';
import { createStyles as createViewCartButtonStyles } from '../../features/menu/components/MenuScreen/ViewCartButton.styles';
import { createStyles as createCartLineRowStyles } from '../../features/orders/components/CartLineRow/CartLineRow.styles';
import { createStyles as createCartOrderCardStyles } from '../../features/orders/components/CartOrderCard/CartOrderCard.styles';
import { createStyles as createCheckoutScreenStyles } from '../../features/orders/components/CheckoutScreen/CheckoutScreen.styles';
import { createStyles as createPlaceOrderButtonStyles } from '../../features/orders/components/PlaceOrderButton/PlaceOrderButton.styles';
import { getTheme } from '../theme';

const theme = getTheme('light');
const sizeValues = new Set<number>(Object.values(theme.typography.size));
const familyValues = new Set<string>(Object.values(theme.typography.family));

const flowStyles = [
  { flow: 'login', styles: createLoginFormStyles(theme, false) },
  { flow: 'login compact', styles: createLoginFormStyles(theme, true) },
  { flow: 'menu item', styles: createMenuItemCardStyles(theme) },
  { flow: 'category filter', styles: createCategoryFilterStyles(theme) },
  {
    flow: 'view cart',
    styles: createViewCartButtonStyles(theme, { compact: false }),
  },
  { flow: 'cart line', styles: createCartLineRowStyles(theme) },
  { flow: 'cart order', styles: createCartOrderCardStyles(theme) },
  { flow: 'checkout', styles: createCheckoutScreenStyles(theme) },
  { flow: 'place order', styles: createPlaceOrderButtonStyles(theme) },
  { flow: 'tooltip', styles: createTooltipStyles(theme) },
];

const textStyles = flowStyles.flatMap(({ flow, styles }) =>
  Object.entries(styles as Record<string, TextStyle>).flatMap(
    ([name, style]) => {
      const flattened = StyleSheet.flatten(style);
      return typeof flattened.fontSize === 'number'
        ? [{ flow, name, style: flattened }]
        : [];
    },
  ),
);

describe('key flow typography', () => {
  it('covers login, menu, cart, and checkout text styles', () => {
    expect(new Set(textStyles.map(({ flow }) => flow))).toEqual(
      new Set([
        'login',
        'login compact',
        'menu item',
        'category filter',
        'view cart',
        'cart line',
        'cart order',
        'checkout',
        'place order',
        'tooltip',
      ]),
    );
  });

  it.each(textStyles)(
    '$flow "$name" uses the shared size and family scales',
    ({ style }) => {
      expect(sizeValues).toContain(style.fontSize);

      if (style.fontFamily === undefined) {
        return;
      }

      expect(familyValues).toContain(style.fontFamily);
      const resolved = resolveAppTextStyle({
        variantStyle: style,
        lineHeightFor: theme.typography.lineHeightFor,
      });

      expect(resolved.lineHeight).toBe(
        theme.typography.lineHeightFor(style.fontSize as number),
      );
    },
  );
});
