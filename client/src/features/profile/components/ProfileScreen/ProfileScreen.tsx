import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../../../theme/ThemeProvider';
import { useResponsive } from '../../../../utils/responsive';
import type { Role } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useProfile } from '../../hooks/useProfile';
import { useNotificationToggle } from '../../hooks/useNotificationToggle';
import { useDeleteAccountFlow } from '../../hooks/useDeleteAccountFlow';
import { useSignOut } from '../../hooks/useSignOut';
import { isProfileLoaded } from '../../types';
import { EditProfileModal } from '../EditProfileModal/EditProfileModal';
import { ProfileActions } from './ProfileActions';
import { ProfileContent } from './ProfileContent';
import { ProfileDeleteDialogs } from './ProfileDeleteDialogs';
import { ProfileHeaderBar } from './ProfileHeaderBar';
import { ProfileNotificationPopups } from './ProfileNotificationPopups';
import { createStyles } from './ProfileScreen.styles';

interface ProfileScreenProps {
  role: Role;
}

export function ProfileScreen({ role }: ProfileScreenProps) {
  const theme = useTheme();
  const responsive = useResponsive();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(theme, responsive, insets.bottom),
    [theme, responsive, insets.bottom],
  );
  const router = useRouter();
  const { state, retry } = useProfile(role);
  const { getIdToken } = useSession();
  const { signOut, isPending: signOutPending } = useSignOut();

  const {
    enabled: notificationsEnabled,
    popup,
    toggle,
    dismissPopup,
  } = useNotificationToggle(getIdToken);

  const [editVisible, setEditVisible] = useState(false);
  const openEditProfile = useCallback(() => setEditVisible(true), []);
  const closeEditProfile = useCallback(() => setEditVisible(false), []);

  const handleDeleted = useCallback(() => {
    router.replace('/sign-in');
  }, [router]);

  const loaded = isProfileLoaded(state);
  const {
    deleteModalVisible,
    deleteFinalVisible,
    deleteLoading,
    deleteError,
    deleteBlocked,
    openDeleteFlow,
    resetDeleteFlow,
    confirmFirstStep,
    confirmFinalStep,
  } = useDeleteAccountFlow({
    profileUid: loaded ? state.profile.uid : null,
    onDeleted: handleDeleted,
  });

  const handleSignOut = useCallback(() => {
    void signOut();
  }, [signOut]);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      stickyHeaderIndices={[0]}
      testID="profile-screen"
    >
      <ProfileHeaderBar role={role} topInset={insets.top} />

      <View style={styles.content} testID="profile-content">
        <ProfileContent
          state={state}
          retry={retry}
          notificationsEnabled={notificationsEnabled}
          onToggleNotifications={toggle}
          onEditProfile={openEditProfile}
        />

        {loaded ? (
          <ProfileActions
            signOutPending={signOutPending}
            onSignOut={handleSignOut}
            onDeleteAccount={openDeleteFlow}
          />
        ) : null}
      </View>

      {loaded ? (
        <EditProfileModal
          visible={editVisible}
          profile={state.profile}
          onClose={closeEditProfile}
          onSaved={() => {
            closeEditProfile();
            retry();
          }}
        />
      ) : null}

      <ProfileNotificationPopups popup={popup} onClose={dismissPopup} />

      <ProfileDeleteDialogs
        deleteModalVisible={deleteModalVisible}
        deleteFinalVisible={deleteFinalVisible}
        deleteLoading={deleteLoading}
        deleteError={deleteError}
        deleteBlocked={deleteBlocked}
        onConfirmFirstStep={confirmFirstStep}
        onConfirmFinalStep={confirmFinalStep}
        onReset={resetDeleteFlow}
      />
    </ScrollView>
  );
}
