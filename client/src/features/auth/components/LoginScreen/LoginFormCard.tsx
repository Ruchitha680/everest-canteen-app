import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { dimensions } from '../../../../theme/dimensions';
import { useTheme } from '../../../../theme/ThemeProvider';
import { scale as scaleByWidth } from '../../../../utils/responsive';
import { AuthField } from '../AuthField/AuthField';
import type { FieldName } from '../../hooks/useLoginForm';
import { createStyles } from './LoginFormCard.styles';

export function LoginFormCard({
  sessionExpired,
  email,
  password,
  fieldErrors,
  isSubmitting,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: {
  sessionExpired?: boolean;
  email: string;
  password: string;
  fieldErrors: Partial<Record<FieldName, string>>;
  isSubmitting: boolean;
  onEmailChange: (text: string) => void;
  onPasswordChange: (text: string) => void;
  onSubmit: () => void;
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
    <View style={styles.form} testID="login-form">
      {sessionExpired ? (
        <View style={styles.sessionNotice} testID="session-expired-notice">
          <Text style={styles.sessionNoticeText}>
            {strings.auth.sessionExpiredNotice}
          </Text>
        </View>
      ) : null}
      <Text style={styles.welcomeTitle}>{strings.auth.welcomeTitle}</Text>
      <Text style={styles.welcomeSubtitle}>{strings.auth.welcomeSubtitle}</Text>
      <AuthField
        testID="login-email-input"
        label={strings.auth.emailLabel}
        value={email}
        onChangeText={onEmailChange}
        keyboardType="email-address"
        autoComplete="email"
        error={fieldErrors.email}
        returnKeyType="next"
        selectTextOnFocus
      />
      <AuthField
        testID="login-password-input"
        label={strings.auth.passwordLabel}
        value={password}
        onChangeText={onPasswordChange}
        secure
        autoComplete="password"
        error={fieldErrors.password}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        selectTextOnFocus
      />
      <View style={styles.registerRow}>
        <Text style={styles.registerPrompt}>{strings.auth.forgotPrompt}</Text>
        <Pressable
          testID="login-forgot"
          accessibilityRole="link"
          onPress={() => router.push('/forgot-password')}
        >
          <Text style={styles.registerAction}>{strings.auth.forgotAction}</Text>
        </Pressable>
      </View>
      <Pressable
        testID="login-submit"
        style={({ pressed }) => [
          styles.submit,
          (pressed || isSubmitting) && styles.submitDisabled,
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled: isSubmitting }}
        onPress={onSubmit}
      >
        {isSubmitting ? (
          <ActivityIndicator color={theme.palette.white} />
        ) : null}
        <Text style={styles.submitLabel}>
          {isSubmitting ? strings.auth.signingIn : strings.auth.signIn}
        </Text>
      </Pressable>
      <View style={styles.registerRow}>
        <Text style={styles.registerPrompt}>{strings.auth.registerPrompt}</Text>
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
  );
}
