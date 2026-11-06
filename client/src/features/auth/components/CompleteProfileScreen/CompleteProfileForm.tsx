import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { PasswordInputField } from '../../../../components/PasswordInputField/PasswordInputField';
import { PrimaryButton } from '../../../../components/PrimaryButton/PrimaryButton';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { MOBILE_MAX_WIDTH } from '../../utils/layoutConstants';
import { KeyboardAvoidingContainer } from '../../../../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import { EmailAddressField } from '../EmailAddressField/EmailAddressField';
import { useTheme } from '../../../../theme/ThemeProvider';
import { NAME_MAX_LENGTH } from '../../../../utils/validation';
import { useRegistrationForm } from '../../hooks/useRegistrationForm';
import { createStyles } from './CompleteProfileForm.styles';

type RegistrationForm = ReturnType<typeof useRegistrationForm>;

export function CompleteProfileForm({
  form,
  effectiveVerifiedEmail,
  onSubmit,
  canCreateAccount,
  handoffMissing,
}: {
  form: RegistrationForm;
  effectiveVerifiedEmail: string | null;
  onSubmit: () => void;
  canCreateAccount: boolean;
  handoffMissing: boolean;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const styles = useMemo(
    () => createStyles(theme, width, insets.top, insets.bottom),
    [theme, width, insets.top, insets.bottom],
  );
  const isWide = width > MOBILE_MAX_WIDTH;
  const router = useRouter();

  return (
    <>
      <View style={styles.header}>
        <Text variant={isWide ? 'introTitle' : 'greeting'} style={styles.title}>
          {strings.auth.registration.title}
        </Text>

        <Text variant="introSubtitle" style={styles.subtitle}>
          {strings.auth.registration.subtitle}
        </Text>
      </View>

      <KeyboardAvoidingContainer style={styles.container}>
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
            placeholder={strings.auth.registration.fullNamePlaceholder}
            value={form.values.fullName}
            onChangeText={form.setFullName}
            onBlur={form.blurFullName}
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
            placeholder={strings.auth.registration.phonePlaceholder}
            value={form.values.phoneNumber}
            onChangeText={form.setPhoneNumber}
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
            placeholder={strings.auth.registration.passwordPlaceholder}
            value={form.values.password}
            onChangeText={form.setPassword}
            onBlur={form.blurPassword}
            error={form.errors.password}
            returnKeyType="next"
            selectTextOnFocus
          />

          <PasswordInputField
            label={strings.auth.registration.confirmPasswordLabel}
            placeholder={strings.auth.registration.confirmPasswordPlaceholder}
            value={form.values.confirmPassword}
            onChangeText={form.setConfirmPassword}
            onBlur={form.blurConfirmPassword}
            error={form.errors.confirmPassword}
            returnKeyType="done"
            onSubmitEditing={onSubmit}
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
              onPress={onSubmit}
              loading={form.isSubmitting}
              disabled={!canCreateAccount}
              titleStyle={{ fontSize: theme.typography.size[18] }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingContainer>
    </>
  );
}
