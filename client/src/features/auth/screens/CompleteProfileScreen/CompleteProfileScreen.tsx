import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PasswordInputField } from '../../../../components/PasswordInputField/PasswordInputField';
import { PrimaryButton } from '../../../../components/PrimaryButton/PrimaryButton';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import strings from '../../../../constants/strings.json';
import { getAuthenticatedEmail } from '../../../../services/firebase/firebase';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { CompleteAccount, VerifiedEmailSource } from '../../types';
import { EmailAddressField } from '../../components/EmailAddressField/EmailAddressField';
import { useDeepLinkVerification } from '../../hooks/useDeepLinkVerification';
import { useRegistrationForm } from '../../hooks/useRegistrationForm';
import {
  clearPendingRegistrationEmail,
  clearVerifiedEmail,
  deferredVerifiedEmailSource,
} from '../../services/verifiedEmailSource';
import { createStyles } from './CompleteProfileScreen.styles';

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
      router.replace('/sign-in');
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

  if (hasDeepLinkParams && deepLink.isProcessing) {
    return (
      <View
        style={[
          styles.container,
          { alignItems: 'center', justifyContent: 'center' },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={[styles.subtitle, { marginTop: 16, textAlign: 'center' }]}>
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
          { alignItems: 'center', justifyContent: 'center', padding: 24 },
        ]}
      >
        <Text
          style={[styles.subtitle, { textAlign: 'center', marginBottom: 16 }]}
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
          <Text style={styles.backText}>{strings.auth.registration.back}</Text>
        </Pressable>

        <TextInputField
          label={strings.auth.registration.fullNameLabel}
          value={form.values.fullName}
          onChangeText={form.setFullName}
          onBlur={form.blurFullName}
          placeholder={strings.auth.registration.fullNamePlaceholder}
          autoComplete="name"
          error={form.errors.fullName}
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
        />
        <PasswordInputField
          label={strings.auth.registration.passwordLabel}
          value={form.values.password}
          onChangeText={form.setPassword}
          onBlur={form.blurPassword}
          error={form.errors.password}
          placeholder={strings.auth.registration.passwordPlaceholder}
        />
        <PasswordInputField
          label={strings.auth.registration.confirmPasswordLabel}
          value={form.values.confirmPassword}
          onChangeText={form.setConfirmPassword}
          error={form.errors.confirmPassword}
          placeholder={strings.auth.registration.passwordPlaceholder}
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
          />
        </View>
      </ScrollView>

      <Pressable
        style={styles.helpButton}
        onPress={() => {}}
        accessibilityRole="button"
        accessibilityLabel={strings.auth.registration.helpLabel}
      >
        <Text style={styles.helpIcon}>?</Text>
      </Pressable>
    </View>
  );
}
