import { CompleteProfileScreen } from '../../../src/features/auth/screens/CompleteProfileScreen/CompleteProfileScreen';
import { SignedInRedirect } from '../../../src/features/auth/components/SignedInRedirect/SignedInRedirect';

// Routes the email link's own URL to Complete Profile. With
// handleCodeInApp:true Firebase emails a link at
// <authDomain>/__/auth/action?mode=signIn&oobCode=...&continueUrl=... — the
// auth domain is the App-Links-verified web.app host, so Android App Links
// delivers this full URL to the app. mode/oobCode are read by
// CompleteProfileScreen via useLocalSearchParams, same as the
// /auth-action-redirect and everestcanteen://complete-profile variants.
//
// Keep the same signed-in guard as the canonical route so an already
// authenticated member is sent to the menu instead of being shown the
// completion form again.
export default function AuthAction() {
  return (
    <SignedInRedirect>
      <CompleteProfileScreen />
    </SignedInRedirect>
  );
}
