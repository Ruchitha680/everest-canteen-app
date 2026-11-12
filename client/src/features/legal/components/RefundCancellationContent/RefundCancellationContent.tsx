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
        day. Once you place an order, it stays in the Placed state until the
        chef accepts it, at which point it moves to Preparing.
      </AppText>

      <AppText style={styles.sectionTitle}>Cancellation Policy</AppText>
      <AppText style={styles.body}>
        You can cancel an order yourself at any point while it is not accepted by the chef.
        Once the chef has accepted the order and preparation has
        started, it can no longer be cancelled from the app.
      </AppText>
      <AppText style={styles.body}>
        If you need to cancel an order that is already being prepared, please
        speak to the chef directly.
      </AppText>

      <AppText style={styles.sectionTitle}>Refund Policy</AppText>
      <AppText style={styles.body}>
        When an order is cancelled, the full amount paid for it is refunded to
        the original payment method. There are no partial refunds — the refund
        always equals the full order total.
      </AppText>
      <AppText style={styles.body}>
        Refunds are initiated immediately when the order is cancelled. Most
        refunds reach your account or bank within 5–10 working days, depending
        on your bank. If the refund has not started shortly after cancellation,
        it is retried automatically in the background.
      </AppText>
      <AppText style={styles.body}>
        The chef can also cancel an order on your behalf. In that case the
        refund is issued to you in exactly the same way.
      </AppText>

      <AppText style={styles.sectionTitle}>Contact Us</AppText>
      <AppText style={styles.body}>
        For questions concerning refunds or payment-related concerns, users can
        contact:
      </AppText>
      <Bullets items={['Email: everestadmin007@gmail.com']} />
      <AppText style={styles.body}>
        Users may also refer to the Contact & Support section for additional
        assistance.
      </AppText>
    </>
  );
}
