import { AppText as Text } from '../components/AppText/AppText';
import { useMemo } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';

import strings from '../constants/strings.json';
import { AppTextInput } from '../components/AppTextInput/AppTextInput';
import { AppButton } from '../components/AppButton/AppButton';
import { KeyboardAvoidingContainer } from '../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import { BrandHeader } from '../features/auth/components/BrandHeader/BrandHeader';
import { AuthBackLink } from '../features/auth/components/AuthBackLink/AuthBackLink';
import type { DetectionState } from '../features/auth/types';
import { dimensions } from '../theme/dimensions';
import { useTheme } from '../theme/ThemeProvider';
import { createStyles } from './VerifyForm.styles';

export function VerifyForm({
  email,
  onEmailChange,
  emailError,
  onSubmit,
  submitDisabled,
  busy,
  detectionState,
  onRecheck,
  blockedAsAlreadyRegistered,
}: {
  email: string;
  onEmailChange: (text: string) => void;
  emailError: string | undefined;
  onSubmit: () => void;
  submitDisabled: boolean;
  busy: boolean;
  detectionState: DetectionState;
  onRecheck: () => void;
  blockedAsAlreadyRegistered: boolean;
}) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isCompact = width <= dimensions.mobileMaxWidth;

  const styles = useMemo(
    () => createStyles(theme, isCompact),
    [theme, isCompact, width],
  );

  return (
    <>
      <BrandHeader variant="signup" />

      <KeyboardAvoidingContainer style={styles.content}>
        <ScrollView
          contentContainerStyle={styles.contentScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.form}>
            <AuthBackLink
              testID="verify-back-to-login"
              label={strings.auth.verify.backToLogin}
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/sign-in');
                }
              }}
            />

            <Text style={styles.title}>{strings.auth.verify.title}</Text>

            <Text style={styles.subtitle}>{strings.auth.verify.subtitle}</Text>

            <AppTextInput
              label={strings.auth.verify.emailLabel}
              placeholder={strings.auth.workEmailPlaceholder}
              value={email}
              onChangeText={onEmailChange}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              backgroundColor={theme.colors.surface}
              selectTextOnFocus
              testID="register-email-input"
            />

            <Text style={styles.emailHint}>
              {strings.auth.verify.emailHint}
            </Text>

            <View style={styles.buttonContainer}>
              <AppButton
                label={strings.auth.registration.sendLink}
                loadingLabel={strings.auth.verify.sending}
                onPress={onSubmit}
                disabled={submitDisabled}
                loading={busy}
                borderRadius={theme.radius.control}
                minHeight={theme.dimensions.verificationButtonHeight}
                disabledBackgroundColor={theme.colors.authDisabledButton}
                disabledLabelColor={theme.colors.authDisabledButtonText}
                labelStyle={{ fontSize: theme.typography.size.md }}
              />
            </View>

            <View style={styles.hints}>
              {detectionState === 'transientError' ? (
                <View>
                  <Text style={styles.hint}>
                    {strings.auth.registration.verificationCheckFailed}
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    testID="verify-recheck"
                    onPress={onRecheck}
                  >
                    <Text style={styles.recheckLink}>
                      {strings.auth.registration.recheckStatus}
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {detectionState === 'unrecoverable' ? (
                <Text style={styles.hint}>
                  {strings.auth.registration.verifiedEmailUnavailable}
                </Text>
              ) : null}

              {blockedAsAlreadyRegistered ? (
                <View testID="verify-already-registered">
                  <AppButton
                    label={strings.auth.signIn}
                    onPress={() => router.replace('/sign-in')}
                    testID="verify-go-signin"
                    labelStyle={{ fontSize: theme.typography.size.sm }}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingContainer>
      <Text style={styles.termsHint}>{strings.auth.verify.termsHint}</Text>
    </>
  );
}
