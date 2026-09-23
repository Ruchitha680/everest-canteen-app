import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import { AppButton } from '../../../../components/AppButton/AppButton';
import { TextInputField } from '../../../../components/TextInputField/TextInputField';
import { useTheme } from '../../../../theme/ThemeProvider';
import type { ValidationMessageKey } from '../../../../types';
import { useForgotPassword } from '../../hooks/useForgotPassword';
import type { ForgotPasswordFailureKind } from '../../types';
import { createStyles } from './ForgotPasswordScreen.styles';

const FAILURE_COPY: Record<ForgotPasswordFailureKind, string> = {
  noAccount: strings.auth.passwordReset.noAccount,
  transient: strings.auth.passwordReset.requestFailed,
};

// Password reset only ever surfaces format/domain issues; the duplicate-email
// key belongs exclusively to the registration flow.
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
    () => createStyles(theme, insets.top, insets.bottom),
    [theme, insets.top, insets.bottom],
  );
  const { email, onEmailChange, fieldErrorKey, state, submit } =
    useForgotPassword();

  if (state.kind === 'sent') {
    // FR-019: stay on this confirmed view until the user chooses to leave.
    return (
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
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
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.form}>
          <Text style={styles.title}>
            {strings.auth.passwordReset.forgotTitle}
          </Text>
          <Text style={styles.subtitle}>
            {strings.auth.passwordReset.forgotSubtitle}
          </Text>
          <TextInputField
            label={strings.auth.passwordReset.emailLabel}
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
