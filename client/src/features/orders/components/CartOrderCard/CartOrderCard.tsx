import { View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from 'react-native-reanimated';

import { InlineWarning } from '../../../../components/InlineWarning/InlineWarning';
import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useResponsive } from '../../../../utils/responsive';
import type { ServiceStatus } from '../../../menu/types';
import type { CartLine, CartTotals } from '../../types';
import { useTheme } from '../../../../theme/ThemeProvider';
import { CartLineRow } from '../CartLineRow/CartLineRow';
import { CartSalesFooter } from '../CartSalesFooter/CartSalesFooter';
import { PlaceOrderButton } from '../PlaceOrderButton/PlaceOrderButton';
import { createStyles } from './CartOrderCard.styles';

interface CartOrderCardProps {
  lines: CartLine[];
  totals: CartTotals;
  canPlaceOrder: boolean;
  canteenStatus: ServiceStatus;
  placing: boolean;
  isCompact: boolean;
  onPlaceOrder: () => void;
}

export function CartOrderCard({
  lines,
  totals,
  canPlaceOrder,
  canteenStatus,
  placing,
  isCompact,
  onPlaceOrder,
}: CartOrderCardProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = createStyles(theme, { scale: responsive.scale });

  const disabled =
    totals.totalItems === 0 ||
    placing ||
    !canPlaceOrder ||
    canteenStatus === 'paused';

  return (
    <View style={styles.card}>
      {/* `layout` lets surviving lines slide into the gap a removed line left,
          rather than jumping. `exiting` is what fades the line itself out, and
          `entering` fades a newly added line in so it does not pop in abruptly. */}
      {lines.map((line, index) => (
        <Animated.View
          key={line.id}
          entering={FadeIn.duration(motion.transition.crossFade.enter)}
          exiting={FadeOut.duration(motion.transition.crossFade.exit)}
          layout={LinearTransition.duration(motion.duration.medium1)}
        >
          <CartLineRow item={line} showDivider={index < lines.length - 1} />
        </Animated.View>
      ))}

      {lines
        .filter((line) => line.isBelowMinimum)
        .map((line) => (
          <Animated.View
            key={`warn-${line.id}`}
            entering={FadeIn.duration(motion.duration.short4)}
            exiting={FadeOut.duration(motion.transition.crossFade.exit)}
            layout={LinearTransition.duration(motion.duration.medium1)}
            style={styles.warningRow}
          >
            <InlineWarning
              message={strings.realtimeSync.minQuantityWarning
                .replace('{itemName}', line.name)
                .replace('{minQty}', String(line.requiredMinimum))}
              testID={`warning-${line.id}`}
            />
          </Animated.View>
        ))}

      <CartSalesFooter totals={totals} isCompact={isCompact} />

      <PlaceOrderButton
        label={strings.orders.placeOrder}
        amount={totals.formattedTotal}
        disabled={disabled}
        onPress={onPlaceOrder}
      />
    </View>
  );
}
