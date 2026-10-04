import { SignedInRedirect } from '../../src/features/auth/components/SignedInRedirect/SignedInRedirect';
import { VerifyScreen } from '../../src/screen/VerifyScreen';

export default function Verify() {
  return (
    <SignedInRedirect>
      <VerifyScreen />
    </SignedInRedirect>
  );
}
