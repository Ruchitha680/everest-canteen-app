import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { AppTextInput } from '../components/AppTextInput/AppTextInput';
import { AppButton } from '../components/AppButton/AppButton';
import { useThemeColors } from '../theme/useThemeColors';
import { useRegistration } from '../hooks/useRegistration';
import { createStyles } from './VerifyScreen.styles';

export function VerifyScreen() {
  const palette = useThemeColors();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const registration = useRegistration();

  const busy = registration.submitState === 'sending';
  const linkSent = registration.submitState === 'sent';

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.title}>Verify Email</Text>
        <AppTextInput
          label="Enter your email"
          value={registration.email}
          onChangeText={registration.onEmailChange}
          error={
            registration.validationErrorKey === 'errorRequired'
              ? 'Email is required.'
              : registration.validationErrorKey === 'errorInvalidFormat'
                ? 'Enter a valid email address.'
                : registration.validationErrorKey === 'errorWrongDomain'
                  ? 'Only Everest Engineering emails are accepted.'
                  : undefined
          }
          keyboardType="email-address"
          autoCapitalize="none"
          testID="register-email-input"
        />
        <View style={styles.buttonContainer}>
          <AppButton
            label="Verify"
            loadingLabel="Sending…"
            onPress={() => void registration.submit()}
            disabled={busy}
            loading={busy}
          />
        </View>
        {registration.flowError ? (
          <Text style={styles.errorBanner}>
            We couldn&apos;t send the verification email. Please try again.
          </Text>
        ) : null}
        {linkSent ? (
          <View style={styles.hints}>
            <Text style={styles.hint}>
              Check your mail inbox or spam folder for the link to verify.
            </Text>
            <Text style={styles.hint}>
              If you haven&apos;t got the link, please recheck the email.
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
