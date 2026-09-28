import { useMemo } from 'react';
import { View } from 'react-native';

import { Toast } from '../../../toast/components/Toast/Toast';
import strings from '../../../../constants/strings.json';
import { CompleteProfileForm } from '../../components/CompleteProfileScreen/CompleteProfileForm';
import { CompleteProfileRedirect } from '../../components/CompleteProfileScreen/CompleteProfileRedirect';
import { useCompleteProfileHandoff } from '../../hooks/useCompleteProfileHandoff';
import { useTheme } from '../../../../theme/ThemeProvider';
import { createStyles } from './CompleteProfileScreen.styles';
import type { CompleteAccount, VerifiedEmailSource } from '../../types';

interface CompleteProfileScreenProps {
  verifiedEmailSource?: VerifiedEmailSource;
  complete?: CompleteAccount;
}

export function CompleteProfileScreen({
  verifiedEmailSource,
  complete,
}: CompleteProfileScreenProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const {
    form,
    deepLink,
    hasDeepLinkParams,
    effectiveVerifiedEmail,
    handleSubmit,
    canCreateAccount,
    handoffMissing,
    toastMessage,
    dismissToast,
  } = useCompleteProfileHandoff({
    ...(verifiedEmailSource ? { verifiedEmailSource } : {}),
    ...(complete ? { complete } : {}),
  });

  const showRedirect =
    hasDeepLinkParams && (deepLink.isProcessing || !!deepLink.error);

  if (showRedirect) {
    return (
      <CompleteProfileRedirect
        isProcessing={deepLink.isProcessing}
        error={deepLink.error}
      />
    );
  }

  return (
    <View style={styles.container}>
      <CompleteProfileForm
        form={form}
        effectiveVerifiedEmail={effectiveVerifiedEmail}
        onSubmit={handleSubmit}
        canCreateAccount={canCreateAccount}
        handoffMissing={handoffMissing}
      />

      {toastMessage ? (
        <Toast
          header={strings.auth.registration.successToastHeader}
          message={toastMessage}
          type="success"
          testID="complete-profile-toast"
          onDismiss={dismissToast}
        />
      ) : null}
    </View>
  );
}
