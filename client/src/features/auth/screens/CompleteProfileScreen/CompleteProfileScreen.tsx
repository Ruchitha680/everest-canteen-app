import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PasswordInputField } from '../../../../components/PasswordInputField/PasswordInputField';
import { PrimaryButton } from '../../../../components/PrimaryButton/PrimaryButton';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { KeyboardAvoidingContainer } from '../../../../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import strings from '../../../../constants/strings.json';
import { Feather } from '@expo/vector-icons';
import { getAuthenticatedEmail } from '../../../../services/firebase/firebase';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { CompleteAccount, VerifiedEmailSource } from '../../types';
import { EmailAddressField } from '../../components/EmailAddressField/EmailAddressField';
import { useSession } from '../../context/SessionContext';
import { useDeepLinkVerification } from '../../hooks/useDeepLinkVerification';
import { useRegistrationForm } from '../../hooks/useRegistrationForm';
import {
  clearPendingRegistrationEmail,
  clearVerifiedEmail,
  deferredVerifiedEmailSource,
} from '../../services/verifiedEmailSource';
import { createStyles } from './CompleteProfileScreen.styles';
import { NAME_MAX_LENGTH } from '../../utils/registrationValidation';

// How long the green success toast stays on the Complete Profile screen before
// the freshly registered member is routed to the menu.
const SUCCESS_TOAST_NAVIGATION_DELAY_MS = 1200;

interface CompleteProfileScreenProps {
  verifiedEmailSource?: VerifiedEmailSource;
  complete?: CompleteAccount;
}

export function CompleteProfileScreen({
  verifiedEmailSource = deferredVerifiedEmailSource,
  complete,
}: CompleteProfileScreenProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const styles = useMemo(
    () => createStyles(theme, width, insets.top, insets.bottom),
    [theme, width, insets.top, insets.bottom],
  );

  const router = useRouter();
  const { isAuthenticated, setRole } = useSession();
  const navigateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { mode, oobCode } = useLocalSearchParams<{
    mode?: string;
    oobCode?: string;
  }>();

  const deepLink = useDeepLinkVerification({ mode, oobCode });
  const hasDeepLinkParams = !!(mode && oobCode);

  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [authenticatedEmail, setAuthenticatedEmail] = useState<string | null>(
    null,
  );
  const [handoffMissing, setHandoffMissing] = useState(false);
  const [pendingNavigate, setPendingNavigate] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (navigateTimerRef.current) {
        clearTimeout(navigateTimerRef.current);
        navigateTimerRef.current = null;
      }

      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    // A successful registration is already an active Firebase session (the
    // profile save finalized the account while signed in), so the role is not
    // discovered reactively like on a normal restore. Publish it via setRole
    // so isAuthenticated flips true and the Menu guard never bounces the
    // freshly registered member back to Sign-In. Carry the role in the URL so
    // the menu renders directly instead of bouncing through its role guard.
    if (!pendingNavigate || !isAuthenticated) {
      return;
    }
    setPendingNavigate(false);
    router.replace('/menu?role=user');
  }, [pendingNavigate, isAuthenticated, router]);

  useEffect(() => {
    if (hasDeepLinkParams) {
      return;
    }

    let active = true;

    verifiedEmailSource.getVerifiedEmail().then((email) => {
      if (active) {
        setVerifiedEmail(email);
      }
    });

    try {
      setAuthenticatedEmail(getAuthenticatedEmail());
    } catch {
      setAuthenticatedEmail(null);
    }

    return () => {
      active = false;
    };
  }, [hasDeepLinkParams, verifiedEmailSource]);

  const effectiveVerifiedEmail = hasDeepLinkParams
    ? deepLink.verifiedEmail
    : verifiedEmail;

  useEffect(() => {
    if (hasDeepLinkParams && deepLink.verifiedEmail) {
      setAuthenticatedEmail(getAuthenticatedEmail());
    }
  }, [hasDeepLinkParams, deepLink.verifiedEmail]);

  const form = useRegistrationForm({
    verifiedEmail: effectiveVerifiedEmail,
    authenticatedEmail,
    ...(complete ? { complete } : {}),
    onComplete: () => {
      clearVerifiedEmail();
      clearPendingRegistrationEmail();

      // Show the green success toast on this screen first, then step to the
      // menu so the confirmation is not swallowed by the navigation. The role
      // is published at the same moment to keep the Menu guard from bouncing
      // the freshly registered member back to Sign-In.
      setToastMessage(strings.auth.registration.successToast);
      toastTimerRef.current = setTimeout(() => {
        toastTimerRef.current = null;
        setToastMessage(null);
      }, 4000);
      navigateTimerRef.current = setTimeout(() => {
        navigateTimerRef.current = null;
        setRole('user');
        setPendingNavigate(true);
      }, SUCCESS_TOAST_NAVIGATION_DELAY_MS);
    },
  });

  const handleSubmit = useCallback(() => {
    if (!effectiveVerifiedEmail) {
      setHandoffMissing(true);
      router.replace('/screen/verify');
      return;
    }

    void form.submit();
  }, [form, router, effectiveVerifiedEmail]);

  const canCreateAccount =
    form.values.fullName.trim().length > 0 &&
    form.values.phoneNumber.trim().length > 0 &&
    form.values.password.length > 0 &&
    form.values.confirmPassword.length > 0;

  if (hasDeepLinkParams && deepLink.isProcessing) {
    return (
      <View
        style={[
          styles.container,
          {
            alignItems: 'center',
            justifyContent: 'center',
          },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />

        <Text
          style={[
            styles.subtitle,
            {
              marginTop: 16,
              textAlign: 'center',
            },
          ]}
        >
          {strings.auth.registration.completingSignIn}
        </Text>
      </View>
    );
  }

  if (hasDeepLinkParams && deepLink.error) {
    return (
      <View
        style={[
          styles.container,
          {
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          },
        ]}
      >
        <Text
          style={[
            styles.subtitle,
            {
              textAlign: 'center',
              marginBottom: 16,
            },
          ]}
        >
          {deepLink.error}
        </Text>

        <PrimaryButton
          title={strings.auth.signIn}
          onPress={() => router.replace('/sign-in')}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{strings.auth.registration.title}</Text>

        <Text style={styles.subtitle}>
          {strings.auth.registration.subtitle}
        </Text>
      </View>

      <KeyboardAvoidingContainer
        style={styles.container}
        behavior={
          Platform.OS === 'web'
            ? undefined
            : Platform.OS === 'ios'
              ? 'padding'
              : 'height'
        }
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            style={styles.backRow}
            onPress={() => router.replace('/screen/verify')}
            accessibilityRole="button"
            accessibilityLabel={strings.auth.registration.back}
          >
            <Text style={styles.backChevron}>{'chevron_left'}</Text>

            <Text style={styles.backText}>
              {strings.auth.registration.back}
            </Text>
          </Pressable>

          <TextInputField
            label={strings.auth.registration.fullNameLabel}
            value={form.values.fullName}
            onChangeText={form.setFullName}
            onBlur={form.blurFullName}
            placeholder={strings.auth.registration.fullNamePlaceholder}
            autoComplete="name"
            maxLength={NAME_MAX_LENGTH}
            error={form.errors.fullName}
            returnKeyType="next"
            selectTextOnFocus
          />

          <EmailAddressField
            label={strings.auth.registration.emailLabel}
            value={effectiveVerifiedEmail ?? ''}
            error={form.errors.email}
          />

          <TextInputField
            label={strings.auth.registration.phoneLabel}
            value={form.values.phoneNumber}
            onChangeText={form.setPhoneNumber}
            placeholder={strings.auth.registration.phonePlaceholder}
            keyboardType="phone-pad"
            autoCapitalize="none"
            autoComplete="tel"
            onBlur={form.blurPhoneNumber}
            error={form.errors.phoneNumber}
            returnKeyType="next"
            selectTextOnFocus
          />

          <PasswordInputField
            label={strings.auth.registration.passwordLabel}
            value={form.values.password}
            onChangeText={form.setPassword}
            onBlur={form.blurPassword}
            error={form.errors.password}
            placeholder={strings.auth.registration.passwordPlaceholder}
            returnKeyType="next"
            selectTextOnFocus
          />

          <PasswordInputField
            label={strings.auth.registration.confirmPasswordLabel}
            value={form.values.confirmPassword}
            onChangeText={form.setConfirmPassword}
            onBlur={form.blurConfirmPassword}
            error={form.errors.confirmPassword}
            placeholder={strings.auth.registration.confirmPasswordPlaceholder}
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            selectTextOnFocus
          />

          {handoffMissing || form.errorMessage ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>
                {handoffMissing
                  ? strings.auth.registration.verifiedEmailUnavailable
                  : form.errorMessage}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <PrimaryButton
              title={strings.auth.registration.createAccount}
              onPress={handleSubmit}
              loading={form.isSubmitting}
              disabled={!canCreateAccount}
              titleStyle={{ fontSize: 18 }}
            />
          </View>

          {toastMessage ? (
            <View
              testID="complete-profile-toast"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={styles.toast}
            >
              <Feather
                name="check-circle"
                size={18}
                color={theme.colors.green}
              />
              <Text style={styles.toastText}>{toastMessage}</Text>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingContainer>
    </View>
  );
}
