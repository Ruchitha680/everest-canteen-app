import { Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { SignedInRedirect } from '../../src/features/auth/components/SignedInRedirect/SignedInRedirect';
import { CompleteProfileScreen } from '../../src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen';
import { EmailVerifiedScreen } from '../../src/features/auth/screens/EmailVerifiedScreen/EmailVerifiedScreen';

export default function CompleteProfile() {
  const { mode, oobCode } = useLocalSearchParams<{
    mode?: string;
    oobCode?: string;
  }>();

  return (
    <SignedInRedirect>
      {Platform.OS === 'web' && mode && oobCode ? (
        <EmailVerifiedScreen />
      ) : (
        <CompleteProfileScreen />
      )}
    </SignedInRedirect>
  );
}
