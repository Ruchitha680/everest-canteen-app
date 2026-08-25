import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './LegalPage.styles';

interface LegalPageProps {
  title: string;
  children: ReactNode;
}

export function LegalPage({ title, children }: LegalPageProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useRouter();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      testID="legal-page"
    >
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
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
        <AppText variant="sectionHeading" style={styles.headerTitle}>
          {title}
        </AppText>
      </View>
      <View style={styles.content}>{children}</View>
    </ScrollView>
  );
}
