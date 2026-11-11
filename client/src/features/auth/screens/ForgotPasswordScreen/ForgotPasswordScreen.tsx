import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ValidationMessageKey } from '../../../../types';
import { useForgotPassword } from '../../hooks/useForgotPassword';
import type { ForgotPasswordFailureKind } from '../../types';
import { BrandHeader } from '../../components/BrandHeader/BrandHeader';
import { createStyles } from './ForgotPasswordScreen.styles';

const FAILURE_COPY: Record<ForgotPasswordFailureKind, string> = {
  noAccount: strings.auth.passwordReset.noAccount,
  transient: strings.auth.passwordReset.requestFailed,
};

const FIELD_ERROR_COPY: Record<
  Exclude<ValidationMessageKey, 'errorEmailAlreadyRegistered'>,
  string
> = {
  errorRequired: strings.auth.passwordReset.emailRequired,
  errorInvalidFormat: strings.auth.passwordReset.emailInvalid,
  errorWrongDomain: strings.auth.passwordReset.everestOnly,
};

export function ForgotPasswordScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(theme, insets.bottom),
    [theme, insets.bottom],
  );
  const { email, onEmailChange, fieldErrorKey, state, submit } =
    useForgotPassword();

  if (state.kind === 'sent') {
    return (
      <View style={styles.screen}>
        <BrandHeader />
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            testID="forgot-back-to-login"
            accessibilityRole="link"
            style={styles.backLinkRow}
            onPress={() => {
              if (router.canGoBack?.()) {
                router.back();
              } else {
                router.replace('/sign-in');
              }
            }}
          >
            <Feather
              name="chevron-left"
              size={theme.typography.size.lg}
              color={theme.colors.textSecondary}
              style={styles.backIcon}
            />
            <Text style={styles.backLink}>
              {strings.auth.verify.backToLogin.slice(2)}
            </Text>
          </Pressable>
          <View style={styles.sentCard}>
            <View style={styles.iconCircle}>
              <Text style={styles.iconGlyph}>✉️</Text>
            </View>
            <Text style={styles.sentTitle}>
              {strings.auth.passwordReset.sentTitle}
            </Text>
            <Text style={styles.sentBody}>
              {strings.auth.passwordReset.sentBody}
            </Text>
            <Pressable
              testID="forgot-back-to-sign-in"
              accessibilityRole="button"
              onPress={() => router.replace('/sign-in')}
            >
              <Text style={styles.backLink}>
                {strings.auth.passwordReset.backToSignIn}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  const failureCopy =
    state.kind === 'failed' ? FAILURE_COPY[state.reason] : undefined;
  const sending = state.kind === 'sending';

  return (
    <View style={styles.screen}>
      <BrandHeader />
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.form}>
          <Pressable
            testID="forgot-back-to-login"
            accessibilityRole="link"
            style={styles.backLinkRow}
            onPress={() => {
              if (router.canGoBack?.()) {
                router.back();
              } else {
                router.replace('/sign-in');
              }
            }}
          >
            <Feather
              name="chevron-left"
              size={theme.typography.size.lg}
              color={theme.colors.textSecondary}
              style={styles.backIcon}
            />
            <Text style={styles.backLink}>
              {strings.auth.verify.backToLogin.slice(2)}
            </Text>
          </Pressable>
          <Text style={styles.title}>
            {strings.auth.passwordReset.forgotTitle}
          </Text>
          <Text style={styles.subtitle}>
            {strings.auth.passwordReset.forgotSubtitle}
          </Text>
          <TextInputField
            label={strings.auth.passwordReset.emailLabel}
            placeholder={strings.auth.passwordReset.emailPlaceholder}
            value={email}
            onChangeText={onEmailChange}
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            error={fieldErrorKey ? FIELD_ERROR_COPY[fieldErrorKey] : undefined}
            returnKeyType="done"
            onSubmitEditing={submit}
            selectTextOnFocus
          />
          <View style={styles.buttonContainer}>
            <AppButton
              label={strings.auth.passwordReset.sendRequest}
              loadingLabel={strings.auth.passwordReset.sendingRequest}
              onPress={submit}
              disabled={sending}
              loading={sending}
            />
          </View>
          {failureCopy ? (
            <Text style={styles.failure}>{failureCopy}</Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
