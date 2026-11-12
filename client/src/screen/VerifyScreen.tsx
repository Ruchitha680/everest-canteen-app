import { useMemo } from 'react';
import { View } from 'react-native';

import strings from '../constants/strings.json';
import { useVerifyScreenFlow } from '../features/auth/hooks/useVerifyScreenFlow';
import { useTheme } from '../theme/ThemeProvider';
import type { ValidationMessageKey } from '../types';
import { CompletingInterstitial } from './CompletingInterstitial';
import { VerifyForm } from './VerifyForm';
import { createStyles } from './VerifyScreen.styles';

const EMAIL_ERROR_COPY: Partial<Record<ValidationMessageKey, string>> = {
  errorRequired: strings.auth.signUp.errors.emailRequired,
  errorInvalidFormat: strings.auth.signUp.errors.emailInvalid,
  errorWrongDomain: strings.auth.errors.organizationOnly,
  errorDomainCase: strings.auth.signUp.errors.emailDomainCase,
};

export function VerifyScreen() {
  const theme = useTheme();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const {
    registration,
    detection,
    busy,
    linkSent,
    hasEmail,
    showForm,
    blockedAsAlreadyRegistered,
  } = useVerifyScreenFlow();

  return (
    <View style={styles.screen}>
      {showForm ? (
        <VerifyForm
          email={registration.email}
          onEmailChange={registration.onEmailChange}
          emailError={
            registration.validationErrorKey
              ? EMAIL_ERROR_COPY[registration.validationErrorKey]
              : undefined
          }
          onSubmit={() => void registration.submit()}
          submitDisabled={busy || linkSent || !hasEmail}
          busy={busy}
          detectionState={detection.state}
          onRecheck={() => detection.reCheck()}
          blockedAsAlreadyRegistered={blockedAsAlreadyRegistered}
        />
      ) : (
        <CompletingInterstitial />
      )}
    </View>
  );
}
