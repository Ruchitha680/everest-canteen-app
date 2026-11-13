import { useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { AppText } from '../../../../components/AppText/AppText';
import { Card } from '../../../../components/Card/Card';
import { useTheme } from '../../../../theme/ThemeProvider';
import { isProfileLoaded, type ProfileLoadState } from '../../types';
import { InstallAppCard } from '../../../install/components/InstallAppCard/InstallAppCard';
import { ProfileAccountCard } from './ProfileAccountCard';
import { ProfileIdentityBlock } from './ProfileIdentityBlock';
import { ProfileLegalSupportCard } from './ProfileLegalSupportCard';
import { ProfileNotificationsCard } from './ProfileNotificationsCard';
import { createStyles } from './ProfileContent.styles';

interface ProfileContentProps {
  state: ProfileLoadState;
  retry: () => void;
  notificationsEnabled: boolean;
  onToggleNotifications: (value: boolean) => void;
  onEditProfile: () => void;
}

export function ProfileContent({
  state,
  retry,
  notificationsEnabled,
  onToggleNotifications,
  onEditProfile,
}: ProfileContentProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (isProfileLoaded(state)) {
    const { profile } = state;
    return (
      <>
        <ProfileIdentityBlock
          profile={profile}
          onEditPress={profile.uid ? onEditProfile : undefined}
        />

        <ProfileAccountCard profile={profile} />

        <ProfileNotificationsCard
          enabled={notificationsEnabled}
          onToggle={onToggleNotifications}
        />

        <ProfileLegalSupportCard />

        <InstallAppCard />
      </>
    );
  }

  if (state.status === 'error') {
    return (
      <Card testID="profile-card-error" radius={theme.profile.cardRadius}>
        <AppText variant="subtitle" style={styles.errorTitle}>
          {strings.profile.errorTitle}
        </AppText>

        {__DEV__ && state.message ? (
          <AppText variant="description" style={styles.errorDetail}>
            {state.message}
          </AppText>
        ) : null}

        <AppButton label={strings.profile.errorRetry} onPress={retry} />
      </Card>
    );
  }

  return (
    <Card testID="profile-loading" radius={theme.profile.cardRadius}>
      <View style={styles.loadingArea}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
      </View>
    </Card>
  );
}
