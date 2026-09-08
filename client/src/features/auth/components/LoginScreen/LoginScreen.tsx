import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import {
  signIn,
  signOutLocally,
  validateEmail,
} from '../../services/authService';
import { useSessionConflict } from '../../hooks/useSessionConflict';
import { useSession } from '../../context/SessionContext';
import { AuthField } from '../AuthField/AuthField';
import { SessionConflictPrompt } from '../SessionConflictPrompt/SessionConflictPrompt';
import { KeyboardAvoidingContainer } from '../../../../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import logoSource from '../../../../../assets/images/e-canteen-logo.png';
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
  networkError: 'password',
  unexpectedError: 'password',
};

interface LoginScreenProps {
  onSignIn?: (role: Role) => void;
  /** True right after an involuntary session revocation (spec 010, Q2). */
  sessionExpired?: boolean;
  /**
   * Signals the parent whenever sign-in.tsx must suppress its automatic
   * redirect to /menu, which would otherwise unmount this component before
   * the user can act on a session-conflict prompt (or before the conflict
   * check has settled). Arm it while a sign-in attempt is in flight and leave
   * it armed while the conflict popup is up; release it once the attempt
   * resolves cleanly or the user resolves the conflict.
   */
  onConflictChange?: (blocked: boolean) => void;
}

export function LoginScreen({
  onSignIn,
  sessionExpired,
  onConflictChange,
}: LoginScreenProps) {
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
  const roleRef = useRef<Role | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingNavigate, setPendingNavigate] = useState(false);
  const session = useSession();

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

  // After a successful "Continue here" takeover we want to land on the menu.
  // The menu's guard only renders once the session reports authenticated, so we
  // wait for that signal (rather than racing a one-shot navigation with the
  // async role resolution) and navigate when it flips true.
  useEffect(() => {
    if (!pendingNavigate) {
      return;
    }
    if (!session.isAuthenticated) {
      return;
    }
    setPendingNavigate(false);
    const role = roleRef.current ?? session.role;
    if (role) {
      router.replace({ pathname: '/menu', params: { role } });
    }
  }, [pendingNavigate, session.isAuthenticated, session.role]);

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

    // Block sign-in.tsx from redirecting to /menu while this sign-in attempt
    // is in flight. The moment Firebase authenticates, its auth-state listener
    // drives SessionContext to resolve the role on its own (isAuthenticated
    // flips true) — BEFORE the server-side conflict check below has returned.
    // Without an early block, sign-in.tsx would redirect and unmount this
    // component before the conflict popup (if any) could render. The block is
    // released per-branch below: kept for a detected conflict, released for a
    // clean sign-in (to allow navigation) or a failed attempt.
    onConflictChange?.(true);

    signIn(email, password)
      .then((result) => {
        if (result.ok) {
          setFieldErrors({});
          roleRef.current = result.role;

          if ('sessionConflict' in result && result.sessionConflict) {
            // Do NOT publish the role into SessionContext yet. Doing so
            // makes isAuthenticated true and sign-in.tsx would redirect to
            // /menu, unmounting this component before the conflict popup can
            // render. The role is stored in the ref and published later when
            // the user resolves the conflict (see handleContinueHere). The
            // redirect block stays armed so the popup shows.
            setConflictInfo(result.conflictInfo);
            onConflictChange?.(true);
            return;
          }

          // No conflict: release the redirect block and publish the role into
          // the session immediately on every successful sign-in. This was
          // historically skipped for persisted sessions so the SessionContext
          // reactor could resolve the role — but that reactor only re-fires
          // when Firebase emits an auth-state change. Right after registering
          // an account the user is already signed in, so no event arrives and
          // isAuthenticated would stay false, leaving the first tap on "Sign
          // In" unable to navigate. Publishing the known role here makes role
          // resolution (and thus navigation) deterministic.
          onConflictChange?.(false);
          onSignIn?.(result.role);
          // Navigate to the menu only once the session reports authenticated
          // (role resolved) so AuthGuard never bounces back to sign-in while
          // the async role fetch is still settling. The pendingNavigate effect
          // below performs the replace, reusing the conflict/takeover pattern.
          setPendingNavigate(true);
          return;
        }
        onConflictChange?.(false);
        if (result.error === 'accountNotFound') {
          showToast(strings.auth.errors.accountNotFound);
          return;
        }
        setFieldErrors({
          [ERROR_FIELD[result.error]]: strings.auth.errors[result.error],
        });
      })
      .catch(() => {
        // Unexpected local failure: surface a message so the member is never
        // silently left on an apparently-inert sign-in screen. Never expose
        // credentials — only the generic error string.
        onConflictChange?.(false);
        setFieldErrors({
          [ERROR_FIELD.unexpectedError]: strings.auth.errors.unexpectedError,
        });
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
        onConflictChange?.(false);
        // Publish the role now that the takeover succeeded. This makes
        // isAuthenticated true so the pendingNavigate effect can navigate
        // to /menu once the session context settles.
        const role = roleRef.current ?? session.role;
        if (role) {
          onSignIn?.(role);
        }
        // The takeover atomically made this device the active session. Landing
        // on the menu is driven by the reactive session state (see the effect
        // above) so it never bounces back to sign-in while the role resolves.
        setPendingNavigate(true);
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
      // Close the conflict prompt and abandon this device's in-flight login
      // attempt: the other (active) device's session is left untouched, but
      // the local Firebase sign-in from the moment the conflict was detected
      // must be revoked so this window cannot keep an authenticated session
      // it chose not to take over. Clearing the session context (rather than
      // letting the revocation look like an expiry) keeps the sign-in screen
      // clean so the member can still go back to their other session.
      await goBack();
      resetConflict();
      // Clear the session (and thus isAuthenticated) BEFORE releasing the
      // redirect block so sign-in.tsx never transiently redirects to /menu;
      // the auth-state reactor may already have resolved the role for this
      // in-flight sign-in attempt.
      session.clearSession();
      await signOutLocally();
      onConflictChange?.(false);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <View style={styles.header} testID="login-header">
        <View style={styles.brandBadge}>
          <Image
            source={logoSource}
            style={styles.brandIcon}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.appName}>{strings.auth.appName}</Text>
      </View>
      <KeyboardAvoidingContainer
        style={styles.scroll}
        behavior={
          Platform.OS === 'web'
            ? undefined
            : Platform.OS === 'ios'
              ? 'padding'
              : 'height'
        }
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
              returnKeyType="next"
              selectTextOnFocus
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
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              selectTextOnFocus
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
      </KeyboardAvoidingContainer>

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
