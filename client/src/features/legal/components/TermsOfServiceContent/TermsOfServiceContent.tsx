import { useMemo } from 'react';
import { View } from 'react-native';

import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from '../LegalPage/LegalPage.styles';

export function TermsOfServiceContent() {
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
      <AppText style={styles.sectionTitle}>Acceptance of Terms</AppText>
      <AppText style={styles.body}>
        By accessing or using the Everest Canteen application, you confirm that
        you accept these Terms of Service.
      </AppText>
      <AppText style={styles.body}>
        If you do not agree with these terms, you should discontinue use of the
        application.
      </AppText>

      <AppText style={styles.sectionTitle}>Eligibility</AppText>
      <AppText style={styles.body}>
        The application is intended only for authorized employees and members of
        Everest Engineering.
      </AppText>
      <AppText style={styles.body}>
        A valid Everest email address is required to access the application.
      </AppText>

      <AppText style={styles.sectionTitle}>Account Registration</AppText>
      <AppText style={styles.body}>
        During registration, users must provide correct and up-to-date
        information.
      </AppText>
      <AppText style={styles.body}>Users are responsible for:</AppText>
      {bullets([
        'Keeping their login credentials confidential.',
        'Protecting access to their account.',
        'Ensuring that the information provided during registration is accurate.',
      ])}

      <AppText style={styles.sectionTitle}>
        Food Orders and Payments
      </AppText>
      <AppText style={styles.body}>
        The following conditions apply to orders placed through the application:
      </AppText>
      {bullets([
        'Orders depend on the availability of menu items.',
        'Payments are processed through Razorpay.',
        'By confirming an order, the user authorizes Razorpay to process the corresponding payment.',
        'Users are responsible for checking order information before confirmation.',
        'Order confirmations are provided through the application.',
      ])}

      <AppText style={styles.sectionTitle}>Contact</AppText>
      <AppText style={styles.body}>
        Questions concerning these Terms of Service can be directed to the
        support team through the Contact & Support section.
      </AppText>
    </>
  );
}
