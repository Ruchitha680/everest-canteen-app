import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { PasswordInputField } from '../../../../components/PasswordInputField/PasswordInputField';
import { PrimaryButton } from '../../../../components/PrimaryButton/PrimaryButton';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import strings from '../../../../constants/strings.json';
import { getAuthenticatedEmail } from '../../../../services/firebase/firebase';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { CompleteAccount, VerifiedEmailSource } from '../../types';
import { EmailAddressField } from '../../components/EmailAddressField/EmailAddressField';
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

const SUCCESS_REDIRECT_DELAY_MS = 1200;

export function CompleteProfileScreen({
  verifiedEmailSource = deferredVerifiedEmailSource,
  complete,
}: CompleteProfileScreenProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => createStyles(theme, width), [theme, width]);
  const router = useRouter();

  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [authenticatedEmail, setAuthenticatedEmail] = useState<string | null>(
    null,
  );
  const [handoffMissing, setHandoffMissing] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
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
  }, [verifiedEmailSource]);

  const form = useRegistrationForm({
    verifiedEmail,
    authenticatedEmail,
    ...(complete ? { complete } : {}),
    onComplete: () => {
      clearVerifiedEmail();
      clearPendingRegistrationEmail();
      setSubmitSuccess(true);
      // Brief success beat before the redirect so the confirmation is
      // actually readable; the user then signs in with their new password.
      setTimeout(() => {
        router.replace('/(auth)/sign-in');
      }, SUCCESS_REDIRECT_DELAY_MS);
    },
  });

  const handleSubmit = useCallback(() => {
    if (!verifiedEmail) {
      setHandoffMissing(true);
      router.replace('/screen/verify');
      return;
    }
    void form.submit();
  }, [form, router, verifiedEmail]);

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
          value={verifiedEmail ?? ''}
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
        {submitSuccess ? (
          <View style={styles.successBanner} testID="registration-success">
            <Text style={styles.successBannerText}>
              {strings.auth.registration.accountCreatedSuccess}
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
