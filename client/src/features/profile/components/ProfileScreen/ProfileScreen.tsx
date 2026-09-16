import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { AppText } from '../../../../components/AppText/AppText';
import { Card } from '../../../../components/Card/Card';
import { NotificationPermissionModal } from '../../../../components/NotificationPermissionModal/NotificationPermissionModal';
import { ToggleSwitch } from '../../../../components/ToggleSwitch/ToggleSwitch';
import { useTheme } from '../../../../theme/ThemeProvider';
import { radius } from '../../../../theme/radius';
import type { Role } from '../../../auth/types';
import { useSession } from '../../../auth/context/SessionContext';
import { ApiError } from '../../../../services/api/apiClient';
import { useProfile } from '../../hooks/useProfile';
import { useNotificationPreference } from '../../hooks/useNotificationPreference';
import { readNotificationsEnabled } from '../../services/notificationPreference';
import { useSignOut } from '../../hooks/useSignOut';
import { deleteAccount } from '../../services/profileService';
import { signOutLocally } from '../../../auth/services/authService';
import {
  clearOwnSession,
  markSessionInvalidated,
} from '../../../auth/services/sessionTracker';
import { unregisterPushTokens } from '../../../notifications/services/fcmTokenService';
import { clearCartQuantities } from '../../../cart/services/cartStorage';
import { useCart } from '../../../cart/context/CartContext';
import { clearUserOrders } from '../../../orders/services/userOrdersStorage';
import type { ProfileView } from '../../types';
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog';
import { EditProfileModal } from '../EditProfileModal/EditProfileModal';
import { createStyles } from './ProfileScreen.styles';

interface ProfileScreenProps {
  role: Role;
}

function InfoRow({
  label,
  value,
  isLast,
}: {
  label: string;
  value: string;
  isLast?: boolean;
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={[styles.row, isLast && styles.rowLast]}>
      <AppText variant="subtitle" style={styles.rowLabel}>
        {label}
      </AppText>
      <AppText variant="description" style={styles.rowValue} numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

function IdentityBlock({
  profile,
  onEditPress,
}: {
  profile: ProfileView;
  onEditPress?: () => void;
}) {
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

function AccountCard({ profile }: { profile: ProfileView }) {
  const hasEmail = Boolean(profile.email);
  const hasPhone = Boolean(profile.phoneNumber);

  return (
    <Card testID="profile-card-account" padding="tight" radius={radius.field}>
      <InfoRow
        label={strings.profile.rows.fullName}
        value={profile.displayName}
        isLast={!hasEmail && !hasPhone}
      />
      {hasEmail ? (
        <InfoRow
          label={strings.profile.rows.email}
          value={profile.email!}
          isLast={!hasPhone}
        />
      ) : null}
      {hasPhone ? (
        <InfoRow
          label={strings.profile.rows.phone}
          value={profile.phoneNumber!}
          isLast
        />
      ) : null}
    </Card>
  );
}

function NotificationsCard({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: (value: boolean) => void;
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const showIOSInstallHint =
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod/.test(navigator.userAgent || '') &&
    !(
      (navigator as { standalone?: boolean }).standalone === true ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(display-mode: standalone)').matches)
    );

  return (
    <Card
      testID="profile-card-notifications"
      padding="tight"
      radius={radius.field}
    >
      <View style={styles.notificationRow}>
        <Feather
          name="bell"
          size={20}
          color={enabled ? theme.colors.green : theme.colors.muted}
          style={styles.notificationIcon}
        />
        <View style={styles.notificationLabelGroup}>
          <AppText variant="subtitle" style={styles.notificationLabel}>
            {strings.profile.rows.notifications}
          </AppText>
        </View>
        <View style={styles.switchControl}>
          <ToggleSwitch
            value={enabled}
            onValueChange={(value) => {
              onToggle(value);
            }}
            accessibilityLabel={strings.profile.rows.notifications}
            testID="profile-notifications-toggle"
          />
        </View>
      </View>
      {showIOSInstallHint ? (
        <View
          style={styles.notificationHintWrap}
          testID="profile-notifications-ios-hint"
        >
          <AppText variant="description" style={styles.notificationHintText}>
            {strings.profile.notificationIOSHint}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

interface LegalItem {
  title: string;
  route: string;
  testId: string;
}

const LEGAL_ITEMS: LegalItem[] = [
  {
    title: strings.legal.privacyPolicy,
    route: '/privacy-policy',
    testId: 'legal-privacy-policy',
  },
  {
    title: strings.legal.termsOfService,
    route: '/terms-of-service',
    testId: 'legal-terms-of-service',
  },
  {
    title: strings.legal.refundCancellation,
    route: '/refund-cancellation',
    testId: 'legal-refund-cancellation',
  },
  {
    title: strings.legal.contactSupport,
    route: '/contact-support',
    testId: 'legal-contact-support',
  },
];

function LegalSupportCard() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useRouter();

  return (
    <Card testID="profile-card-legal" padding="tight" radius={radius.field}>
      {LEGAL_ITEMS.map((item, index) => {
        const isLast = index === LEGAL_ITEMS.length - 1;
        return (
          <Pressable
            key={item.testId}
            onPress={() => router.push(item.route as '/privacy-policy')}
            accessibilityRole="button"
            testID={item.testId}
          >
            <View style={[styles.legalRow, isLast && styles.rowLast]}>
              <AppText variant="description" style={styles.legalText}>
                {item.title}
              </AppText>
              <Feather
                name="chevron-right"
                size={20}
                color={theme.colors.muted}
              />
            </View>
          </Pressable>
        );
      })}
    </Card>
  );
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
  const { getIdToken, clearSession, uid: sessionUid } = useSession();
  const { enabled: notificationsEnabled, setEnabled: setNotificationEnabled } =
    useNotificationPreference(getIdToken);
  const { reset: resetCart } = useCart();
  const [editVisible, setEditVisible] = useState(false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteFinalVisible, setDeleteFinalVisible] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBlocked, setDeleteBlocked] = useState(false);
  const [disableNotificationPopupVisible, setDisableNotificationPopupVisible] =
    useState(false);
  const [enableNotificationPopupVisible, setEnableNotificationPopupVisible] =
    useState(false);
  const deleteInFlightRef = useRef(false);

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

  const resetDeleteFlow = () => {
    deleteInFlightRef.current = false;
    setDeleteModalVisible(false);
    setDeleteFinalVisible(false);
    setDeleteLoading(false);
    setDeleteError(null);
    setDeleteBlocked(false);
  };

  let content: ReactNode;
  if (state.status === 'ready' || state.status === 'refreshing') {
    content = (
      <>
        <IdentityBlock
          profile={state.profile}
          onEditPress={
            state.profile.uid ? () => setEditVisible(true) : undefined
          }
        />
        <AccountCard profile={state.profile} />
        <NotificationsCard
          enabled={notificationsEnabled}
          onToggle={(value) => {
            void handleToggleNotification(value);
          }}
        />
        <LegalSupportCard />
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
              onPress={() => {
                setDeleteError(null);
                setDeleteModalVisible(true);
              }}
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
        onConfirm={() => {
          setDeleteError(null);
          setDeleteModalVisible(false);
          setDeleteFinalVisible(true);
        }}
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
        onConfirm={async () => {
          if (deleteInFlightRef.current) {
            return;
          }
          deleteInFlightRef.current = true;
          setDeleteLoading(true);
          setDeleteError(null);
          try {
            const token = await getIdToken();
            if (!token) {
              setDeleteError(strings.profile.deleteError);
              return;
            }
            await deleteAccount(token);
            // The server has already removed the Firestore session doc and the
            // Firebase Auth user, so only clear this device's persisted state:
            // the Firebase Auth session, registered push tokens, and the
            // session tracker's own-session record (alerting sibling tabs).
            await unregisterPushTokens(getIdToken).catch(() => undefined);
            await signOutLocally().catch(() => undefined);
            const deletedUid =
              state.status === 'ready' || state.status === 'refreshing'
                ? state.profile.uid
                : null;
            // The local cart is keyed by the session uid (CartContext uses
            // `sessionUid` for `cart:{uid}` and Firestore sync), so prefer it
            // over the profile-record uid, which can be null or stale when the
            // account is being removed.
            const targetUid = sessionUid ?? deletedUid;
            // Clear the in-memory cart too, otherwise the current provider
            // keeps showing leftover items until it remounts.
            resetCart();
            if (targetUid) {
              clearOwnSession(targetUid);
              await clearCartQuantities(targetUid).catch(() => undefined);
            }
            await clearUserOrders().catch(() => undefined);
            markSessionInvalidated();
            resetDeleteFlow();
            clearSession();
            router.replace('/sign-in');
          } catch (err: unknown) {
            if (err instanceof ApiError && err.status === 409) {
              setDeleteBlocked(true);
              setDeleteError(strings.profile.deleteOngoingOrders);
            } else {
              setDeleteBlocked(false);
              setDeleteError(strings.profile.deleteError);
            }
          } finally {
            deleteInFlightRef.current = false;
            setDeleteLoading(false);
          }
        }}
        onCancel={resetDeleteFlow}
        onOk={resetDeleteFlow}
      />
    </ScrollView>
  );
}
