import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { dimensions } from '../../../../theme/dimensions';
import { scale as scaleByWidth } from '../../../../utils/responsive';
import type { Role, ValidationError } from '../../types';
import { signIn, validateEmail } from '../../services/authService';
import { useSessionConflict } from '../../hooks/useSessionConflict';
import { AuthField } from '../AuthField/AuthField';
import { SessionConflictPrompt } from '../SessionConflictPrompt/SessionConflictPrompt';
import { createStyles } from './LoginScreen.styles';

type FieldName = 'email' | 'password';

export const ACCOUNT_NOT_FOUND_TOAST_MS = 4000;

const ERROR_FIELD: Record<
  Exclude<ValidationError, 'accountNotFound'>,
  FieldName
> = {
  emailRequired: 'email',
  emailInvalid: 'email',
  organizationOnly: 'email',
  userDisabled: 'email',
  passwordRequired: 'password',
  invalidCredentials: 'password',
  tooManyRequests: 'password',
  unexpectedError: 'password',
};

interface LoginScreenProps {
  onSignIn?: (role: Role) => void;
  /** True right after an involuntary session revocation (spec 010, Q2). */
  sessionExpired?: boolean;
}

export function LoginScreen({ onSignIn, sessionExpired }: LoginScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width <= dimensions.mobileMaxWidth;
  const styles = useMemo(
    () =>
      createStyles(
        theme,
        isCompact,
        insets.top,
        insets.bottom,
        (base: number) => scaleByWidth(width, base),
      ),
    [theme, isCompact, insets.top, insets.bottom, width],
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldName, string>>
  >({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    isInvalidating,
    conflictInfo,
    error: conflictError,
    setConflictInfo,
    continueHere,
    goBack,
    reset: resetConflict,
  } = useSessionConflict();

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function showToast(message: string): void {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, ACCOUNT_NOT_FOUND_TOAST_MS);
  }

  function dismissToast(): void {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastMessage(null);
  }

  function updateEmail(text: string): void {
    setEmail(text);
    dismissToast();
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: undefined }));
    }
  }

  function updatePassword(text: string): void {
    setPassword(text);
    dismissToast();
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: undefined }));
    }
  }

  function collectFieldErrors(): Partial<Record<FieldName, string>> {
    const errors: Partial<Record<FieldName, string>> = {};
    const trimmedEmail = email.trim();
    if (trimmedEmail.length === 0) {
      errors.email = strings.auth.errors.emailRequired;
    } else if (!validateEmail(trimmedEmail)) {
      errors.email = strings.auth.errors.emailInvalid;
    }
    if (password.trim().length === 0) {
      errors.password = strings.auth.errors.passwordRequired;
    }
    return errors;
  }

  function handleSubmit(): void {
    if (submittingRef.current) {
      return;
    }
    const localErrors = collectFieldErrors();
    if (Object.keys(localErrors).length > 0) {
      dismissToast();
      setFieldErrors(localErrors);
      return;
    }
    submittingRef.current = true;
    setIsSubmitting(true);
    signIn(email, password)
      .then((result) => {
        if (result.ok) {
          setFieldErrors({});

          if ('sessionConflict' in result && result.sessionConflict) {
            setConflictInfo(result.conflictInfo);
            return;
          }

          // Spec 010: Firebase-backed sessions get their role reactively via
          // SessionContext; the callback exists for the simulated-chef
          // fallback where no platform event will fire.
          if (!result.sessionPersisted) {
            onSignIn?.(result.role);
          }
          router.replace({ pathname: '/menu', params: { role: result.role } });
          return;
        }
        if (result.error === 'accountNotFound') {
          showToast(strings.auth.errors.accountNotFound);
          return;
        }
        setFieldErrors({
          [ERROR_FIELD[result.error]]: strings.auth.errors[result.error],
        });
      })
      .catch(() => {
        // Unexpected local failure: recover silently, never expose credentials.
      })
      .finally(() => {
        submittingRef.current = false;
        setIsSubmitting(false);
      });
  }

  async function handleContinueHere(): Promise<void> {
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = await continueHere();
      if (result.ok) {
        resetConflict();
        const signInResult = await signIn(email, password);
        if (signInResult.ok) {
          if ('sessionConflict' in signInResult && signInResult.sessionConflict) {
            setConflictInfo(signInResult.conflictInfo);
            return;
          }
          router.replace({
            pathname: '/menu',
            params: { role: signInResult.role },
          });
        } else {
          setFieldErrors({
            [ERROR_FIELD[signInResult.error]]:
              strings.auth.errors[signInResult.error],
          });
        }
      }
    } catch {
      // Handled by hook error state
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleGoBack(): Promise<void> {
    setIsSubmitting(true);
    try {
      await goBack();
      resetConflict();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.header} testID="login-header">
        <View style={styles.brandBadge}>
          <Text style={styles.brandIcon}>🍽️</Text>
        </View>
        <Text style={styles.appName}>{strings.auth.appName}</Text>
      </View>
      <KeyboardAvoidingView
        style={styles.scroll}
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.formContainer}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.form} testID="login-form">
            {sessionExpired ? (
              <View
                style={styles.sessionNotice}
                testID="session-expired-notice"
              >
                <Text style={styles.sessionNoticeText}>
                  {strings.auth.sessionExpiredNotice}
                </Text>
              </View>
            ) : null}
            <Text style={styles.welcomeTitle}>{strings.auth.welcomeTitle}</Text>
            <Text style={styles.welcomeSubtitle}>
              {strings.auth.welcomeSubtitle}
            </Text>
            <AuthField
              testID="login-email-input"
              label={strings.auth.emailLabel}
              placeholder={strings.auth.emailPlaceholder}
              value={email}
              onChangeText={updateEmail}
              keyboardType="email-address"
              autoComplete="email"
              error={fieldErrors.email}
            />
            <AuthField
              testID="login-password-input"
              label={strings.auth.passwordLabel}
              placeholder={strings.auth.passwordPlaceholder}
              value={password}
              onChangeText={updatePassword}
              secure
              autoComplete="password"
              error={fieldErrors.password}
            />
            <Pressable
              testID="login-submit"
              style={({ pressed }) => [
                styles.submit,
                (pressed || isSubmitting) && styles.submitDisabled,
              ]}
              accessibilityRole="button"
              accessibilityState={{ disabled: isSubmitting }}
              onPress={handleSubmit}
            >
              {isSubmitting ? (
                <ActivityIndicator color={theme.palette.white} />
              ) : null}
              <Text style={styles.submitLabel}>
                {isSubmitting ? strings.auth.signingIn : strings.auth.signIn}
              </Text>
            </Pressable>
            <View style={styles.registerRow}>
              <Text style={styles.registerPrompt}>
                {strings.auth.forgotPrompt}
              </Text>
              <Pressable
                testID="login-forgot"
                accessibilityRole="link"
                onPress={() => router.push('/forgot-password')}
              >
                <Text style={styles.registerAction}>
                  {strings.auth.forgotAction}
                </Text>
              </Pressable>
            </View>
            <View style={styles.registerRow}>
              <Text style={styles.registerPrompt}>
                {strings.auth.registerPrompt}
              </Text>
              <Pressable
                testID="login-register"
                accessibilityRole="link"
                onPress={() => router.push('/screen/verify')}
              >
                <Text style={styles.registerAction}>
                  {strings.auth.registerAction}
                </Text>
              </Pressable>
            </View>
            {toastMessage ? (
              <View
                testID="login-toast"
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={styles.toast}
              >
                <Feather
                  name="alert-circle"
                  size={18}
                  color={theme.colors.delete}
                />
                <Text style={styles.toastText}>{toastMessage}</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {conflictInfo ? (
        <SessionConflictPrompt
          conflictInfo={conflictInfo}
          onContinueHere={handleContinueHere}
          onGoBack={handleGoBack}
          isInvalidating={isInvalidating}
          error={conflictError}
        />
      ) : null}
    </View>
  );
}
