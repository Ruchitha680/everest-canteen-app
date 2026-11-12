import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { ScreenBackHeader } from '../../../../components/ScreenBackHeader/ScreenBackHeader';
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
  const styles = useMemo(() => createStyles(theme), [theme]);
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
      <ScreenBackHeader
        title={title}
        backAccessibilityLabel={strings.legal.backAccessibilityLabel}
        topInset={insets.top}
        onBack={handleBack}
        testIDPrefix="legal"
      />
      <View style={styles.content}>{children}</View>
    </ScrollView>
  );
}
