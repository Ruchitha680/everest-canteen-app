import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useSession } from '../../../auth/context/SessionContext';
import { isRole } from '../../../auth/types';
import { useProfileBackSeed } from '../../hooks/useProfileBackSeed';
import { createStyles } from './LegalPage.styles';

interface LegalPageProps {
  title: string;
  children: ReactNode;
}

export function LegalPage({ title, children }: LegalPageProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(theme, insets.top),
    [theme, insets.top],
  );
  const router = useRouter();
  const { role } = useSession();

  useProfileBackSeed();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    if (isRole(role)) {
      router.replace(`/profile?role=${role}`);
      return;
    }
    router.replace('/sign-in');
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      stickyHeaderIndices={[0]}
      testID="legal-page"
    >
      <View style={styles.headerBar}>
        <View style={styles.headerInner}>
          <View style={styles.headerGroup}>
            <Pressable
              onPress={handleBack}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={strings.legal.backAccessibilityLabel}
              testID="legal-back"
            >
              <View style={styles.backCircle}>
                <Feather
                  name="chevron-left"
                  size={20}
                  color={theme.colors.heading}
                />
              </View>
            </Pressable>
            <AppText
              variant="sectionHeading"
              style={styles.headerTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
            >
              {title}
            </AppText>
          </View>
        </View>
      </View>
      <View style={styles.content}>{children}</View>
    </ScrollView>
  );
}
