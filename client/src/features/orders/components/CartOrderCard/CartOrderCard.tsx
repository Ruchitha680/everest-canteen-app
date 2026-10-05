import { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, FadeOutUp } from 'react-native-reanimated';

import { InlineWarning } from '../../../../components/InlineWarning/InlineWarning';
import strings from '../../../../constants/strings.json';
import { motion } from '../../../../theme/motion';
import { useResponsive } from '../../../../utils/responsive';
import type { CartLine, CartTotals } from '../../types';
import { useTheme } from '../../../../theme/ThemeProvider';
import { CartLineRow } from '../CartLineRow/CartLineRow';
import { CartSalesFooter } from '../CartSalesFooter/CartSalesFooter';
import { createStyles } from './CartOrderCard.styles';

interface CartOrderCardProps {
  lines: CartLine[];
  totals: CartTotals;
  isCompact: boolean;
}

export function CartOrderCard({
  lines,
  totals,
  isCompact,
}: CartOrderCardProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, { scale: responsive.scale }),
    [theme, responsive.width],
  );

  const warningLines = useMemo(
    () => lines.filter((line) => line.isBelowMinimum),
    [lines],
  );

  return (
    <View style={styles.card}>
      {lines.map((line, index) => (
        <Animated.View key={line.id} style={styles.rowFrame}>
          <Animated.View
            entering={FadeIn.duration(motion.transition.crossFade.enter)}
            exiting={FadeOutUp.duration(motion.duration.short2)}
          >
            <CartLineRow item={line} showDivider={index < lines.length - 1} />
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

      <CartSalesFooter totals={totals} isCompact={isCompact} />
    </View>
  );
}
