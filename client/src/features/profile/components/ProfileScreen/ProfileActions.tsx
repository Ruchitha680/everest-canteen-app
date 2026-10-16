import { useMemo } from 'react';
import { View } from 'react-native';

import strings from '../../../../constants/strings.json';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './ProfileActions.styles';

interface ProfileActionsProps {
  signOutPending: boolean;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

export function ProfileActions({
  signOutPending,
  onSignOut,
  onDeleteAccount,
}: ProfileActionsProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.actions}>
      <AppButton
        label={strings.profile.signOut}
        loading={signOutPending}
        loadingLabel={strings.profile.signingOut}
        onPress={onSignOut}
        variant="destructiveSoft"
      />

      <AppButton
        label={strings.profile.deleteAccount}
        onPress={onDeleteAccount}
        variant="destructiveOutline"
      />
    </View>
  );
}
