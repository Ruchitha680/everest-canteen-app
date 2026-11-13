import { AppText as Text } from '../../../../components/AppText/AppText';
import { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  View,
  type ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';

import strings from '../../../../constants/strings.json';
import { dimensions } from '../../../../theme/dimensions';
import { useTheme } from '../../../../theme/ThemeProvider';
import {
  BREAKPOINTS,
  scale as scaleByWidth,
} from '../../../../utils/responsive';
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
        Math.round(
          scaleByWidth(width, base) * (width < BREAKPOINTS.phone ? 1 : 0.8),
        ),
      ),
    [theme, isCompact, width],
  );

  const renderActionRow = (
    testID: string,
    prompt: string,
    action: string,
    onPress: () => void,
    rowStyle: StyleProp<ViewStyle> = styles.registerRow,
  ) => (
    <View style={rowStyle}>
      <Text style={styles.registerPrompt}>{prompt}</Text>
      <Pressable testID={testID} accessibilityRole="link" onPress={onPress}>
        <Text style={styles.registerAction}>{action}</Text>
      </Pressable>
    </View>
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
        label={strings.auth.workEmailLabel}
        placeholder={strings.auth.workEmailPlaceholder}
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
        placeholder={strings.auth.passwordPlaceholder}
        value={password}
        onChangeText={onPasswordChange}
        secure
        autoComplete="password"
        error={fieldErrors.password}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        selectTextOnFocus
      />
      {renderActionRow(
        'login-forgot',
        strings.auth.forgotPrompt,
        strings.auth.forgotAction,
        () => router.push('/forgot-password'),
        styles.forgotRow,
      )}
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
      {renderActionRow(
        'login-register',
        strings.auth.registerPrompt,
        strings.auth.registerAction,
        () => router.push('/screen/verify'),
      )}
    </View>
  );
}
