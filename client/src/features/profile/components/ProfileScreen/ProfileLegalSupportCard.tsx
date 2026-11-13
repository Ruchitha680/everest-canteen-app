import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { Card } from '../../../../components/Card/Card';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import { createStyles } from './ProfileLegalSupportCard.styles';

interface LegalItem {
  title: string;
  route: string;
  testId: string;
}

const LEGAL_ITEMS: LegalItem[] = [
  {
    title: strings.legal.privacyPolicy,
    route: '/privacy-policy',
    testId: 'legal-privacy-policy',
  },
  {
    title: strings.legal.termsOfService,
    route: '/terms-of-service',
    testId: 'legal-terms-of-service',
  },
  {
    title: strings.legal.contactSupport,
    route: '/contact-support',
    testId: 'legal-contact-support',
  },
  {
    title: strings.legal.refundCancellation,
    route: '/refund-cancellation',
    testId: 'legal-refund-cancellation',
  },
];

export function ProfileLegalSupportCard() {
  const theme = useTheme();
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, responsive),
    [theme, responsive],
  );
  const router = useRouter();
  const chevronSize = responsive.scale(theme.profile.rowChevronSize);

  return (
    <Card testID="profile-card-legal" variant="profile" padding="none">
      <View style={styles.headerRow}>
        <AppText variant="description" style={styles.headerText}>
          {strings.profile.legalInformationTitle}
        </AppText>
      </View>
      {LEGAL_ITEMS.map((item, index) => {
        const isLast = index === LEGAL_ITEMS.length - 1;
        return (
          <Pressable
            key={item.testId}
            onPress={() => router.push(item.route as '/privacy-policy')}
            accessibilityRole="button"
            testID={item.testId}
          >
            <View style={[styles.legalRow, isLast && styles.rowLast]}>
              <AppText variant="description" style={styles.legalText}>
                {item.title}
              </AppText>
              <Feather
                name="chevron-right"
                size={chevronSize}
                color={theme.colors.heading}
              />
            </View>
          </Pressable>
        );
      })}
    </Card>
  );
}
