import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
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
  const hasEmail = registration.email.trim().length > 0;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.brandBadge}>
          <Text style={styles.brandIcon}>🍽️</Text>
        </View>
        <Text style={styles.brandName}>E. Canteen</Text>
      </View>
      <View style={styles.content}>
        <View style={styles.form}>
          <Pressable
            accessibilityRole="link"
            testID="verify-back-to-login"
            onPress={() => router.back()}
          >
            <Text style={styles.backLink}>&lt; Back to login</Text>
          </Pressable>
          <Text style={styles.title}>Create account</Text>
          <Text style={styles.subtitle}>Enter your email to get started</Text>
          <AppTextInput
            label="Email address"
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
            placeholder="Enter email"
            testID="register-email-input"
          />
          <View style={styles.buttonContainer}>
            <AppButton
              label="Send Link"
              loadingLabel="Sending…"
              onPress={() => void registration.submit()}
              disabled={busy || !hasEmail}
              loading={busy}
            />
          </View>
          <View style={styles.hints}>
            <Text style={styles.hint}>
              We&apos;ll send a verification link to your email spam, then you
              can complete your profile.
            </Text>
            {linkSent ? (
              <Text style={styles.hint}>
                If you haven&apos;t got the link, please recheck the email.
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}
