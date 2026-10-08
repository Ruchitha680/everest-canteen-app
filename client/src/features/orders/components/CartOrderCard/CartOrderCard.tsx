import { useMemo, useState } from 'react';

import { Pressable, Text, View } from 'react-native';

import Animated, { FadeIn, FadeOut, FadeOutUp } from 'react-native-reanimated';

import { MaterialIcons } from '@expo/vector-icons';

import { InlineWarning } from '../../../../components/InlineWarning/InlineWarning';

import { Tooltip } from '../../../../components/Tooltip/Tooltip';

import strings from '../../../../constants/strings.json';

import { motion } from '../../../../theme/motion';

import { useResponsive } from '../../../../utils/responsive';

import { useCart } from '../../../cart/context/CartContext';

import type { ServiceStatus } from '../../../menu/types';

import type { CartLine, CartTotals } from '../../types';

import { useTheme } from '../../../../theme/ThemeProvider';

import { CartLineRow } from '../CartLineRow/CartLineRow';

import { CartSalesFooter } from '../CartSalesFooter/CartSalesFooter';

import { CustomizeOrderDialog } from '../CustomizeOrderDialog/CustomizeOrderDialog';

import { PlaceOrderButton } from '../PlaceOrderButton/PlaceOrderButton';

import { createStyles } from './CartOrderCard.styles';

interface CartOrderCardProps {
  lines: CartLine[];
  totals: CartTotals;
  isCompact: boolean;
  canPlaceOrder: boolean;
  canteenStatus: ServiceStatus;
  placing: boolean;
  onPlaceOrder: () => void;
}

export function CartOrderCard({
  lines,
  totals,
  isCompact,
  canPlaceOrder,
  canteenStatus,
  placing,
  onPlaceOrder,
}: CartOrderCardProps) {
  const theme = useTheme();

  const responsive = useResponsive();

  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }),
    [theme, responsive.scale],
  );

  const warningLines = useMemo(
    () => lines.filter((line) => line.isBelowMinimum),
    [lines],
  );

  const cart = useCart();

  const [customizeOpen, setCustomizeOpen] = useState(false);

  const disabled =
    totals.totalItems === 0 ||
    placing ||
    !canPlaceOrder ||
    canteenStatus === 'paused';

  return (
    <View style={styles.card}>
      {lines.map((line) => (
        <Animated.View key={line.id} style={styles.rowFrame}>
          <Animated.View
            entering={FadeIn.duration(motion.transition.crossFade.enter)}
            exiting={FadeOutUp.duration(motion.duration.short2)}
          >
            <CartLineRow item={line} />
          </Animated.View>
        </Animated.View>
      ))}

      {warningLines.map((line) => (
        <Animated.View key={`warn-${line.id}`} style={styles.warningRow}>
          <Animated.View
            entering={FadeIn.duration(motion.duration.short4)}
            exiting={FadeOut.duration(motion.transition.crossFade.exit)}
          >
            <InlineWarning
              message={strings.realtimeSync.minQuantityWarning
                .replace('{itemName}', line.name)
                .replace('{minQty}', String(line.requiredMinimum))}
              testID={`warning-${line.id}`}
            />
          </Animated.View>
        </Animated.View>
      ))}

      {cart.cookingRequest ? (
        <View testID="cart-cooking-request" style={styles.requestBlock}>
          <Text style={styles.requestLabel}>
            {strings.orders.cookingRequestLabel}
          </Text>

          <Text style={styles.requestText}>{cart.cookingRequest}</Text>

          <Tooltip
            content={strings.orders.editCookingRequestTooltip}
            testID="cart-edit-cooking-request-tooltip"
          >
            <Pressable
              testID="cart-edit-cooking-request"
              onPress={() => setCustomizeOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={
                strings.orders.editCookingRequestAccessibilityLabel
              }
              hitSlop={10}
            >
              <MaterialIcons
                name="edit"
                size={16}
                color={theme.colors.accent}
              />
            </Pressable>
          </Tooltip>
        </View>
      ) : (
        <Pressable
          testID="cart-customize"
          onPress={() => setCustomizeOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={strings.orders.customizeOrderAccessibilityLabel}
          style={styles.customizeButton}
          hitSlop={8}
        >
          <MaterialIcons name="notes" size={14} color={theme.colors.accent} />

          <Text style={styles.customizeLabel}>
            {strings.orders.customizeOrder}
          </Text>
        </Pressable>
      )}

      <CartSalesFooter totals={totals} isCompact={isCompact} />

      <PlaceOrderButton
        label={strings.orders.placeOrder}
        amount={totals.formattedTotal}
        disabled={disabled}
        onPress={onPlaceOrder}
      />

      {customizeOpen ? (
        <CustomizeOrderDialog
          visible
          initialValue={cart.cookingRequest}
          onSave={(text) => {
            cart.setCookingRequest(text);
            setCustomizeOpen(false);
          }}
          onCancel={() => setCustomizeOpen(false)}
        />
      ) : null}
    </View>
  );
}
