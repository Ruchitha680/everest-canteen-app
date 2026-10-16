import { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';

import strings from '../constants/strings.json';
import { AppTextInput } from '../components/AppTextInput/AppTextInput';
import { AppButton } from '../components/AppButton/AppButton';
import { KeyboardAvoidingContainer } from '../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import { BrandHeader } from '../features/auth/components/BrandHeader/BrandHeader';
import { SUBMIT_LABEL_SIZE } from '../features/auth/utils/layoutConstants';
import type { DetectionState } from '../features/auth/types';
import { dimensions } from '../theme/dimensions';
import { useTheme } from '../theme/ThemeProvider';
import { scale as scaleByWidth } from '../utils/responsive';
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
    () =>
      createStyles(theme, isCompact, (base: number) =>
        scaleByWidth(width, base),
      ),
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
            <Pressable
              accessibilityRole="link"
              testID="verify-back-to-login"
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/sign-in');
                }
              }}
            >
              <Text style={styles.backLink}>
                {strings.auth.signUp.backToLogin}
              </Text>
            </Pressable>

            <Text style={styles.title}>{strings.auth.signUp.title}</Text>

            <Text style={styles.subtitle}>{strings.auth.signUp.subtitle}</Text>

            <AppTextInput
              label={strings.auth.signUp.emailLabel}
              value={email}
              onChangeText={onEmailChange}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              selectTextOnFocus
              testID="register-email-input"
            />

            <View style={styles.buttonContainer}>
              <AppButton
                label={strings.auth.registration.sendLink}
                loadingLabel={strings.auth.signUp.sending}
                onPress={onSubmit}
                disabled={submitDisabled}
                loading={busy}
                labelStyle={{ fontSize: SUBMIT_LABEL_SIZE }}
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
                    labelStyle={{ fontSize: SUBMIT_LABEL_SIZE }}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingContainer>
    </>
  );
}
