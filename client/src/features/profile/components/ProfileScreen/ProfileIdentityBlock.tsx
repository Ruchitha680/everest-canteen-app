import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { AppText } from '../../../../components/AppText/AppText';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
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
  const responsive = useResponsive();
  const styles = useMemo(
    () => createStyles(theme, responsive),
    [theme, responsive],
  );
  const editIconSize = responsive.scale(theme.profile.editIconSize);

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
            hitSlop={theme.spacing.sm}
            accessibilityRole="button"
            accessibilityLabel={strings.profile.editAccessibilityLabel}
            testID="profile-edit"
          >
            <View style={styles.editCircle} testID="profile-edit-circle">
              <Feather
                name="edit-2"
                size={editIconSize}
                color={theme.colors.heading}
              />
            </View>
          </Pressable>
        ) : null}
      </View>
      {profile.email ? (
        <AppText variant="description" style={styles.email}>
          {profile.email}
        </AppText>
      ) : null}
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
