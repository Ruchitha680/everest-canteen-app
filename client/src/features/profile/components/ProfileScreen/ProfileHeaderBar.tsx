import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import { createStyles } from './ProfileHeaderBar.styles';

export function ProfileHeaderBar({
  role,
  topInset,
}: {
  role: Role;
  topInset: number;
}) {
  const theme = useTheme();
  const styles = useMemo(
    () => createStyles(theme, topInset),
    [theme, topInset],
  );
  const router = useRouter();

  return (
    <View style={styles.headerBar} testID="profile-header">
      <View style={styles.headerInnerWrap}>
        <View style={styles.headerInner}>
          <View style={styles.headerGroup} testID="profile-header-group">
            <Pressable
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace(`/menu?role=${role}`);
                }
              }}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={strings.profile.backAccessibilityLabel}
              testID="profile-back"
            >
              <View style={styles.backCircle} testID="profile-back-circle">
                <Feather
                  name="chevron-left"
                  size={20}
                  color={theme.colors.heading}
                />
              </View>
            </Pressable>
            <AppText variant="sectionHeading" style={styles.screenTitle}>
              {strings.profile.title}
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}
