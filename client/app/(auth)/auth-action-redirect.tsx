import { ScreenTransition } from '../../src/components/ScreenTransition/ScreenTransition';
import { SignedInRedirect } from '../../src/features/auth/components/SignedInRedirect/SignedInRedirect';
import { CompleteProfileScreen } from '../../src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen';

export default function AuthActionRedirect() {
  return (
    <ScreenTransition>
      <SignedInRedirect>
        <CompleteProfileScreen />
      </SignedInRedirect>
    </ScreenTransition>
  );
}
