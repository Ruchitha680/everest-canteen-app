import { Platform } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SignedInRedirect } from '../../src/features/auth/components/SignedInRedirect/SignedInRedirect';
import { CompleteProfileScreen } from '../../src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen';
import { EmailVerifiedScreen } from '../../src/features/auth/screens/EmailVerifiedScreen/EmailVerifiedScreen';

// This single route is reached from two distinct sources:
//   - TAB 1 handoff (SPEC 012): TAB 1 auto-detects verification and navigates
//     to /(auth)/complete-profile WITHOUT mode/oobCode -> render the
//     Registration Details form.
//   - TAB 2 email-link landing (no params on native): the emailed link verifies
//     in a separate browser tab (web) and should show the verification-success
//     confirmation (FR-004) instead of the registration form. On web the
//     landing carries mode/oobCode in the query, so the presence of those
//     params distinguishes TAB 2 from a TAB 1 handoff.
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
