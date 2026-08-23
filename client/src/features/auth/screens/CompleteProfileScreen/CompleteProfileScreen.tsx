import { useEffect, useMemo, useState } from 'react';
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
import { staticVerifiedEmailSource } from '../../services/verifiedEmailSource';
import { createStyles } from './CompleteProfileScreen.styles';

interface CompleteProfileScreenProps {
  verifiedEmailSource?: VerifiedEmailSource;
  complete?: CompleteAccount;
}

export function CompleteProfileScreen({
  verifiedEmailSource = staticVerifiedEmailSource,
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
    onComplete: () => router.replace('/'),
  });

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
          onPress={() => router.back()}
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
        {form.errorMessage ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{form.errorMessage}</Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          <PrimaryButton
            title={strings.auth.registration.createAccount}
            onPress={() => void form.submit()}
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
