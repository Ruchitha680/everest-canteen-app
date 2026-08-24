import { useMemo, useRef, useState } from 'react';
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

import strings from '../../../../constants/strings.json';
import { useTheme } from '../../../../theme/ThemeProvider';
import { dimensions } from '../../../../theme/dimensions';
import type { Role, ValidationError } from '../../types';
import { signIn } from '../../services/authService';
import { AuthField } from '../AuthField/AuthField';
import { createStyles } from './LoginScreen.styles';

type FieldName = 'email' | 'password';

const ERROR_FIELD: Record<ValidationError, FieldName> = {
  emailRequired: 'email',
  emailInvalid: 'email',
  organizationOnly: 'email',
  passwordRequired: 'password',
  invalidCredentials: 'password',
};

interface LoginScreenProps {
  onSignIn?: (role: Role) => void;
}

export function LoginScreen({ onSignIn }: LoginScreenProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isCompact = width <= dimensions.mobileMaxWidth;
  const styles = useMemo(
    () => createStyles(theme, isCompact),
    [theme, isCompact],
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FieldName, string>>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);

  function handleSubmit(): void {
    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    setIsSubmitting(true);
    signIn(email, password)
      .then((result) => {
        if (result.ok) {
          setFieldErrors({});
          onSignIn?.(result.role);
          router.replace({ pathname: '/menu', params: { role: result.role } });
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
        behavior={Platform.OS === 'web' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.formContainer}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.form} testID="login-form">
            <Text style={styles.welcomeTitle}>{strings.auth.welcomeTitle}</Text>
            <Text style={styles.welcomeSubtitle}>
              {strings.auth.welcomeSubtitle}
            </Text>
            <AuthField
              testID="login-email-input"
              label={strings.auth.emailLabel}
              placeholder={strings.auth.emailPlaceholder}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
              }}
              keyboardType="email-address"
              autoComplete="email"
              error={fieldErrors.email}
            />
            <AuthField
              testID="login-password-input"
              label={strings.auth.passwordLabel}
              placeholder={strings.auth.passwordPlaceholder}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
              }}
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
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
