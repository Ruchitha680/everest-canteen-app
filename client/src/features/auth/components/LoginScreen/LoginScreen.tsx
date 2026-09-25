import { Platform, ScrollView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import strings from '../../../../constants/strings.json';
import type { Role } from '../../types';
import { Toast } from '../../../toast/components/Toast/Toast';
import { SessionConflictPrompt } from '../SessionConflictPrompt/SessionConflictPrompt';
import { KeyboardAvoidingContainer } from '../../../../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import { useLoginForm } from '../../hooks/useLoginForm';
import { useLoginStyles } from '../../hooks/useLoginStyles';
import { LoginFormCard } from './LoginFormCard';
import { LoginHeader } from './LoginHeader';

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
  const styles = useLoginStyles();

  const {
    email,
    password,
    fieldErrors,
    toastMessage,
    isSubmitting,
    updateEmail,
    updatePassword,
    handleSubmit,
    dismissToast,
    conflictInfo,
    conflictError,
    isInvalidating,
    handleContinueHere,
    handleGoBack,
  } = useLoginForm({ onSignIn, onConflictChange });

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <LoginHeader />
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
          <LoginFormCard
            sessionExpired={sessionExpired}
            email={email}
            password={password}
            fieldErrors={fieldErrors}
            isSubmitting={isSubmitting}
            onEmailChange={updateEmail}
            onPasswordChange={updatePassword}
            onSubmit={handleSubmit}
          />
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

      {toastMessage ? (
        <Toast
          header={strings.auth.errors.accountNotFoundHeader}
          message={toastMessage}
          type="error"
          testID="login-toast"
          onDismiss={dismissToast}
        />
      ) : null}
    </View>
  );
}
