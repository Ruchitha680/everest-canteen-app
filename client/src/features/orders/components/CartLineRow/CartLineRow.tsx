import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { FoodImage } from '../../../menu/components/FoodImage/FoodImage';
import { QuantityStepper } from '../../../../components/QuantityStepper/QuantityStepper';
import { useCart } from '../../../cart/context/CartContext';
import { DEFAULT_MAX_QUANTITY } from '../../../menu/data/menuData';
import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { CartLine } from '../../types';
import { createStyles, MAX_TOOLTIP_WIDTH } from './CartLineRow.styles';

interface CartLineRowProps {
  item: CartLine;
  showDivider: boolean;
}

export function CartLineRow({ item, showDivider }: CartLineRowProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }),
    [theme, responsive.width],
  );
  const cart = useCart();

  return (
    <View
      testID={`order-line-${item.id}`}
      style={[
        styles.lineRow,
        showDivider && styles.lineDivider,
        item.isUnavailable && styles.lineUnavailable,
      ]}
    >
      <View style={styles.imageBox}>
        <FoodImage uri={item.imageUrl} label={item.name} />
      </View>

      <View style={styles.lineInfo}>
        <View style={styles.nameRow}>
          <Text
            numberOfLines={2}
            style={[
              styles.name,
              item.isUnavailable && styles.nameStrikethrough,
            ]}
          >
            {item.name}
          </Text>

          {item.isUnavailable ? (
            <View style={styles.unavailableBadge}>
              <Text style={styles.unavailableBadgeText}>
                {strings.realtimeSync.unavailableBadge}
              </Text>
            </View>
          ) : null}

          {item.maxQuantity ? <View style={styles.nameGutter} /> : null}
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.price}>{`₹${item.price}`}</Text>

          <View style={styles.metaControls}>
            <View style={styles.metaStepper}>
              <QuantityStepper
                quantity={item.qty}
                onIncrement={() =>
                  cart.increment(
                    item.id,
                    item.minQuantity ?? undefined,
                    item.maxQuantity ?? DEFAULT_MAX_QUANTITY,
                  )
                }
                onDecrement={() =>
                  cart.decrement(item.id, item.minQuantity ?? undefined)
                }
                min={item.minQuantity ?? undefined}
                allowEmpty
                minTooltip={
                  item.minQuantity
                    ? strings.menu.minQuantityTooltip.replace(
                        '{minQty}',
                        String(item.minQuantity),
                      )
                    : undefined
                }
                max={item.maxQuantity ?? DEFAULT_MAX_QUANTITY}
                maxTooltip={
                  item.maxQuantity
                    ? strings.menu.maxQuantityTooltip.replace(
                        '{maxQty}',
                        String(item.maxQuantity),
                      )
                    : undefined
                }
                tooltipMaxWidth={MAX_TOOLTIP_WIDTH}
                testID={`cart-stepper-${item.id}`}
                disabled={item.isUnavailable}
              />
            </View>

            <Pressable
              testID={`cart-remove-${item.id}`}
              onPress={() => cart.remove(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`${strings.orders.removeItem} ${item.name}`}
              style={styles.removeButton}
              hitSlop={8}
            >
              <MaterialIcons
                name="close"
                size={16}
                color={theme.colors.muted}
              />
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}
