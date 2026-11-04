import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { CartTotals } from '../../types';
import { createStyles } from './CartSalesFooter.styles';

interface CartSalesFooterProps {
  totals: CartTotals;
  isCompact: boolean;
}

export function CartSalesFooter({ totals, isCompact }: CartSalesFooterProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, isCompact, { scale: responsive.scale }),
    [theme, isCompact, responsive.width],
  );

  return totals.totalItems > 0 ? (
    <View style={styles.feeDisclaimer} testID="orders-fee-disclaimer">
      <MaterialIcons
        name="info-outline"
        size={14}
        color={theme.colors.warningText}
        style={styles.feeDisclaimerIcon}
        testID="orders-fee-disclaimer-icon"
      />
      <Text style={styles.feeDisclaimerText} numberOfLines={2}>
        {strings.orders.feeDisclaimer}
      </Text>
    </View>
  ) : null;
}
