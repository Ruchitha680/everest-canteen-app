import { useMemo } from 'react';
import { View } from 'react-native';

import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from '../LegalPage/LegalPage.styles';

export function RefundCancellationContent() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const bullets = (items: string[]) =>
    items.map((item, i) => (
      <View key={i} style={styles.bulletRow}>
        <AppText style={styles.bullet}>{'\u2022'}</AppText>
        <AppText style={styles.bulletText}>{item}</AppText>
      </View>
    ));

  return (
    <>
      <AppText style={styles.sectionTitle}>Order Process</AppText>
      <AppText style={styles.body}>
        Orders can only be placed when the chef has enabled the menu for the
        day. Once you place an order, the chef accepts it and begins preparation
        immediately.
      </AppText>

      <AppText style={styles.sectionTitle}>Cancellation Policy</AppText>
      <AppText style={styles.body}>
        Users cannot cancel an order after it has been placed.
      </AppText>
      <AppText style={styles.body}>
        This is because confirmed orders are accepted by the chef and
        preparation begins immediately.
      </AppText>

      <AppText style={styles.sectionTitle}>Refund Policy</AppText>
      <AppText style={styles.body}>
        Payments for confirmed orders are non-refundable.
      </AppText>
      <AppText style={styles.body}>
        Once an order has been successfully placed and confirmed, the
        transaction is considered final.
      </AppText>

      <AppText style={styles.sectionTitle}>Contact Us</AppText>
      <AppText style={styles.body}>
        For questions concerning refunds or payment-related concerns, users can
        contact:
      </AppText>
      {bullets([
        'Email: rameshsankhua7@gmail.com',
      ])}
      <AppText style={styles.body}>
        Users may also refer to the Contact & Support section for additional
        assistance.
      </AppText>
    </>
  );
}
