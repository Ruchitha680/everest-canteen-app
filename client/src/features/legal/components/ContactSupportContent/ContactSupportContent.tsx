import { useMemo } from 'react';
import { View } from 'react-native';

import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from '../LegalPage/LegalPage.styles';

export function ContactSupportContent() {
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
      <AppText style={styles.sectionTitle}>We're Here to Help</AppText>
      <AppText style={styles.body}>
        The Everest Canteen support team welcomes questions, concerns and
        suggestions related to the application and its services.
      </AppText>

      <AppText style={styles.sectionTitle}>Email Assistance</AppText>
      <AppText style={styles.body}>
        For the following types of queries, contact:
        rameshsankhua7@gmail.com
      </AppText>
      {bullets([
        'General questions',
        'Order-related problems',
        'Refund-related requests',
      ])}

      <AppText style={styles.sectionTitle}>Telephone Support</AppText>
      <AppText style={styles.body}>Phone: 9590905719</AppText>

      <AppText style={styles.sectionTitle}>Business Address</AppText>
      <AppText style={styles.body}>
        No. 3265, 11th Main Road, 8th Cross, HAL 2nd Stage, Indiranagar,
        Bengaluru, Karnataka 560008.
      </AppText>

      <AppText style={styles.sectionTitle}>Expected Response Time</AppText>
      <AppText style={styles.body}>
        Support requests are generally addressed within 2 business days.
      </AppText>
      <AppText style={styles.body}>
        For urgent issues concerning an active food order, users should contact
        the canteen staff directly.
      </AppText>

      <AppText style={styles.sectionTitle}>Common Issues</AppText>

      <AppText style={styles.subLabel}>Order Not Received</AppText>
      <AppText style={styles.body}>
        First, check the current order status within the application. If the
        order status does not resolve the issue, contact support and provide the
        relevant order information.
      </AppText>

      <AppText style={styles.subLabel}>Payment Problems</AppText>
      <AppText style={styles.body}>
        For failed, duplicated, or otherwise incorrect payment transactions,
        contact support through email and include the applicable transaction
        details.
      </AppText>

      <AppText style={styles.subLabel}>
        Login or Registration Problems
      </AppText>
      <AppText style={styles.body}>
        If you are unable to access your account or complete registration,
        contact the support team through the provided email address.
      </AppText>
    </>
  );
}
