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

  return (
    <>
      <View style={styles.totalBand}>
        <Text style={styles.totalLabel} testID="orders-total-count">
          {`${strings.orders.totalLabel} · ${totals.countLabel}`}
        </Text>

        <Text style={styles.totalValue} testID="orders-grand-total">
          {totals.formattedTotal}
        </Text>
      </View>

      {totals.totalItems > 0 && (
        <View style={styles.feeDisclaimer} testID="orders-fee-disclaimer">
          <MaterialIcons
            name="info-outline"
            size={16}
            color={theme.colors.orangeValue}
            testID="orders-fee-disclaimer-icon"
          />
          <Text style={styles.feeDisclaimerText}>
            {strings.orders.feeDisclaimer}
          </Text>
        </View>
      )}
    </>
  );
}
