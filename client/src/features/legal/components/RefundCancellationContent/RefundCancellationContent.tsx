import { useMemo } from 'react';

import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from '../LegalPage/LegalPage.styles';
import { Bullets } from '../Bullets/Bullets';

export function RefundCancellationContent() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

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
      <Bullets items={['Email: rameshsankhua7@gmail.com']} />
      <AppText style={styles.body}>
        Users may also refer to the Contact & Support section for additional
        assistance.
      </AppText>
    </>
  );
}
