import { ScreenTransition } from '../../src/components/ScreenTransition/ScreenTransition';
import { SignedInRedirect } from '../../src/features/auth/components/SignedInRedirect/SignedInRedirect';
import { VerifyScreen } from '../../src/screen/VerifyScreen';

export default function Verify() {
  return (
    <SignedInRedirect>
      <ScreenTransition>
        <VerifyScreen />
      </ScreenTransition>
    </SignedInRedirect>
  );
}
