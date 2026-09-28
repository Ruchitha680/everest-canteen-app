import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ProfileView } from '../../types';
import { createStyles } from './ProfileIdentityBlock.styles';

interface ProfileIdentityBlockProps {
  profile: ProfileView;
  onEditPress?: () => void;
}

export function ProfileIdentityBlock({
  profile,
  onEditPress,
}: ProfileIdentityBlockProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.identity} testID="profile-identity">
      <View style={styles.circle} testID="profile-circle">
        <AppText
          variant="sectionHeading"
          style={styles.circleInitial}
          testID="profile-initial"
        >
          {profile.initial}
        </AppText>
      </View>
      <View style={styles.nameRow} testID="profile-name-row">
        <AppText
          variant="sectionHeading"
          style={styles.identityName}
          numberOfLines={1}
        >
          {profile.displayName}
        </AppText>
        {onEditPress ? (
          <Pressable
            onPress={onEditPress}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={strings.profile.editAccessibilityLabel}
            testID="profile-edit"
          >
            <Feather name="edit-2" size={14} color={theme.colors.accent} />
          </Pressable>
        ) : null}
      </View>
      {profile.role === 'chef' ? (
        <View style={styles.roleBadge} testID="profile-role-badge">
          <AppText variant="description" style={styles.roleBadgeText}>
            {strings.profile.roleBadge.chef}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
