import { useMemo } from 'react';
import { View } from 'react-native';

import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from '../LegalPage/LegalPage.styles';

export function PrivacyPolicyContent() {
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
      <AppText style={styles.sectionTitle}>About This Policy</AppText>
      <AppText style={styles.body}>
        At Everest Canteen, we value the privacy of our users. This policy
        describes the information collected through the canteen ordering
        application, how that information is used, and the measures taken to
        protect it.
      </AppText>

      <AppText style={styles.sectionTitle}>Information Collected</AppText>
      <AppText style={styles.body}>
        To operate and improve the application, we may collect the following
        categories of information:
      </AppText>
      {bullets([
        'User Account Details: Email address, username, and phone number submitted during account registration.',
        'Order Details: Food items ordered, order amount, and previous order information.',
        'Payment References: Razorpay transaction IDs and order-related payment references.',
        'Device Information: Push notification tokens where notifications are enabled.',
        'Support and Ticket Information: When you submit a support ticket, we may collect the information contained in the ticket, including descriptions, contact information, and other details you voluntarily provide.',
      ])}
      <AppText style={styles.body}>
        Everest Canteen does not store credit card numbers, debit card numbers,
        or other card information on its servers.
      </AppText>

      <AppText style={styles.sectionTitle}>Purpose of Data Usage</AppText>
      <AppText style={styles.body}>
        The information collected is used for operational purposes, including:
      </AppText>
      {bullets([
        'Completing and managing food orders.',
        'Supporting canteen operations such as order preparation and menu availability.',
      ])}

      <AppText style={styles.sectionTitle}>Payment Services</AppText>
      <AppText style={styles.body}>
        Payments made through the application are processed by Razorpay, a
        PCI-DSS compliant payment gateway.
      </AppText>
      <AppText style={styles.body}>
        Payment information is transferred directly to Razorpay's secure
        infrastructure. Everest Canteen does not store, process, or have access
        to users' credit card, debit card, or banking information.
      </AppText>

      <AppText style={styles.sectionTitle}>Disclosure of Information</AppText>
      <AppText style={styles.body}>
        Information may only be shared in the following circumstances:
      </AppText>
      {bullets(['When required by Razorpay to process payments.'])}

      <AppText style={styles.sectionTitle}>
        Protection of Information
      </AppText>
      <AppText style={styles.body}>
        Reasonable industry-standard security practices are used to safeguard
        user information. These include:
      </AppText>
      {bullets([
        'HTTPS-encrypted communication.',
        'Secure authentication mechanisms.',
        'Role-based access controls.',
      ])}

      <AppText style={styles.sectionTitle}>Privacy Questions</AppText>
      <AppText style={styles.body}>
        For questions or concerns regarding privacy, users can contact the
        support team through the Contact & Support section.
      </AppText>
    </>
  );
}
