import { useMemo } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import strings from '../../../../constants/strings.json';
import type { Role } from '../../types';
import { Toast } from '../../../toast/components/Toast/Toast';
import { SessionConflictPrompt } from '../SessionConflictPrompt/SessionConflictPrompt';
import { KeyboardAvoidingContainer } from '../../../../components/KeyboardAvoidingContainer/KeyboardAvoidingContainer';
import { useTheme } from '../../../../theme/ThemeProvider';
import { useLoginForm } from '../../hooks/useLoginForm';
import { createStyles } from './LoginScreen.styles';
import { LoginFormCard } from './LoginFormCard';
import { LoginHeader } from './LoginHeader';

interface LoginScreenProps {
  onSignIn?: (role: Role) => void;
  sessionExpired?: boolean;
  onConflictChange?: (blocked: boolean) => void;
}

export function LoginScreen({
  onSignIn,
  sessionExpired,
  onConflictChange,
}: LoginScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const styles = useMemo(
    () => createStyles(theme, insets.bottom),
    [theme, insets.bottom],
  );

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
