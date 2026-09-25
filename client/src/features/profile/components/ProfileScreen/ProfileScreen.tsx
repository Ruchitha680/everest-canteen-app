import { useCallback, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { AppText } from '../../../../components/AppText/AppText';
import { Card } from '../../../../components/Card/Card';
import { NotificationPermissionModal } from '../../../../components/NotificationPermissionModal/NotificationPermissionModal';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { Role } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { useProfile } from '../../hooks/useProfile';
import { useNotificationPreference } from '../../hooks/useNotificationPreference';
import { useDeleteAccountFlow } from '../../hooks/useDeleteAccountFlow';
import { readNotificationsEnabled } from '../../services/notificationPreference';
import { useSignOut } from '../../hooks/useSignOut';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';
import { EditProfileModal } from '../EditProfileModal/EditProfileModal';
import { ProfileAccountCard } from './ProfileAccountCard';
import { ProfileHeaderBar } from './ProfileHeaderBar';
import { ProfileIdentityBlock } from './ProfileIdentityBlock';
import { ProfileLegalSupportCard } from './ProfileLegalSupportCard';
import { ProfileNotificationsCard } from './ProfileNotificationsCard';
import { createStyles } from './ProfileScreen.styles';

interface ProfileScreenProps {
  role: Role;
}

/**
 * Shared role-aware Profile screen (spec 008, revision 2). Reads the
 * signed-in identity's account information; shows loading / error-retry
 * states per FR-015/FR-011 and skips missing rows per FR-010.
 */
export function ProfileScreen({ role }: ProfileScreenProps) {
  const { signOut, isPending } = useSignOut();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(theme, insets.top),
    [theme, insets.top],
  );
  const router = useRouter();
  const { state, retry } = useProfile(role);
  const { getIdToken } = useSession();
  const { enabled: notificationsEnabled, setEnabled: setNotificationEnabled } =
    useNotificationPreference(getIdToken);
  const [editVisible, setEditVisible] = useState(false);
  const [disableNotificationPopupVisible, setDisableNotificationPopupVisible] =
    useState(false);
  const [enableNotificationPopupVisible, setEnableNotificationPopupVisible] =
    useState(false);

  const handleDeleted = useCallback(() => {
    router.replace('/sign-in');
  }, [router]);

  const profileUid =
    state.status === 'ready' || state.status === 'refreshing'
      ? state.profile.uid
      : null;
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
  } = useDeleteAccountFlow({ profileUid, onDeleted: handleDeleted });

  const handleToggleNotification = async (value: boolean) => {
    if (Platform.OS === 'web') {
      const browserAllows = await readNotificationsEnabled().catch(() => false);
      if (!value && browserAllows) {
        setDisableNotificationPopupVisible(true);
        return;
      }
      if (value && !browserAllows) {
        setEnableNotificationPopupVisible(true);
        return;
      }
    }
    await setNotificationEnabled(value);
  };

  let content: ReactNode;
  if (state.status === 'ready' || state.status === 'refreshing') {
    content = (
      <>
        <ProfileIdentityBlock
          profile={state.profile}
          onEditPress={
            state.profile.uid ? () => setEditVisible(true) : undefined
          }
        />
        <ProfileAccountCard profile={state.profile} />
        <ProfileNotificationsCard
          enabled={notificationsEnabled}
          onToggle={(value) => {
            void handleToggleNotification(value);
          }}
        />
        <ProfileLegalSupportCard />
      </>
    );
  } else if (state.status === 'error') {
    content = (
      <Card testID="profile-card-error">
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
  } else {
    content = (
      <Card testID="profile-loading">
        <View style={styles.loadingArea}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
        </View>
      </Card>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      stickyHeaderIndices={[0]}
      testID="profile-screen"
    >
      <ProfileHeaderBar role={role} topInset={insets.top} />
      <View style={styles.content}>
        {content}
        {state.status === 'ready' || state.status === 'refreshing' ? (
          <View style={styles.actions}>
            <AppButton
              label={strings.profile.signOut}
              loading={isPending}
              loadingLabel={strings.profile.signingOut}
              onPress={() => {
                void signOut();
              }}
              variant="destructiveSoft"
            />
            <AppButton
              label={strings.profile.deleteAccount}
              onPress={openDeleteFlow}
              variant="destructiveOutline"
            />
          </View>
        ) : null}
      </View>
      {state.status === 'ready' || state.status === 'refreshing' ? (
        <EditProfileModal
          visible={editVisible}
          profile={state.profile}
          onClose={() => setEditVisible(false)}
          onSaved={() => {
            setEditVisible(false);
            retry();
          }}
        />
      ) : null}
      {Platform.OS === 'web' ? (
        <NotificationPermissionModal
          visible={enableNotificationPopupVisible}
          onClose={() => setEnableNotificationPopupVisible(false)}
          title={strings.profile.notificationEnablePopupTitle}
          body={strings.profile.notificationEnablePopupBody}
        />
      ) : null}
      {Platform.OS === 'web' ? (
        <NotificationPermissionModal
          visible={disableNotificationPopupVisible}
          onClose={() => setDisableNotificationPopupVisible(false)}
          title={strings.profile.notificationDisablePopupTitle}
          body={strings.profile.notificationDisablePopupBody}
        />
      ) : null}
      <ConfirmDialog
        visible={deleteModalVisible}
        title={strings.profile.deleteConfirmTitle}
        message={strings.profile.deleteConfirmBody}
        confirmLabel={strings.profile.deleteConfirmAction}
        cancelLabel={strings.profile.deleteCancelAction}
        loading={false}
        error={null}
        icon="alert-circle"
        onConfirm={confirmFirstStep}
        onCancel={resetDeleteFlow}
        onOk={resetDeleteFlow}
      />
      <ConfirmDialog
        visible={deleteFinalVisible}
        title={strings.profile.deleteFinalConfirmTitle}
        message={strings.profile.deleteFinalConfirmBody}
        confirmLabel={strings.profile.deleteFinalConfirmAction}
        cancelLabel={strings.profile.deleteFinalCancelAction}
        loading={deleteLoading}
        error={deleteError}
        errorTitle={
          deleteBlocked
            ? strings.profile.deleteOngoingOrdersTitle
            : strings.profile.deleteErrorTitle
        }
        icon="alert-circle"
        onConfirm={() => {
          void confirmFinalStep();
        }}
        onCancel={resetDeleteFlow}
        onOk={resetDeleteFlow}
      />
    </ScrollView>
  );
}
