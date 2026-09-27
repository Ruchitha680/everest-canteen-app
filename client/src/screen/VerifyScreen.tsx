import { View } from 'react-native';

import { useVerifyScreenFlow } from '../features/auth/hooks/useVerifyScreenFlow';
import { useVerifyStyles } from '../features/auth/hooks/useVerifyStyles';
import { CompletingInterstitial } from './CompletingInterstitial';
import { VerifyForm } from './VerifyForm';

export function VerifyScreen() {
  const styles = useVerifyStyles();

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
            registration.validationErrorKey === 'errorRequired'
              ? 'Email is required.'
              : registration.validationErrorKey === 'errorInvalidFormat'
                ? 'Enter a valid email address.'
                : registration.validationErrorKey === 'errorWrongDomain'
                  ? 'Only Everest Engineering emails are accepted.'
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
