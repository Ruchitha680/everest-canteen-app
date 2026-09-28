import { useMemo } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import strings from '../constants/strings.json';
import { AppTextInput } from '../components/AppTextInput/AppTextInput';
import { AppButton } from '../components/AppButton/AppButton';
import { KeyboardAvoidingContainer } from '../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import { SUBMIT_LABEL_SIZE } from '../features/auth/components/LoginScreen/LoginScreen.styles';
import type { DetectionState } from '../features/auth/types';
import { dimensions } from '../theme/dimensions';
import { useTheme } from '../theme/ThemeProvider';
import { scale as scaleByWidth } from '../utils/responsive';
import { createStyles } from './VerifyForm.styles';
import logoSource from '../../assets/images/e-canteen-logo.png';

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
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width <= dimensions.mobileMaxWidth;

  const styles = useMemo(
    () =>
      createStyles(theme, isCompact, insets.top, (base: number) =>
        scaleByWidth(width, base),
      ),
    [theme, isCompact, insets.top, width],
  );

  return (
    <>
      <View style={styles.header}>
        <View style={styles.brandBadge}>
          <Image
            source={logoSource}
            style={styles.brandIcon}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.brandName}>{strings.auth.appName}</Text>
      </View>

      <KeyboardAvoidingContainer
        style={styles.content}
        behavior={
          Platform.OS === 'web'
            ? undefined
            : Platform.OS === 'ios'
              ? 'padding'
              : 'height'
        }
      >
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
              <Text style={styles.backLink}>&lt; Back to login</Text>
            </Pressable>

            <Text style={styles.title}>Create account</Text>

            <Text style={styles.subtitle}>Enter your email to get started</Text>

            <AppTextInput
              label="Email address"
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
                loadingLabel="Sending…"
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
